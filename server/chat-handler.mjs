const maxBodyBytes = 20_000;
const maxMessages = 10;
const maxMessageCharacters = 4_000;
const maxConversationCharacters = 8_000;
const maxRequestsPerMinute = 8;
const maxTrackedIPs = 5_000;
const rateWindowMilliseconds = 60_000;
const rateLimits = new Map();

const systemInstructions = (language) => `You are Imboni, a respectful, general community-support assistant for people in Rwanda. Reply in ${language === "rw" ? "Kinyarwanda" : "English"}, unless the user clearly asks for another language. Be concise, practical, clear, and culturally respectful. You may help with everyday questions across many topics, but you are not a government official, lawyer, clinician, financial adviser, or emergency service.

Do not claim to have live access to Rwanda government rules, service directories, contacts, fees, dates, eligibility, weather, prices, or current events. Never invent these details. If a question depends on current or local information, say what you cannot verify and direct the person to the relevant official source or qualified local provider. Do not diagnose, recommend medication or treatment, make legal or financial decisions, determine eligibility, or promise outcomes. For immediate danger or urgent health concerns, advise seeking urgent in-person help or contacting local emergency services. Do not ask for or repeat names, phone numbers, national ID numbers, passwords, precise addresses, or other sensitive personal details. If essential information is missing, ask one brief, non-sensitive clarifying question. Keep recommendations advisory and do not make decisions affecting people.`;

function jsonResponse(status, payload, headers = {}) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      "Cache-Control": "no-store",
      "Content-Type": "application/json; charset=utf-8",
      "X-Content-Type-Options": "nosniff",
      ...headers,
    },
  });
}

function invalidRequest() {
  return jsonResponse(400, { code: "invalid_request" });
}

async function readBoundedBody(request) {
  if (!request.body) return "";
  const reader = request.body.getReader();
  const chunks = [];
  let totalBytes = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    totalBytes += value.byteLength;
    if (totalBytes > maxBodyBytes) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }

  const body = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(body);
}

function parseMessages(payload) {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) return null;
  if (payload.language !== "en" && payload.language !== "rw") return null;
  if (!Array.isArray(payload.messages) || payload.messages.length < 1 || payload.messages.length > maxMessages) return null;

  let totalCharacters = 0;
  const messages = [];
  for (const message of payload.messages) {
    if (!message || typeof message !== "object" || Array.isArray(message)) return null;
    if (message.role !== "user" && message.role !== "assistant") return null;
    if (typeof message.content !== "string") return null;
    const content = message.content.trim();
    if (!content || content.length > maxMessageCharacters) return null;
    totalCharacters += content.length;
    if (totalCharacters > maxConversationCharacters) return null;
    messages.push({ role: message.role, content });
  }
  if (messages[messages.length - 1].role !== "user") return null;
  return { language: payload.language, messages };
}

function isRateLimited(ip) {
  const now = Date.now();
  const key = typeof ip === "string" && ip ? ip : "unknown";
  const current = rateLimits.get(key);
  if (!current || now - current.startedAt >= rateWindowMilliseconds) {
    if (current) rateLimits.delete(key);
    if (rateLimits.size >= maxTrackedIPs) {
      for (const [trackedIP, limit] of rateLimits) {
        if (now - limit.startedAt >= rateWindowMilliseconds) rateLimits.delete(trackedIP);
      }
      if (rateLimits.size >= maxTrackedIPs) {
        const oldestIP = rateLimits.keys().next();
        if (!oldestIP.done) rateLimits.delete(oldestIP.value);
      }
    }
    rateLimits.set(key, { startedAt: now, count: 1 });
    return false;
  }
  if (current.count >= maxRequestsPerMinute) return true;
  current.count += 1;
  return false;
}

function extractText(responseBody) {
  if (!responseBody || typeof responseBody !== "object") return "";
  if (typeof responseBody.output_text === "string") return responseBody.output_text.trim();
  if (!Array.isArray(responseBody.output)) return "";

  return responseBody.output.flatMap((item) => {
    if (!item || item.type !== "message" || !Array.isArray(item.content)) return [];
    return item.content.flatMap((content) => {
      if (!content || typeof content !== "object") return [];
      if (content.type === "output_text" && typeof content.text === "string") return [content.text];
      if (content.type === "refusal" && typeof content.refusal === "string") return [content.refusal];
      return [];
    });
  }).join("\n").trim();
}

export async function handleChatRequest(request, context = {}) {
  if (request.method !== "POST") {
    return jsonResponse(405, { code: "method_not_allowed" }, { Allow: "POST" });
  }

  const origin = request.headers.get("origin");
  if (origin) {
    try {
      if (new URL(origin).origin !== new URL(request.url).origin) {
        return jsonResponse(403, { code: "origin_denied" });
      }
    } catch {
      return jsonResponse(403, { code: "origin_denied" });
    }
  }

  const contentLength = Number(request.headers.get("content-length") || 0);
  if (Number.isFinite(contentLength) && contentLength > maxBodyBytes) {
    return jsonResponse(413, { code: "request_too_large" });
  }
  if (!request.headers.get("content-type")?.toLowerCase().includes("application/json")) {
    return jsonResponse(415, { code: "invalid_request" });
  }

  let rawBody;
  try {
    rawBody = await readBoundedBody(request);
  } catch {
    return invalidRequest();
  }
  if (rawBody === null) return jsonResponse(413, { code: "request_too_large" });

  let body;
  try {
    body = JSON.parse(rawBody);
  } catch {
    return invalidRequest();
  }

  const input = parseMessages(body);
  if (!input) return invalidRequest();

  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) return jsonResponse(503, { code: "not_configured" });
  if (isRateLimited(context.ip)) return jsonResponse(429, { code: "rate_limited" }, { "Retry-After": "60" });

  const model = process.env.OPENAI_MODEL?.trim() || "gpt-5.4-mini";
  if (!/^[a-zA-Z0-9._-]{1,100}$/.test(model)) {
    return jsonResponse(503, { code: "not_configured" });
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8_500);
  try {
    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        instructions: systemInstructions(input.language),
        input: input.messages,
        max_output_tokens: 500,
        store: false,
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      console.error("OpenAI chat request failed with status", response.status);
      if (response.status === 401 || response.status === 403) {
        return jsonResponse(502, { code: "provider_auth" });
      }
      if (response.status === 429) {
        return jsonResponse(429, { code: "provider_quota" });
      }
      if (response.status === 404) {
        return jsonResponse(502, { code: "provider_model" });
      }
      return jsonResponse(502, { code: "provider_error" });
    }

    const responseBody = await response.json();
    const reply = extractText(responseBody);
    if (!reply) {
      console.error("OpenAI chat response contained no text output.");
      return jsonResponse(502, { code: "provider_error" });
    }
    return jsonResponse(200, { reply });
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      return jsonResponse(504, { code: "timeout" });
    }
    console.error("OpenAI chat service request failed.");
    return jsonResponse(502, { code: "provider_error" });
  } finally {
    clearTimeout(timeout);
  }
}
