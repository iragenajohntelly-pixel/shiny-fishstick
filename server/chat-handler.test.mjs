import assert from "node:assert/strict";
import { test } from "node:test";
import { handleChatRequest } from "./chat-handler.mjs";

const validPayload = {
  language: "en",
  messages: [{ role: "user", content: "How do I plan a small garden?" }],
};

function createRequest(payload = validPayload, headers = {}, method = "POST") {
  return new Request("https://example.test/.netlify/functions/chat", {
    method,
    headers: { "content-type": "application/json", ...headers },
    ...(method === "POST" && payload !== undefined
      ? { body: typeof payload === "string" ? payload : JSON.stringify(payload) }
      : {}),
  });
}

async function withEnvironment(name, value, callback) {
  const original = process.env[name];
  if (value === undefined) delete process.env[name];
  else process.env[name] = value;
  try {
    await callback();
  } finally {
    if (original === undefined) delete process.env[name];
    else process.env[name] = original;
  }
}

async function withFetch(fetchImplementation, callback) {
  const original = globalThis.fetch;
  globalThis.fetch = fetchImplementation;
  try {
    await callback();
  } finally {
    globalThis.fetch = original;
  }
}

test("rejects methods other than POST", async () => {
  const response = await handleChatRequest(createRequest(undefined, {}, "GET"));
  assert.equal(response.status, 405);
  assert.equal(response.headers.get("allow"), "POST");
});

test("rejects cross-origin requests", async () => {
  const response = await handleChatRequest(
    createRequest(validPayload, { origin: "https://attacker.example" }),
  );
  assert.equal(response.status, 403);
});

test("rejects request bodies larger than the streaming limit", async () => {
  const response = await handleChatRequest(createRequest("x".repeat(20_001)));
  assert.equal(response.status, 413);
  assert.deepEqual(await response.json(), { code: "request_too_large" });
});

test("reports missing server configuration without calling the provider", async () => {
  await withEnvironment("OPENAI_API_KEY", undefined, async () => {
    await withFetch(async () => {
      assert.fail("Provider must not be called without an API key");
    }, async () => {
      const response = await handleChatRequest(createRequest(), { ip: "missing-key-test" });
      assert.equal(response.status, 503);
      assert.deepEqual(await response.json(), { code: "not_configured" });
    });
  });
});

test("sends a bounded, non-stored request and parses the Responses API output", async () => {
  await withEnvironment("OPENAI_API_KEY", "test-key", async () => {
    await withFetch(async (url, options) => {
      assert.equal(url, "https://api.openai.com/v1/responses");
      assert.equal(options.headers.Authorization, "Bearer test-key");
      const body = JSON.parse(options.body);
      assert.equal(body.store, false);
      assert.equal(body.max_output_tokens, 500);
      assert.equal(body.input[0].content, validPayload.messages[0].content);
      return Response.json({
        output: [{
          type: "message",
          content: [{ type: "output_text", text: "Start with a soil test." }],
        }],
      });
    }, async () => {
      const response = await handleChatRequest(createRequest(), { ip: "success-test" });
      assert.equal(response.status, 200);
      assert.deepEqual(await response.json(), { reply: "Start with a soil test." });
    });
  });
});

test("maps provider failures to an explicit service error", async () => {
  await withEnvironment("OPENAI_API_KEY", "test-key", async () => {
    await withFetch(async () => new Response(null, { status: 429 }), async () => {
      const response = await handleChatRequest(createRequest(), { ip: "provider-error-test" });
      assert.equal(response.status, 429);
      assert.deepEqual(await response.json(), { code: "provider_quota" });
    });
  });

  test("distinguishes rejected keys from unavailable models", async () => {
    await withEnvironment("OPENAI_API_KEY", "test-key", async () => {
      await withFetch(async () => new Response(null, { status: 401 }), async () => {
        const response = await handleChatRequest(createRequest(), { ip: "provider-auth-test" });
        assert.equal(response.status, 502);
        assert.deepEqual(await response.json(), { code: "provider_auth" });
      });

      await withFetch(async () => new Response(null, { status: 404 }), async () => {
        const response = await handleChatRequest(createRequest(), { ip: "provider-model-test" });
        assert.equal(response.status, 502);
        assert.deepEqual(await response.json(), { code: "provider_model" });
      });
    });
  });
});

test("limits requests from the same IP in a rolling minute", async () => {
  await withEnvironment("OPENAI_API_KEY", "test-key", async () => {
    let providerCalls = 0;
    await withFetch(async () => {
      providerCalls += 1;
      return Response.json({ output_text: "A useful next step." });
    }, async () => {
      const ip = `rate-limit-${Date.now()}`;
      for (let count = 0; count < 8; count += 1) {
        const response = await handleChatRequest(createRequest(), { ip });
        assert.equal(response.status, 200);
      }
      const limitedResponse = await handleChatRequest(createRequest(), { ip });
      assert.equal(limitedResponse.status, 429);
      assert.equal(limitedResponse.headers.get("retry-after"), "60");
      assert.equal(providerCalls, 8);
    });
  });
});
