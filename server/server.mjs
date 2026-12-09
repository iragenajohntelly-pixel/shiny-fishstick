import { createServer } from "node:http";
import { scrypt, randomBytes, createHash, timingSafeEqual } from "node:crypto";
import { existsSync, readFileSync, statSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import mysql from "mysql2/promise";
import nodemailer from "nodemailer";
import { createServer as createViteServer } from "vite";

const scryptAsync = promisify(scrypt);
const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
const isProduction = process.env.NODE_ENV === "production" || process.argv.includes("--production");
const isPreview = process.argv.includes("--preview");
const databaseName = process.env.MYSQL_DATABASE || "kora_control_room";
const pool = mysql.createPool({
  host: process.env.MYSQL_HOST || "127.0.0.1",
  port: Number(process.env.MYSQL_PORT || 3306),
  database: databaseName,
  user: process.env.MYSQL_USER || "kora_app",
  password: process.env.MYSQL_PASSWORD || "",
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  dateStrings: true,
});

const gmailConfig = [process.env.GMAIL_USER, process.env.GMAIL_APP_PASSWORD, process.env.GMAIL_NOTIFY_TO];
if (gmailConfig.some(Boolean) && !gmailConfig.every(Boolean)) {
  throw new Error("Gmail notifications need GMAIL_USER, GMAIL_APP_PASSWORD, and GMAIL_NOTIFY_TO in .env.");
}
const mailer = gmailConfig.every(Boolean)
  ? nodemailer.createTransport({
    service: "gmail",
    auth: { user: process.env.GMAIL_USER, pass: process.env.GMAIL_APP_PASSWORD.replace(/\s/g, "") },
  })
  : null;

const sessionLifetimeSeconds = 7 * 24 * 60 * 60;
const cookieName = "kora_session";
const dummySalt = Buffer.alloc(16);
const dummyPasswordHash = `${dummySalt.toString("hex")}:${(await scryptAsync("not-a-real-password", dummySalt, 64)).toString("hex")}`;
const businessTypes = new Set(["financial", "sales", "operations", "team", "growth"]);
const masterClassAdminEmails = new Set(
  (process.env.MASTER_CLASS_ADMIN_EMAILS || "").split(",").map((email) => email.trim().toLowerCase()).filter(Boolean),
);
if ([...masterClassAdminEmails].some((email) => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
  throw new Error("MASTER_CLASS_ADMIN_EMAILS must contain valid comma-separated email addresses.");
}
if (process.env.MASTER_CLASS_ADMIN_BOOTSTRAP_TOKEN
  && (Buffer.byteLength(process.env.MASTER_CLASS_ADMIN_BOOTSTRAP_TOKEN) < 32 || process.env.MASTER_CLASS_ADMIN_BOOTSTRAP_TOKEN.length > 256)) {
  throw new Error("MASTER_CLASS_ADMIN_BOOTSTRAP_TOKEN must be between 32 and 256 characters.");
}
const masterClassRateLimits = new Map();
const authRateLimits = new Map();
const masterClassInterests = new Set([
  "AI fundamentals and responsible use",
  "Prompt writing and generative AI",
  "AI for work and business productivity",
  "Data analysis and automation",
  "Cybersecurity and digital safety",
  "Advanced digital tools",
]);

function sendJson(response, status, value, extraHeaders = {}) {
  response.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    ...securityHeaders(),
    ...extraHeaders,
  });
  response.end(JSON.stringify(value));
}

function securityHeaders() {
  const headers = {
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=()",
    "Content-Security-Policy": "default-src 'self'; base-uri 'self'; connect-src 'self'; font-src 'self' https://fonts.gstatic.com; form-action 'self'; frame-ancestors 'none'; img-src 'self' data:; object-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  };
  if (isProduction && !isPreview) {
    headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains";
  }
  return headers;
}

function sessionCookie(token, maxAge = sessionLifetimeSeconds) {
  const secure = isProduction && !isPreview ? "; Secure" : "";
  return `${cookieName}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`;
}

function sessionToken(request) {
  const cookieHeader = request.headers.cookie || "";
  const value = cookieHeader.split(";").map((part) => part.trim())
    .find((part) => part.startsWith(`${cookieName}=`))?.slice(cookieName.length + 1);
  return value && /^[a-f0-9]{64}$/.test(value) ? value : null;
}

async function currentUser(request) {
  const token = sessionToken(request);
  if (!token) return null;
  const now = Math.floor(Date.now() / 1000);
  const tokenHash = createHash("sha256").update(token).digest("hex");
  await pool.execute("DELETE FROM sessions WHERE expires_at <= ?", [now]);
  const [rows] = await pool.execute(`
    SELECT users.id, users.name, users.email, users.preferred_language
    FROM sessions JOIN users ON users.id = sessions.user_id
    WHERE sessions.token_hash = ? AND sessions.expires_at > ?
  `, [tokenHash, now]);
  return rows[0] || null;
}

function requestOriginIsAllowed(request) {
  const origin = request.headers.origin;
  if (!origin) return !isProduction;
  try {
    const parsedOrigin = new URL(origin);
    return parsedOrigin.host === request.headers.host && (!isProduction || parsedOrigin.protocol === "https:");
  } catch {
    return false;
  }
}

async function readJson(request) {
  const chunks = [];
  let length = 0;
  for await (const chunk of request) {
    length += chunk.length;
    if (length > 32_768) {
      const error = new Error("Request body is too large.");
      error.status = 413;
      throw error;
    }
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    const error = new Error("Send a valid JSON request.");
    error.status = 400;
    throw error;
  }
}

function publicUser(user) {
  return {
    id: Number(user.id),
    name: user.name,
    email: user.email,
    preferred_language: user.preferred_language,
    masterClassAdmin: masterClassAdminEmails.has(user.email.toLowerCase()),
  };
}

function passwordMatches(password, storedHash) {
  const [saltHex, expectedHex] = storedHash.split(":");
  if (!saltHex || !expectedHex || !/^[a-f0-9]+$/.test(saltHex) || !/^[a-f0-9]+$/.test(expectedHex)) return false;
  const expected = Buffer.from(expectedHex, "hex");
  if (expected.length !== 64 || expectedHex.length !== 128) return false;
  return scryptAsync(password, Buffer.from(saltHex, "hex"), expected.length).then((actual) =>
    actual.length === expected.length && timingSafeEqual(actual, expected));
}

function rateLimitKey(request, endpoint) {
  const forwardedFor = process.env.TRUST_PROXY === "true" ? request.headers["x-forwarded-for"] : null;
  const address = typeof forwardedFor === "string" && forwardedFor.trim()
    ? forwardedFor.split(",")[0].trim()
    : request.socket.remoteAddress || "unknown";
  return `${endpoint}:${address}`;
}

function isRateLimited(request, limits, endpoint, maximum, windowMilliseconds) {
  const now = Date.now();
  if (limits.size > 10_000) {
    for (const [key, limit] of limits) {
      if (now - limit.startedAt >= windowMilliseconds) limits.delete(key);
    }
  }
  const key = rateLimitKey(request, endpoint);
  const limit = limits.get(key);
  if (!limit || now - limit.startedAt >= windowMilliseconds) {
    limits.set(key, { startedAt: now, count: 1 });
    return false;
  }
  limit.count += 1;
  return limit.count > maximum;
}

function adminBootstrapTokenIsValid(value) {
  const expected = process.env.MASTER_CLASS_ADMIN_BOOTSTRAP_TOKEN || "";
  if (typeof value !== "string" || !expected || value.length > 256) return false;
  const submitted = Buffer.from(value);
  const configured = Buffer.from(expected);
  return submitted.length === configured.length && timingSafeEqual(submitted, configured);
}

function invalidInput(message) {
  const error = new Error(message);
  error.status = 400;
  return error;
}

function cleanText(value, label, maxLength, required = true) {
  const text = typeof value === "string" ? value.trim() : "";
  if ((!text && required) || text.length > maxLength || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(text)) {
    throw invalidInput(`${label} must be ${required ? "1" : "0"}–${maxLength} characters.`);
  }
  return text;
}

function validDate(value, label, required = false) {
  if ((value === null || value === undefined || value === "") && !required) return null;
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw invalidInput(`${label} must be a valid date.`);
  }
  const parsed = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) {
    throw invalidInput(`${label} must be a valid date.`);
  }
  return value;
}

function validAmount(value, label, required = true) {
  if ((value === null || value === undefined || value === "") && !required) return null;
  const amount = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(amount) || amount < 0 || amount > 9999999999999.99 || Math.round(amount * 100) !== amount * 100) {
    throw invalidInput(`${label} must be a non-negative amount with up to two decimal places.`);
  }
  return amount;
}

function validProgress(value) {
  const progress = Number(value);
  if (!Number.isInteger(progress) || progress < 0 || progress > 100) {
    throw invalidInput("Progress must be a whole number from 0 to 100.");
  }
  return progress;
}

function allowMasterClassSubmission(request) {
  return !isRateLimited(request, masterClassRateLimits, "class-enrollment", 10, 60 * 60 * 1000);
}

function parseMasterClassRegistration(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw invalidInput("Send a valid enrollment form.");
  }
  if (typeof body.website === "string" && body.website.trim()) {
    throw invalidInput("The enrollment form could not be accepted.");
  }
  const email = cleanText(body.email, "Email address", 254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw invalidInput("Enter a valid email address.");
  const phone = cleanText(body.phone, "Phone number", 30, false);
  if (phone && !/^[+0-9()\-\s]{6,30}$/.test(phone)) throw invalidInput("Enter a valid phone number or leave it blank.");
  if (!["beginner", "intermediate", "advanced"].includes(body.experienceLevel)) {
    throw invalidInput("Choose your current experience level.");
  }
  if (!Array.isArray(body.learningInterests) || body.learningInterests.length < 1 || body.learningInterests.length > masterClassInterests.size
    || body.learningInterests.some((interest) => typeof interest !== "string" || !masterClassInterests.has(interest))
    || new Set(body.learningInterests).size !== body.learningInterests.length) {
    throw invalidInput("Choose at least one valid learning topic.");
  }
  if (body.consent !== true) throw invalidInput("Please agree to be contacted about this class.");
  return {
    fullName: cleanText(body.fullName, "Full name", 100),
    email,
    phone,
    experienceLevel: body.experienceLevel,
    learningInterests: body.learningInterests.join(", "),
    learningGoals: cleanText(body.learningGoals, "Learning goals", 600, false),
  };
}

function parseBusinessRecord(type, body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) throw invalidInput("Send a valid business record.");
  if (type === "financial") {
    return {
      entryDate: validDate(body.entryDate, "Entry date", true),
      revenue: validAmount(body.revenue, "Revenue"),
      expenses: validAmount(body.expenses, "Expenses"),
      notes: cleanText(body.notes, "Notes", 500, false),
    };
  }
  if (type === "sales") {
    if (!["lead", "qualified", "proposal", "won", "lost"].includes(body.stage)) throw invalidInput("Choose a valid sales stage.");
    return {
      title: cleanText(body.title, "Opportunity name", 160),
      value: validAmount(body.value, "Opportunity value"),
      stage: body.stage,
      expectedCloseDate: validDate(body.expectedCloseDate, "Expected close date"),
    };
  }
  if (type === "operations") {
    if (!["planned", "in_progress", "done"].includes(body.status)) throw invalidInput("Choose a valid task status.");
    return {
      title: cleanText(body.title, "Task name", 160),
      status: body.status,
      dueDate: validDate(body.dueDate, "Due date"),
    };
  }
  if (type === "team") {
    return {
      role: cleanText(body.role, "Team role or workstream", 100),
      progress: validProgress(body.progress),
      periodStart: validDate(body.periodStart, "Reporting period", true),
      notes: cleanText(body.notes, "Notes", 500, false),
    };
  }
  if (type === "growth") {
    return {
      title: cleanText(body.title, "Goal name", 160),
      targetRevenue: validAmount(body.targetRevenue, "Target revenue", false),
      progress: validProgress(body.progress),
      dueDate: validDate(body.dueDate, "Target date"),
    };
  }
  throw invalidInput("Choose a supported business data section.");
}

const businessSql = {
  financial: {
    list: `SELECT id, entry_date AS entryDate, revenue, expenses, notes, created_at AS createdAt
      FROM financial_entries WHERE user_id = ? ORDER BY entry_date DESC, id DESC LIMIT 200`,
    insert: `INSERT INTO financial_entries (user_id, entry_date, revenue, expenses, notes) VALUES (?, ?, ?, ?, ?)`,
    update: `UPDATE financial_entries SET entry_date = ?, revenue = ?, expenses = ?, notes = ? WHERE user_id = ? AND id = ?`,
    remove: "DELETE FROM financial_entries WHERE user_id = ? AND id = ?",
    values: (record) => [record.entryDate, record.revenue, record.expenses, record.notes],
  },
  sales: {
    list: `SELECT id, title, value_rwf AS value, stage, expected_close_date AS expectedCloseDate, created_at AS createdAt
      FROM sales_opportunities WHERE user_id = ? ORDER BY created_at DESC, id DESC LIMIT 200`,
    insert: `INSERT INTO sales_opportunities (user_id, title, value_rwf, stage, expected_close_date) VALUES (?, ?, ?, ?, ?)`,
    update: `UPDATE sales_opportunities SET title = ?, value_rwf = ?, stage = ?, expected_close_date = ? WHERE user_id = ? AND id = ?`,
    remove: "DELETE FROM sales_opportunities WHERE user_id = ? AND id = ?",
    values: (record) => [record.title, record.value, record.stage, record.expectedCloseDate],
  },
  operations: {
    list: `SELECT id, title, status, due_date AS dueDate, created_at AS createdAt
      FROM operational_tasks WHERE user_id = ? ORDER BY created_at DESC, id DESC LIMIT 200`,
    insert: "INSERT INTO operational_tasks (user_id, title, status, due_date) VALUES (?, ?, ?, ?)",
    update: "UPDATE operational_tasks SET title = ?, status = ?, due_date = ? WHERE user_id = ? AND id = ?",
    remove: "DELETE FROM operational_tasks WHERE user_id = ? AND id = ?",
    values: (record) => [record.title, record.status, record.dueDate],
  },
  team: {
    list: `SELECT id, role, progress, period_start AS periodStart, notes, created_at AS createdAt
      FROM team_records WHERE user_id = ? ORDER BY period_start DESC, id DESC LIMIT 200`,
    insert: "INSERT INTO team_records (user_id, role, progress, period_start, notes) VALUES (?, ?, ?, ?, ?)",
    update: "UPDATE team_records SET role = ?, progress = ?, period_start = ?, notes = ? WHERE user_id = ? AND id = ?",
    remove: "DELETE FROM team_records WHERE user_id = ? AND id = ?",
    values: (record) => [record.role, record.progress, record.periodStart, record.notes],
  },
  growth: {
    list: `SELECT id, title, target_revenue_rwf AS targetRevenue, progress, due_date AS dueDate, created_at AS createdAt
      FROM growth_goals WHERE user_id = ? ORDER BY created_at DESC, id DESC LIMIT 200`,
    insert: "INSERT INTO growth_goals (user_id, title, target_revenue_rwf, progress, due_date) VALUES (?, ?, ?, ?, ?)",
    update: "UPDATE growth_goals SET title = ?, target_revenue_rwf = ?, progress = ?, due_date = ? WHERE user_id = ? AND id = ?",
    remove: "DELETE FROM growth_goals WHERE user_id = ? AND id = ?",
    values: (record) => [record.title, record.targetRevenue, record.progress, record.dueDate],
  },
};

function recordType(type) {
  if (!businessTypes.has(type)) throw invalidInput("Choose a supported business data section.");
  return businessSql[type];
}

async function sendAccountNotification() {
  if (!mailer) return "not_configured";
  try {
    await mailer.sendMail({
      from: process.env.GMAIL_USER,
      to: process.env.GMAIL_NOTIFY_TO,
      subject: "New Kora account created",
      text: "A new account was created in Kora. No name, email address, password, financial details, or application data are included in this notification.",
    });
    return "sent";
  } catch (error) {
    console.error("Gmail account notification failed.", {
      code: error && typeof error === "object" && "code" in error ? error.code : "UNKNOWN",
    });
    return "failed";
  }
}

async function handleBusinessApi(request, response, url, user) {
  const parts = url.pathname.split("/").filter(Boolean);
  const type = parts[2];
  if (parts.length === 2 && request.method === "GET") {
    const results = await Promise.all([...businessTypes].map(async (item) => {
      const [rows] = await pool.execute(businessSql[item].list, [user.id]);
      return [item, rows];
    }));
    sendJson(response, 200, Object.fromEntries(results));
    return;
  }
  if (parts[2] === "summary" && request.method === "GET") {
    const [[financialRows], [salesRows], [operationRows], [teamRows], [growthRows]] = await Promise.all([
      pool.execute("SELECT COUNT(*) AS entries, COALESCE(SUM(revenue), 0) AS revenue, COALESCE(SUM(expenses), 0) AS expenses FROM financial_entries WHERE user_id = ?", [user.id]),
      pool.execute("SELECT COUNT(*) AS opportunities, COALESCE(SUM(CASE WHEN stage NOT IN ('won','lost') THEN value_rwf ELSE 0 END), 0) AS pipeline FROM sales_opportunities WHERE user_id = ?", [user.id]),
      pool.execute("SELECT COUNT(*) AS tasks, COALESCE(SUM(status = 'done'), 0) AS completed FROM operational_tasks WHERE user_id = ?", [user.id]),
      pool.execute("SELECT COUNT(*) AS records, COALESCE(AVG(progress), 0) AS averageProgress FROM team_records WHERE user_id = ?", [user.id]),
      pool.execute("SELECT COUNT(*) AS goals, COALESCE(AVG(progress), 0) AS averageProgress FROM growth_goals WHERE user_id = ?", [user.id]),
    ]);
    const financial = financialRows[0];
    sendJson(response, 200, {
      financial: { entries: Number(financial.entries), revenue: Number(financial.revenue), expenses: Number(financial.expenses), profit: Number(financial.revenue) - Number(financial.expenses) },
      sales: { opportunities: Number(salesRows[0].opportunities), pipeline: Number(salesRows[0].pipeline) },
      operations: { tasks: Number(operationRows[0].tasks), completed: Number(operationRows[0].completed) },
      team: { records: Number(teamRows[0].records), averageProgress: Math.round(Number(teamRows[0].averageProgress)) },
      growth: { goals: Number(growthRows[0].goals), averageProgress: Math.round(Number(growthRows[0].averageProgress)) },
    });
    return;
  }
  if (!type || !businessTypes.has(type)) {
    sendJson(response, 404, { error: "Business data section not found." });
    return;
  }
  const statements = recordType(type);
  if (parts.length === 3 && request.method === "GET") {
    const [rows] = await pool.execute(statements.list, [user.id]);
    sendJson(response, 200, rows);
    return;
  }
  if (!requestOriginIsAllowed(request)) {
    sendJson(response, 403, { error: "This request could not be verified." });
    return;
  }
  if (parts.length === 3 && request.method === "POST") {
    const record = parseBusinessRecord(type, await readJson(request));
    const [result] = await pool.execute(statements.insert, [user.id, ...statements.values(record)]);
    sendJson(response, 201, { id: Number(result.insertId), ...record });
    return;
  }
  if (parts.length === 4 && ["PUT", "DELETE"].includes(request.method)) {
    const id = Number(parts[3]);
    if (!Number.isSafeInteger(id) || id < 1) throw invalidInput("Choose a valid record.");
    const [result] = request.method === "DELETE"
      ? await pool.execute(statements.remove, [user.id, id])
      : await pool.execute(statements.update, [...statements.values(parseBusinessRecord(type, await readJson(request))), user.id, id]);
    if (result.affectedRows === 0) {
      sendJson(response, 404, { error: "Record not found." });
      return;
    }
    sendJson(response, 200, { updated: true });
    return;
  }
  sendJson(response, 405, { error: "Method not allowed." }, { Allow: "GET, POST, PUT, DELETE" });
}

async function handleMasterClassApi(request, response, url) {
  if (url.pathname === "/api/master-class/registrations" && request.method === "POST") {
    if (!requestOriginIsAllowed(request)) {
      sendJson(response, 403, { error: "This request could not be verified." });
      return;
    }
    if (!allowMasterClassSubmission(request)) {
      sendJson(response, 429, { error: "Too many enrollment attempts. Please try again later." });
      return;
    }
    const registration = parseMasterClassRegistration(await readJson(request));
      try {
        await pool.execute(`
          INSERT INTO master_class_registrations
            (full_name, email, phone, experience_level, learning_interests, learning_goals)
          VALUES (?, ?, ?, ?, ?, ?)
        `, [registration.fullName, registration.email, registration.phone, registration.experienceLevel,
          registration.learningInterests, registration.learningGoals]);
      } catch (error) {
        if (error.code === "ER_DUP_ENTRY") {
          sendJson(response, 409, { error: "This email is already registered. Contact the class organizer if you need to update your application." });
          return;
        }
        throw error;
      }
    sendJson(response, 201, { received: true });
    return;
  }

  const user = await currentUser(request);
  if (!user) {
    sendJson(response, 401, { error: "Sign in with an authorized organizer account to review applications." });
    return;
  }
  if (!masterClassAdminEmails.has(user.email.toLowerCase())) {
    sendJson(response, 403, { error: "This account is not authorized to review class applications." });
    return;
  }
  if (url.pathname === "/api/master-class/registrations" && request.method === "GET") {
    const [rows] = await pool.execute(`
      SELECT id, full_name AS fullName, email, phone, experience_level AS experienceLevel,
        learning_interests AS learningInterests, learning_goals AS learningGoals, submitted_at AS submittedAt
      FROM master_class_registrations
      ORDER BY submitted_at DESC, id DESC
      LIMIT 500
    `);
    sendJson(response, 200, rows);
    return;
  }
  const match = url.pathname.match(/^\/api\/master-class\/registrations\/(\d+)$/);
  if (match && request.method === "DELETE") {
    if (!requestOriginIsAllowed(request)) {
      sendJson(response, 403, { error: "This request could not be verified." });
      return;
    }
    const id = Number(match[1]);
    if (!Number.isSafeInteger(id) || id < 1) throw invalidInput("Choose a valid application.");
    const [result] = await pool.execute("DELETE FROM master_class_registrations WHERE id = ?", [id]);
    if (result.affectedRows === 0) {
      sendJson(response, 404, { error: "Application not found." });
      return;
    }
    sendJson(response, 200, { deleted: true });
    return;
  }
  sendJson(response, 405, { error: "Method not allowed." }, { Allow: "GET, POST, DELETE" });
}

async function handleApi(request, response, url) {
  if (url.pathname === "/api/health" && request.method === "GET") {
    await pool.query("SELECT 1");
    sendJson(response, 200, { status: "ok", database: "mysql" });
    return;
  }

  if (url.pathname === "/api/catalogue" && request.method === "GET") {
    const [rows] = await pool.execute(`
      SELECT s.id, s.category_id, c.name_en AS category_en, c.name_kin AS category_kin,
        s.title_en, s.title_kin, s.requirements_en, s.requirements_kin,
        s.fee_rwf, s.processing_days, s.irembo_url, s.verification_status, s.updated_at
      FROM service_catalogue s
      JOIN categories c ON c.id = s.category_id
      ORDER BY c.name_en, s.title_en
    `);
    sendJson(response, 200, rows);
    return;
  }

  if (url.pathname === "/api/auth/me" && request.method === "GET") {
    const user = await currentUser(request);
    sendJson(response, 200, { user: user ? publicUser(user) : null });
    return;
  }

  if (url.pathname.startsWith("/api/master-class/")) {
    await handleMasterClassApi(request, response, url);
    return;
  }

  if (!url.pathname.startsWith("/api/")) {
    sendJson(response, 404, { error: "Not found." });
    return;
  }

  if (url.pathname.startsWith("/api/auth/") && !requestOriginIsAllowed(request)) {
    sendJson(response, 403, { error: "This request could not be verified." });
    return;
  }

  if (url.pathname === "/api/auth/logout" && request.method === "POST") {
    const token = sessionToken(request);
    if (token) {
      await pool.execute("DELETE FROM sessions WHERE token_hash = ?", [createHash("sha256").update(token).digest("hex")]);
    }
    sendJson(response, 200, { user: null }, { "Set-Cookie": sessionCookie("", 0) });
    return;
  }

  if (url.pathname === "/api/auth/preferences") {
    if (request.method !== "PUT") {
      sendJson(response, 405, { error: "Method not allowed." }, { Allow: "PUT" });
      return;
    }
    const user = await currentUser(request);
    if (!user) {
      sendJson(response, 401, { error: "Sign in to update your preferences." });
      return;
    }
    const body = await readJson(request);
    if (!body || typeof body !== "object" || Array.isArray(body) || !["kin", "en"].includes(body.preferredLanguage)) {
      sendJson(response, 400, { error: "Choose Kinyarwanda or English." });
      return;
    }
    await pool.execute("UPDATE users SET preferred_language = ? WHERE id = ?", [body.preferredLanguage, user.id]);
    sendJson(response, 200, { preferredLanguage: body.preferredLanguage });
    return;
  }

  if (url.pathname === "/api/service-activity") {
    const user = await currentUser(request);
    if (!user) {
      sendJson(response, 401, { error: "Sign in to view your Irembo link history." });
      return;
    }
    if (request.method === "GET") {
      const [rows] = await pool.execute(`
        SELECT a.id, a.service_id, s.title_en, s.title_kin, a.created_at
        FROM service_activity a
        JOIN service_catalogue s ON s.id = a.service_id
        WHERE a.user_id = ?
        ORDER BY a.created_at DESC, a.id DESC LIMIT 50
      `, [user.id]);
      sendJson(response, 200, rows);
      return;
    }
    if (request.method !== "POST") {
      sendJson(response, 405, { error: "Method not allowed." }, { Allow: "GET, POST" });
      return;
    }
    if (!requestOriginIsAllowed(request)) {
      sendJson(response, 403, { error: "This request could not be verified." });
      return;
    }
    const body = await readJson(request);
    if (!body || typeof body !== "object" || Array.isArray(body) || typeof body.serviceId !== "string") {
      sendJson(response, 400, { error: "A valid service ID is required." });
      return;
    }
    const [services] = await pool.execute("SELECT id FROM service_catalogue WHERE id = ?", [body.serviceId]);
    if (!services.length) {
      sendJson(response, 404, { error: "Service not found." });
      return;
    }
    await pool.execute("INSERT INTO service_activity (user_id, service_id, action) VALUES (?, ?, 'irembo_link_opened')", [user.id, body.serviceId]);
    sendJson(response, 201, { recorded: true });
    return;
  }

  if (url.pathname.startsWith("/api/business")) {
    const user = await currentUser(request);
    if (!user) {
      sendJson(response, 401, { error: "Sign in to access your business records." });
      return;
    }
    await handleBusinessApi(request, response, url, user);
    return;
  }

  if (url.pathname !== "/api/auth/register" && url.pathname !== "/api/auth/login") {
    sendJson(response, 404, { error: "Not found." });
    return;
  }
  if (request.method !== "POST") {
    sendJson(response, 405, { error: "Method not allowed." }, { Allow: "POST" });
    return;
  }

  const isRegistration = url.pathname === "/api/auth/register";
  const rateLimit = isRateLimited(request, authRateLimits, isRegistration ? "auth-register" : "auth-login",
    isRegistration ? 10 : 30, isRegistration ? 60 * 60 * 1000 : 15 * 60 * 1000);
  if (rateLimit) {
    sendJson(response, 429, { error: "Too many account attempts. Please wait before trying again." });
    return;
  }

  const body = await readJson(request);
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    sendJson(response, 400, { error: "Send a JSON object." });
    return;
  }
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    sendJson(response, 400, { error: "Enter a valid email address." });
    return;
  }
  if (password.length < 12 || password.length > 128) {
    sendJson(response, 400, { error: "Use a password between 12 and 128 characters." });
    return;
  }

  let user;
  let notificationStatus = "not_applicable";
  if (url.pathname === "/api/auth/register") {
    const name = typeof body.name === "string" ? body.name.trim() : "";
    if (!name || name.length > 80 || /[\u0000-\u001f\u007f]/.test(name)) {
      sendJson(response, 400, { error: "Enter a name between 1 and 80 characters." });
      return;
    }
    if (masterClassAdminEmails.has(email) && !adminBootstrapTokenIsValid(body.adminBootstrapToken)) {
      sendJson(response, 403, { error: "An organizer setup code is required to create this organizer account." });
      return;
    }
    const salt = randomBytes(16);
    const passwordHash = `${salt.toString("hex")}:${(await scryptAsync(password, salt, 64)).toString("hex")}`;
    try {
      const [result] = await pool.execute("INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)", [name, email, passwordHash]);
      user = { id: Number(result.insertId), name, email, preferred_language: "kin" };
    } catch (error) {
      if (error.code === "ER_DUP_ENTRY") {
        sendJson(response, 409, { error: "An account with that email already exists. Sign in instead." });
        return;
      }
      throw error;
    }
    notificationStatus = await sendAccountNotification();
    if (notificationStatus === "not_configured") {
      console.warn("Gmail account notification not sent: configure GMAIL_USER, GMAIL_APP_PASSWORD, and GMAIL_NOTIFY_TO in .env.");
    }
  } else {
    const [rows] = await pool.execute("SELECT id, name, email, password_hash, preferred_language FROM users WHERE email = ?", [email]);
    const stored = rows[0];
    const passwordIsValid = passwordMatches(password, stored?.password_hash || dummyPasswordHash);
    if (!stored || !passwordIsValid) {
      sendJson(response, 401, { error: "Email or password is incorrect." });
      return;
    }
    user = { id: Number(stored.id), name: stored.name, email: stored.email, preferred_language: stored.preferred_language };
  }

  const token = randomBytes(32).toString("hex");
  const now = Math.floor(Date.now() / 1000);
  await pool.execute("DELETE FROM sessions WHERE expires_at <= ?", [now]);
  await pool.execute("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)", [
    createHash("sha256").update(token).digest("hex"), user.id, now + sessionLifetimeSeconds,
  ]);
  sendJson(response, 200, { user: publicUser(user), notificationStatus }, { "Set-Cookie": sessionCookie(token) });
}

const mimeTypes = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
};

async function serveProductionFile(request, response, pathname) {
  const distDirectory = resolve(root, "dist");
  const decodedPath = decodeURIComponent(pathname);
  let filePath = resolve(distDirectory, `.${decodedPath}`);
  if (!filePath.startsWith(`${distDirectory}${sep}`) && filePath !== distDirectory) {
    response.writeHead(400).end("Bad request");
    return;
  }
  if (!existsSync(filePath) || !statSync(filePath).isFile()) filePath = resolve(distDirectory, "index.html");
  const body = await readFile(filePath);
  response.writeHead(200, {
    "Content-Type": mimeTypes[extname(filePath)] || "application/octet-stream",
    ...securityHeaders(),
  });
  response.end(request.method === "HEAD" ? undefined : body);
}

async function start() {
  if (!Number.isInteger(Number(process.env.MYSQL_PORT || 3306))) throw new Error("MYSQL_PORT must be a valid port number.");
  if (isProduction && !masterClassAdminEmails.size) {
    throw new Error("Set MASTER_CLASS_ADMIN_EMAILS to at least one organizer email before production startup.");
  }
  if (isProduction && process.env.TRUST_PROXY !== "true") {
    throw new Error("Set TRUST_PROXY=true when running behind Railway's trusted reverse proxy.");
  }
  await pool.query("SELECT 1");
  const [tables] = await pool.execute(`
    SELECT COUNT(*) AS table_count FROM information_schema.tables
    WHERE table_schema = ? AND table_name IN (
      'users', 'sessions', 'categories', 'service_catalogue', 'service_activity',
      'financial_entries', 'sales_opportunities', 'operational_tasks', 'team_records', 'growth_goals',
      'master_class_registrations'
    )
  `, [databaseName]);
  if (Number(tables[0].table_count) !== 11) {
    throw new Error(`MySQL database "${databaseName}" is missing tables. Import database/mysql-schema.sql and the required migration with phpMyAdmin first.`);
  }
  const invalidLinks = await pool.execute("SELECT id, irembo_url FROM service_catalogue");
  for (const service of invalidLinks[0]) {
    try {
      const destination = new URL(service.irembo_url);
      if (destination.protocol !== "https:" || destination.hostname !== "irembo.gov.rw") {
        throw new Error(`Service catalogue contains a non-Irembo URL: ${service.id}`);
      }
    } catch (error) {
      if (error instanceof TypeError) throw new Error(`Service catalogue contains an invalid URL: ${service.id}`);
      throw error;
    }
  }

  if (mailer) console.log(`Gmail account notifications are configured for ${process.env.GMAIL_NOTIFY_TO}.`);
  else console.warn("Gmail account notifications are disabled; add mail settings to .env to enable them.");

  const vite = isProduction ? null : await createViteServer({
    configFile: resolve(root, "vite.config.ts"),
    root,
    server: { middlewareMode: true },
    appType: "spa",
  });
  const server = createServer(async (request, response) => {
    try {
      const url = new URL(request.url || "/", `http://${request.headers.host || "localhost"}`);
      if (url.pathname.startsWith("/api/")) {
        await handleApi(request, response, url);
        return;
      }
      if (request.method !== "GET" && request.method !== "HEAD") {
        response.writeHead(405, { Allow: "GET, HEAD" }).end("Method not allowed");
        return;
      }
      if (vite) {
        vite.middlewares(request, response, (error) => {
          if (error) {
            vite.ssrFixStacktrace(error);
            console.error(error);
            if (!response.headersSent) response.writeHead(500).end("Internal server error");
          }
        });
        return;
      }
      await serveProductionFile(request, response, url.pathname);
    } catch (error) {
      console.error("Request failed:", error);
      const status = error.status || 500;
      sendJson(response, status, { error: status < 500 ? error.message : "The request could not be completed." });
    }
  });

  const port = Number(process.env.PORT || 5173);
  const host = process.env.HOST || (isProduction ? "0.0.0.0" : "127.0.0.1");
  server.listen(port, host, () => {
    console.log(`Kora is ready at http://${host}:${port}`);
    console.log(`MySQL database: ${databaseName} on ${process.env.MYSQL_HOST || "127.0.0.1"}:${process.env.MYSQL_PORT || 3306}`);
    if (isProduction) console.log("Production cookies require HTTPS at the public endpoint.");
  });

  for (const signal of ["SIGINT", "SIGTERM"]) {
    process.on(signal, () => {
      server.close(() => {
        vite?.close();
        pool.end().then(() => process.exit(0)).catch((error) => {
          console.error("Could not close the MySQL connection pool.", error);
          process.exit(1);
        });
      });
    });
  }
}

start().catch((error) => {
  console.error("Kora could not start:", error);
  console.error("Check that XAMPP MySQL is running, .env has valid MYSQL_* settings, and database/mysql-schema.sql has been imported.");
  pool.end().finally(() => process.exit(1));
});
