import {
  ITERATIONS, b64encode, cleanText, createSession, currentAuth, fail, json, newId, normalizeEmail,
  pbkdf2Hash, safeEqual, sessionCookie, validEmail
} from "./session.js";

function withCookie(body, token, status) {
  return new Response(JSON.stringify(body), {
    status: status || 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "Set-Cookie": sessionCookie(token, true)
    }
  });
}

export async function localRegister(env, request, body) {
  const email = normalizeEmail(body.email);
  const password = String(body.password || "");
  const nick = cleanText(body.nickName || body.name || "", 24);
  if (!validEmail(email)) return fail("邮箱格式不正确", 400, "BAD_EMAIL");
  if (password.length < 8 || password.length > 128) return fail("密码长度需为 8-128 位", 400, "BAD_PASSWORD");
  if (nick.length < 1) return fail("请填写昵称", 400, "BAD_NICK");
  const salt = b64encode(crypto.getRandomValues(new Uint8Array(16)));
  const hash = await pbkdf2Hash(password, salt, ITERATIONS);
  const now = Date.now();
  const id = newId("u");
  try {
    await env.DB.prepare(
      `INSERT INTO users (
        id, email, nick_name, emoji, avatar_url, phone, campus_card, student_no, class_name,
        role, status, default_address_id, password_hash, password_salt, pbkdf2_iterations,
        created_at, updated_at, last_login_at, is_demo, is_super
      ) VALUES (?1,?2,?3,'🌙','','','','','','user','active','',?4,?5,?6,?7,?7,?7,0,0)`
    ).bind(id, email, nick, hash, salt, ITERATIONS, now).run();
  } catch (error) {
    const message = String(error && error.message || "");
    if (/UNIQUE/i.test(message)) return fail("这个邮箱已经注册", 409, "EMAIL_TAKEN");
    return fail("注册暂时失败，请稍后重试", 500, "SERVER");
  }
  const token = await createSession(env, id, request);
  return withCookie({ ok: true, user: { id, nickName: nick, email } }, token);
}

export async function localLogin(env, request, body) {
  const email = normalizeEmail(body.email || body.account || "");
  const password = String(body.password || "");
  if (!validEmail(email) || !password) return fail("请输入账号（邮箱）和密码", 400, "MISSING_FIELD");
  const user = await env.DB.prepare(
    "SELECT id, status, password_hash, password_salt, pbkdf2_iterations FROM users WHERE email = ?1"
  ).bind(email).first();
  const hash = user ? await pbkdf2Hash(password, user.password_salt, user.pbkdf2_iterations) : "";
  if (!user || user.status !== "active" || !safeEqual(user.password_hash, hash)) {
    return fail("邮箱或密码不正确", 401, "BAD_LOGIN");
  }
  await env.DB.prepare("UPDATE users SET last_login_at = ?1 WHERE id = ?2").bind(Date.now(), user.id).run();
  const token = await createSession(env, user.id, request);
  return withCookie({ ok: true }, token);
}

export async function localMe(request, env) {
  const auth = await currentAuth(request, env);
  if (!auth) return json({ ok: true, user: null });
  const row = await env.DB.prepare(
    "SELECT id, email, nick_name, emoji, role, status FROM users WHERE id = ?1"
  ).bind(auth.user.id).first();
  if (!row || row.status !== "active") return json({ ok: true, user: null });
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
}

export async function localLogout(request, env) {
  const auth = await currentAuth(request, env);
  if (auth && auth.session) {
    await env.DB.prepare("UPDATE sessions SET revoked_at = ?1 WHERE id = ?2 AND revoked_at = 0")
      .bind(Date.now(), auth.session.id).run();
  }
  return new Response(JSON.stringify({ ok: true }), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "Set-Cookie": "wm_sid=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0"
    }
  });
}
