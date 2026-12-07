import { cleanText, clientIp, currentAuth, fail, json } from "./session.js";

function validMark(value) {
  const raw = cleanText(value, 16);
  if (!raw || [...raw].length > 8) return "";
  if (/[\s<>"'`\\/@]/.test(raw)) return "";
  return raw;
}
async function blocked(env, rules) {
  const now = Date.now();
  for (const rule of rules) {
    const row = await env.DB.prepare(
      "SELECT COUNT(*) AS n FROM auth_attempts WHERE scope = ?1 AND created_at > ?2"
    ).bind(rule.scope, now - rule.windowMs).first();
    if (Number(row && row.n) >= rule.limit) return true;
  }
  for (const rule of rules) {
    await env.DB.prepare("INSERT INTO auth_attempts (scope, created_at) VALUES (?1, ?2)").bind(rule.scope, now).run();
  }
  return false;
}

export async function handleProfile(request, env) {
  if (request.method !== "POST") return fail("不支持的请求", 405, "METHOD");
  try {
    const auth = await currentAuth(request, env);
    if (!auth) return fail("请先登录", 401, "AUTH");
    const ip = clientIp(request);
    if (await blocked(env, [
      { scope: "profile:user:" + auth.user.id, limit: 30, windowMs: 60 * 60 * 1000 },
      { scope: "profile:ip:" + ip, limit: 60, windowMs: 60 * 60 * 1000 }
    ])) return fail("操作过于频繁，请稍后再试", 429, "RATE_LIMIT");
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object" || Array.isArray(body)) return fail("请求体不是合法 JSON", 400, "BAD_JSON");
    const nick = cleanText(body.nickName, 24);
    const emoji = validMark(body.emoji);
    if (!nick) return fail("请填写昵称", 400, "BAD_NICK");
    if (!emoji) return fail("星球标记不正确", 400, "BAD_EMOJI");
    const now = Date.now();
    await env.DB.prepare(
      "UPDATE users SET nick_name = ?1, emoji = ?2, updated_at = ?3 WHERE id = ?4 AND status = 'active'"
    ).bind(nick, emoji, now, auth.user.id).run();
    const row = await env.DB.prepare(
      "SELECT id, email, nick_name, emoji, role, status FROM users WHERE id = ?1"
    ).bind(auth.user.id).first();
    if (!row || row.status !== "active") return fail("账号暂时不可用", 403, "AUTH");
    return json({
      ok: true,
      user: {
        id: row.id,
        email: row.email,
        nickName: row.nick_name,
        emoji: row.emoji || "🌙",
        role: row.role || "user"
      }
    });
  } catch (error) {
    console.error("profile", String(error && error.message || error).replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[email]"));
    return fail("保存暂时失败，请稍后重试", 500, "SERVER");
  }
}
