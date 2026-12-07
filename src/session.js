export const ITERATIONS = 100000;
export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const SLIDING_REFRESH_MS = 60 * 60 * 1000;
const COOKIE_NAME = "wm_sid";
const enc = new TextEncoder();

export function json(data, status) {
  return new Response(JSON.stringify(data), {
    status: status || 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff"
    }
  });
}
export function fail(message, status, code) {
  return json({ ok: false, error: message, code: code || "" }, status || 400);
}
export function normalizeEmail(v) {
  return String(v == null ? "" : v).trim().toLowerCase();
}
export function validEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}
export function b64encode(bytes) {
  const u8 = bytes instanceof ArrayBuffer ? new Uint8Array(bytes) : bytes;
  let s = "";
  for (let i = 0; i < u8.length; i += 1) s += String.fromCharCode(u8[i]);
  return btoa(s);
}
export async function sha256Hex(text) {
  const digest = await crypto.subtle.digest("SHA-256", enc.encode(String(text)));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
export async function pbkdf2Hash(password, saltB64, iterations) {
  const rounds = Math.min(ITERATIONS, Math.max(10000, Number(iterations) || ITERATIONS));
  const saltBin = atob(saltB64);
  const salt = new Uint8Array(saltBin.length);
  for (let i = 0; i < saltBin.length; i += 1) salt[i] = saltBin.charCodeAt(i);
  const key = await crypto.subtle.importKey("raw", enc.encode(String(password)), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt, iterations: rounds, hash: "SHA-256" },
    key,
    256
  );
  return b64encode(bits);
}
export function safeEqual(a, b) {
  const x = String(a || "");
  const y = String(b || "");
  if (x.length !== y.length || !x.length) return false;
  let diff = 0;
  for (let i = 0; i < x.length; i += 1) diff |= x.charCodeAt(i) ^ y.charCodeAt(i);
  return diff === 0;
}
export function isLocalHost(request) {
  try {
    const host = new URL(request.url).hostname.toLowerCase();
    return host === "localhost" || host === "127.0.0.1" || host === "::1" || host === "[::1]";
  } catch {
    return false;
  }
}
// 只在本机 wrangler dev --var LOCAL_AUTH:1 时启用。线上即使误带该变量，也必须同时来自回环地址。
export function localAuthEnabled(request, env) {
  if (!env || String(env.LOCAL_AUTH || "") !== "1") return false;
  const ip = String(request.headers.get("cf-connecting-ip") || "");
  if (ip === "127.0.0.1" || ip === "::1") return true;
  const headerHost = String(request.headers.get("host") || "").toLowerCase();
  if (headerHost.startsWith("127.0.0.1") || headerHost.startsWith("localhost") || headerHost.startsWith("[::1]")) return true;
  return isLocalHost(request);
}
export function clientIp(request) {
  return request.headers.get("cf-connecting-ip") || "unknown";
}
export function newId(prefix) {
  return prefix + "_" + crypto.randomUUID().replace(/-/g, "").slice(0, 16);
}
export function cleanText(value, max) {
  return String(value == null ? "" : value).replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, max);
}
export function validDate(value) {
  if (!value) return true;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(value + "T00:00:00Z");
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}
export function todayStamp() {
  return new Date().toISOString().slice(0, 10);
}
function parseCookies(header) {
  const out = {};
  String(header || "").split(";").forEach((part) => {
    const idx = part.indexOf("=");
    if (idx < 0) return;
    const key = part.slice(0, idx).trim();
    if (!key) return;
    try { out[key] = decodeURIComponent(part.slice(idx + 1).trim()); }
    catch { out[key] = part.slice(idx + 1).trim(); }
  });
  return out;
}
export function sessionCookie(token, local) {
  const secure = local ? "" : "; Secure";
  return COOKIE_NAME + "=" + token + "; Path=/; HttpOnly; SameSite=Lax" + secure +
    "; Max-Age=" + Math.floor(SESSION_TTL_MS / 1000);
}
export function person(row, spaceNick, spaceAvatar) {
  if (!row) return null;
  const nick = cleanText(spaceNick || row.nick_name || "", 24);
  const avatar = cleanText(spaceAvatar || row.avatar_url || "", 300);
  return { nickName: nick || "未命名", emoji: cleanText(row.emoji || "🌙", 16), avatarUrl: avatar };
}
export async function currentAuth(request, env) {
  const header = request.headers.get("cookie") || "";
  const token = parseCookies(header)[COOKIE_NAME];
  if (!token) return null;
  const tokenHash = await sha256Hex(token);
  const session = await env.DB.prepare("SELECT * FROM sessions WHERE token_hash = ?1").bind(tokenHash).first();
  if (!session) return null;
  const now = Date.now();
  if (session.revoked_at || session.expires_at <= now) return null;
  const user = await env.DB.prepare(
    "SELECT id, email, nick_name, emoji, avatar_url, status, password_hash, password_salt, pbkdf2_iterations FROM users WHERE id = ?1"
  ).bind(session.user_id).first();
  if (!user || user.status !== "active") return null;
  if (now - session.last_seen_at > SLIDING_REFRESH_MS) {
    await env.DB.prepare("UPDATE sessions SET last_seen_at = ?1, expires_at = ?2 WHERE id = ?3")
      .bind(now, now + SESSION_TTL_MS, session.id).run();
  }
  return { user, session };
}
export async function createSession(env, userId, request) {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  const token = [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
  const tokenHash = await sha256Hex(token);
  const now = Date.now();
  await env.DB.prepare(
    "INSERT INTO sessions (id,user_id,token_hash,user_agent,created_at,last_seen_at,expires_at,revoked_at) VALUES (?1,?2,?3,?4,?5,?6,?7,0)"
  ).bind(
    newId("sess"),
    userId,
    tokenHash,
    cleanText(request.headers.get("user-agent") || "", 200),
    now,
    now,
    now + SESSION_TTL_MS
  ).run();
  return token;
}
