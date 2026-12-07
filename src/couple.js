import {
  cleanText, clientIp, currentAuth, fail, json, localAuthEnabled, newId, pbkdf2Hash,
  person, safeEqual, todayStamp, validDate
} from "./session.js";

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const CODE_RE = /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/;
const INVITE_TTL_MS = 24 * 60 * 60 * 1000;
const THEMES = new Set(["moon", "dusk", "tide", "forest"]);

function inviteCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  let out = "";
  for (let i = 0; i < 6; i += 1) out += ALPHABET[bytes[i] % ALPHABET.length];
  return out;
}
function normalizeCode(value) {
  return String(value || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
}
function changes(result) {
  return Number(result && result.meta && result.meta.changes) || 0;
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
async function activeMember(env, userId) {
  return env.DB.prepare(
    `SELECT m.couple_id, m.nick_name, m.avatar_url, m.joined_at, s.name, s.welcome, s.theme,
            s.met_on, s.anniversary, s.home_note, s.cat_name, s.created_at, s.status AS space_status
     FROM couple_members m
     JOIN couple_spaces s ON s.id = m.couple_id
     WHERE m.user_id = ?1 AND m.status = 'active' AND s.status = 'active'`
  ).bind(userId).first();
}
async function hadPast(env, userId) {
  const row = await env.DB.prepare(
    "SELECT id FROM couple_members WHERE user_id = ?1 AND status = 'left' LIMIT 1"
  ).bind(userId).first();
  return !!row;
}
function publicInvite(row) {
  if (!row) return null;
  return { code: row.code, expiresAt: row.expires_at, createdAt: row.created_at };
}
async function partnerOf(env, coupleId, userId) {
  const row = await env.DB.prepare(
    `SELECT u.nick_name, u.emoji, u.avatar_url, m.nick_name AS space_nick, m.avatar_url AS space_avatar
     FROM couple_members m
     JOIN users u ON u.id = m.user_id
     WHERE m.couple_id = ?1 AND m.user_id != ?2 AND m.status = 'active'`
  ).bind(coupleId, userId).first();
  if (!row) return null;
  return person(row, row.space_nick, row.space_avatar);
}
async function spaceView(env, user, membership) {
  const partner = await partnerOf(env, membership.couple_id, user.id);
  return {
    id: membership.couple_id,
    name: membership.name || "",
    welcome: membership.welcome || "",
    theme: membership.theme || "moon",
    metOn: membership.met_on || "",
    anniversary: membership.anniversary || "",
    homeNote: membership.home_note || "",
    catName: membership.cat_name || "",
    createdAt: membership.created_at,
    togetherMs: Math.max(0, Date.now() - Number(membership.created_at || Date.now())),
    me: person(user, membership.nick_name, membership.avatar_url),
    partner
  };
}
async function loadState(env, user) {
  const membership = await activeMember(env, user.id);
  let invite = null;
  if (!membership) {
    invite = await env.DB.prepare(
      "SELECT id, code, expires_at, created_at, status FROM couple_invites WHERE issuer_id = ?1 AND status = 'active' ORDER BY created_at DESC LIMIT 1"
    ).bind(user.id).first();
    if (invite && invite.expires_at <= Date.now()) {
      await env.DB.prepare("UPDATE couple_invites SET status = 'expired' WHERE id = ?1 AND status = 'active'").bind(invite.id).run();
      invite = null;
    }
  }
  const past = await hadPast(env, user.id);
  let state = "solo";
  if (membership) state = "bound";
  else if (invite) state = "inviting";
  else if (past) state = "unbound";
  return {
    ok: true,
    state,
    hadPast: past,
    user: person(user),
    invite: publicInvite(invite),
    space: membership ? await spaceView(env, user, membership) : null
  };
}
async function event(env, coupleId, actorId, kind, detail, now) {
  await env.DB.prepare(
    "INSERT INTO couple_events (id, couple_id, actor_id, kind, detail, created_at) VALUES (?1,?2,?3,?4,?5,?6)"
  ).bind(newId("cev"), coupleId || "", actorId, kind, detail, now).run();
}
function themeValue(input) {
  const raw = cleanText(input, 16);
  if (!raw) return "";
  if (THEMES.has(raw)) return raw;
  if (/^#[0-9a-fA-F]{6}$/.test(raw)) return raw.toLowerCase();
  return null;
}
function portrait(input) {
  const raw = cleanText(input, 300);
  if (!raw) return "";
  if (/^https:\/\/[^\s]+$/i.test(raw)) return raw;
  if (/^[\p{Extended_Pictographic}\u200d]{1,8}$/u.test(raw)) return raw;
  return null;
}

async function createInvite(env, user, rotate) {
  const member = await activeMember(env, user.id);
  if (member) return fail("你已经有一段有效的双人关系", 409, "ALREADY_BOUND");
  const current = await env.DB.prepare(
    "SELECT id, code, expires_at, created_at FROM couple_invites WHERE issuer_id = ?1 AND status = 'active' LIMIT 1"
  ).bind(user.id).first();
  if (current && current.expires_at > Date.now() && !rotate) {
    return json({ ok: true, invite: publicInvite(current), rotated: false });
  }
  const now = Date.now();
  let lastError = null;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const code = inviteCode();
    try {
      await env.DB.batch([
        env.DB.prepare(
          "UPDATE couple_invites SET status = 'revoked', revoked_at = ?1 WHERE issuer_id = ?2 AND status = 'active'"
        ).bind(now, user.id),
        env.DB.prepare(
          "INSERT INTO couple_invites (id, code, issuer_id, status, expires_at, used_by, used_at, created_at, revoked_at) VALUES (?1,?2,?3,'active',?4,'',0,?5,0)"
        ).bind(newId("inv"), code, user.id, now + INVITE_TTL_MS, now),
        env.DB.prepare(
          "INSERT INTO couple_events (id, couple_id, actor_id, kind, detail, created_at) VALUES (?1,'',?2,?3,?4,?5)"
        ).bind(newId("cev"), user.id, rotate || current ? "invite_rotated" : "invite_created", rotate || current ? "重新生成了邀请码" : "生成了邀请码", now)
      ]);
      return json({
        ok: true,
        rotated: !!(rotate || current),
        invite: { code, expiresAt: now + INVITE_TTL_MS, createdAt: now }
      });
    } catch (error) {
      lastError = error;
      if (!/UNIQUE/i.test(String(error && error.message || ""))) break;
    }
  }
  return fail(lastError ? "邀请码暂时无法生成，请稍后重试" : "邀请码暂时无法生成，请稍后重试", 500, "SERVER");
}

async function findInvite(env, code) {
  return env.DB.prepare("SELECT * FROM couple_invites WHERE code = ?1").bind(code).first();
}
function inviteFailure(invite, now, userId) {
  if (!invite) return fail("邀请码无效", 400, "INVITE_INVALID");
  if (invite.status === "revoked") return fail("邀请码已撤销", 400, "INVITE_REVOKED");
  if (invite.status === "used") return fail("邀请码已使用", 400, "INVITE_USED");
  if (invite.status === "expired" || invite.expires_at <= now) return fail("邀请码已过期", 400, "INVITE_EXPIRED");
  if (invite.status !== "active") return fail("邀请码无效", 400, "INVITE_INVALID");
  if (userId && invite.issuer_id === userId) return fail("不能使用自己的邀请码", 400, "INVITE_SELF");
  return null;
}

export async function handleCouple(request, env, path) {
  if (path === "/api/couple/dev/expire" && !localAuthEnabled(request, env)) return fail("接口不存在", 404, "NOT_FOUND");
  const auth = await currentAuth(request, env);
  if (!auth) return fail("请先登录", 401, "AUTH");
  const { user } = auth;
  const method = request.method;
  try {
    if (method === "GET" && path === "/api/couple/me") return json(await loadState(env, user));
    if (method === "GET" && path === "/api/couple/archive") return archive(env, user);
    if (method === "GET" && path === "/api/couple/events") return events(env, user);
    if (method !== "POST") return fail("不支持的请求", 405, "METHOD");
    const ip = clientIp(request);
    if (path === "/api/couple/invites") return postInvite(request, env, user, ip);
    if (path === "/api/couple/invites/revoke") return revokeInvite(env, user, ip);
    if (path === "/api/couple/preview") return preview(request, env, user, ip);
    if (path === "/api/couple/accept") return accept(request, env, user, ip);
    if (path === "/api/couple/settings") return saveSettings(request, env, user);
    if (path === "/api/couple/dissolve") return dissolve(request, env, user, ip);
    if (path === "/api/couple/dev/expire") return devExpire(env, user);
    return fail("接口不存在", 404, "NOT_FOUND");
  } catch (error) {
    console.error("couple", String(error && error.message || error).replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[email]").replace(/\b[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}\b/g, "[code]"));
    return fail("服务暂时不可用，请稍后重试", 500, "SERVER");
  }
}

async function postInvite(request, env, user, ip) {
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") return fail("请求体不是合法 JSON", 400, "BAD_JSON");
  if (await blocked(env, [
    { scope: "couple-invite:user:" + user.id, limit: 12, windowMs: 60 * 60 * 1000 },
    { scope: "couple-invite:ip:" + ip, limit: 30, windowMs: 60 * 60 * 1000 }
  ])) return fail("邀请码生成过于频繁，请稍后再试", 429, "RATE_LIMIT");
  return createInvite(env, user, !!body.rotate);
}
async function revokeInvite(env, user, ip) {
  if (await blocked(env, [
    { scope: "couple-revoke:user:" + user.id, limit: 12, windowMs: 60 * 60 * 1000 },
    { scope: "couple-revoke:ip:" + ip, limit: 30, windowMs: 60 * 60 * 1000 }
  ])) return fail("操作过于频繁，请稍后再试", 429, "RATE_LIMIT");
  const now = Date.now();
  const result = await env.DB.prepare(
    "UPDATE couple_invites SET status = 'revoked', revoked_at = ?1 WHERE issuer_id = ?2 AND status = 'active'"
  ).bind(now, user.id).run();
  if (!changes(result)) return fail("当前没有可撤销的邀请码", 404, "NO_INVITE");
  await event(env, "", user.id, "invite_revoked", "撤销了邀请码", now);
  return json({ ok: true, revoked: true });
}
async function preview(request, env, user, ip) {
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") return fail("请求体不是合法 JSON", 400, "BAD_JSON");
  if (await blocked(env, [
    { scope: "couple-preview:user:" + user.id, limit: 12, windowMs: 10 * 60 * 1000 },
    { scope: "couple-preview:ip:" + ip, limit: 80, windowMs: 10 * 60 * 1000 }
  ])) return fail("尝试过于频繁，请稍后再试", 429, "RATE_LIMIT");
  const code = normalizeCode(body.code);
  if (!CODE_RE.test(code)) return fail("邀请码无效", 400, "INVITE_INVALID");
  const now = Date.now();
  const invite = await findInvite(env, code);
  if (invite && invite.status === "active" && invite.expires_at <= now) {
    await env.DB.prepare("UPDATE couple_invites SET status = 'expired' WHERE id = ?1 AND status = 'active'").bind(invite.id).run();
    invite.status = "expired";
  }
  const problem = inviteFailure(invite, now, user.id);
  if (problem) return problem;
  const mine = await activeMember(env, user.id);
  if (mine) return fail("你已经有一段有效的双人关系", 409, "ALREADY_BOUND");
  const issuer = await env.DB.prepare(
    "SELECT nick_name, emoji, avatar_url, status FROM users WHERE id = ?1"
  ).bind(invite.issuer_id).first();
  if (!issuer || issuer.status !== "active") return fail("邀请码无效", 400, "INVITE_INVALID");
  const partnerBound = await activeMember(env, invite.issuer_id);
  if (partnerBound) return fail("对方已经有一段有效的双人关系", 409, "PARTNER_BOUND");
  return json({ ok: true, expiresAt: invite.expires_at, partner: person(issuer) });
}
async function accept(request, env, user, ip) {
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") return fail("请求体不是合法 JSON", 400, "BAD_JSON");
  if (await blocked(env, [
    { scope: "couple-accept:user:" + user.id, limit: 8, windowMs: 10 * 60 * 1000 },
    { scope: "couple-accept:ip:" + ip, limit: 40, windowMs: 10 * 60 * 1000 }
  ])) return fail("尝试过于频繁，请稍后再试", 429, "RATE_LIMIT");
  const code = normalizeCode(body.code);
  if (!CODE_RE.test(code)) return fail("邀请码无效", 400, "INVITE_INVALID");
  const now = Date.now();
  const invite = await findInvite(env, code);
  const problem = inviteFailure(invite, now, user.id);
  if (problem) return problem;
  if (await activeMember(env, user.id)) return fail("你已经有一段有效的双人关系", 409, "ALREADY_BOUND");
  if (await activeMember(env, invite.issuer_id)) return fail("对方已经有一段有效的双人关系", 409, "PARTNER_BOUND");
  const coupleId = newId("cpl");
  try {
    const results = await env.DB.batch([
      env.DB.prepare(
        `UPDATE couple_invites SET status = 'used', used_by = ?1, used_at = ?2
         WHERE id = ?3 AND status = 'active' AND expires_at > ?2 AND issuer_id = ?4 AND issuer_id != ?1`
      ).bind(user.id, now, invite.id, invite.issuer_id),
      env.DB.prepare(
        `INSERT INTO couple_spaces (id, status, name, welcome, theme, met_on, anniversary, home_note, cat_name, created_at, updated_at, dissolved_at)
         SELECT ?1, 'active', '', '', 'moon', '', '', '', '', ?2, ?2, 0
         WHERE EXISTS (SELECT 1 FROM couple_invites WHERE id = ?3 AND status = 'used' AND used_by = ?4 AND used_at = ?2)`
      ).bind(coupleId, now, invite.id, user.id),
      env.DB.prepare(
        `INSERT INTO couple_members (id, couple_id, user_id, nick_name, avatar_url, status, joined_at, left_at)
         SELECT ?1, ?2, ?3, '', '', 'active', ?4, 0 WHERE EXISTS (SELECT 1 FROM couple_spaces WHERE id = ?2)`
      ).bind(newId("cmb"), coupleId, user.id, now),
      env.DB.prepare(
        `INSERT INTO couple_members (id, couple_id, user_id, nick_name, avatar_url, status, joined_at, left_at)
         SELECT ?1, ?2, ?3, '', '', 'active', ?4, 0 WHERE EXISTS (SELECT 1 FROM couple_spaces WHERE id = ?2)`
      ).bind(newId("cmb"), coupleId, invite.issuer_id, now),
      env.DB.prepare(
        `UPDATE couple_invites SET status = 'revoked', revoked_at = ?1
         WHERE issuer_id = ?2 AND status = 'active' AND EXISTS (SELECT 1 FROM couple_spaces WHERE id = ?3)`
      ).bind(now, user.id, coupleId),
      env.DB.prepare(
        `INSERT INTO couple_settings (couple_id, payload, updated_at, updated_by)
         SELECT ?1, '{}', ?2, ?3 WHERE EXISTS (SELECT 1 FROM couple_spaces WHERE id = ?1)`
      ).bind(coupleId, now, user.id),
      env.DB.prepare(
        `INSERT INTO couple_events (id, couple_id, actor_id, kind, detail, created_at)
         SELECT ?1, ?2, ?3, 'bind', '建立双人空间', ?4 WHERE EXISTS (SELECT 1 FROM couple_spaces WHERE id = ?2)`
      ).bind(newId("cev"), coupleId, user.id, now)
    ]);
    if (changes(results[0]) !== 1 || changes(results[1]) !== 1) {
      return fail("邀请码刚刚被使用", 409, "INVITE_RACE");
    }
  } catch (error) {
    if (/UNIQUE/i.test(String(error && error.message || ""))) return fail("你已经有一段有效的双人关系", 409, "ALREADY_BOUND");
    return fail("绑定暂时失败，请稍后重试", 500, "SERVER");
  }
  const membership = await activeMember(env, user.id);
  // 第 18.1 阶段：新绑定的情侣默认进入新世界 yard-2。home_map 列不存在的
  // 旧库（18.1 SQL 未执行）会抛错，吞掉即可——那种库里也没有 yard-2 地图，
  // 世界接口会按 yard-1 回退，行为与升级前一致。
  try {
    await env.DB.prepare("UPDATE couple_spaces SET home_map = 'yard-2' WHERE id = ?1").bind(coupleId).run();
  } catch { /* 旧库没有 home_map 列，保持缺省。 */ }
  if (!membership || membership.couple_id !== coupleId) return fail("绑定暂时失败，请稍后重试", 500, "SERVER");
  return json({ ok: true, state: "bound", ceremony: true, space: await spaceView(env, user, membership) });
}
async function saveSettings(request, env, user) {
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body)) return fail("请求体不是合法 JSON", 400, "BAD_JSON");
  const membership = await activeMember(env, user.id);
  if (!membership) return fail("还没有双人空间", 403, "NOT_MEMBER");
  if (body.skip === true) return json({ ok: true, skipped: true, space: await spaceView(env, user, membership) });
  const name = body.name == null ? null : cleanText(body.name, 24);
  const welcome = body.welcome == null ? null : cleanText(body.welcome, 200);
  const homeNote = body.homeNote == null ? null : cleanText(body.homeNote, 200);
  const catName = body.catName == null ? null : cleanText(body.catName, 16);
  const myNick = body.myNick == null ? null : cleanText(body.myNick, 24);
  const metOn = body.metOn == null ? null : cleanText(body.metOn, 10);
  const anniversary = body.anniversary == null ? null : cleanText(body.anniversary, 10);
  if ((metOn && !validDate(metOn)) || (anniversary && !validDate(anniversary))) return fail("日期格式不正确", 400, "BAD_DATE");
  if (metOn && metOn > todayStamp()) return fail("相识日期不能晚于今天", 400, "BAD_DATE");
  const theme = body.theme == null ? null : themeValue(body.theme);
  if (body.theme != null && !theme && body.theme !== "") return fail("主题颜色不正确", 400, "BAD_THEME");
  const avatar = body.avatar == null ? null : portrait(body.avatar);
  if (body.avatar != null && avatar == null) return fail("头像只接受表情或 https 图片地址", 400, "BAD_AVATAR");
  const now = Date.now();
  await env.DB.batch([
    env.DB.prepare(
      `UPDATE couple_spaces SET
         name = COALESCE(?1, name), welcome = COALESCE(?2, welcome), theme = COALESCE(?3, theme),
         met_on = COALESCE(?4, met_on), anniversary = COALESCE(?5, anniversary),
         home_note = COALESCE(?6, home_note), cat_name = COALESCE(?7, cat_name), updated_at = ?8
       WHERE id = ?9 AND status = 'active'`
    ).bind(name, welcome, theme, metOn, anniversary, homeNote, catName, now, membership.couple_id),
    env.DB.prepare(
      "UPDATE couple_members SET nick_name = COALESCE(?1, nick_name), avatar_url = COALESCE(?2, avatar_url) WHERE couple_id = ?3 AND user_id = ?4 AND status = 'active'"
    ).bind(myNick, avatar, membership.couple_id, user.id),
    env.DB.prepare(
      "INSERT INTO couple_events (id, couple_id, actor_id, kind, detail, created_at) VALUES (?1,?2,?3,'settings','更新了空间设置',?4)"
    ).bind(newId("cev"), membership.couple_id, user.id, now)
  ]);
  if (catName) {
    try {
      await env.DB.prepare("UPDATE couple_pets SET name = ?1, updated_at = ?2 WHERE couple_id = ?3").bind(catName, now, membership.couple_id).run();
    } catch { /* 宠物表尚未建立时，名字仍保存在空间设置。 */ }
  }
  const next = await activeMember(env, user.id);
  return json({ ok: true, space: await spaceView(env, user, next) });
}
async function dissolve(request, env, user, ip) {
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") return fail("请求体不是合法 JSON", 400, "BAD_JSON");
  if (await blocked(env, [
    { scope: "couple-dissolve:user:" + user.id, limit: 6, windowMs: 60 * 60 * 1000 },
    { scope: "couple-dissolve:ip:" + ip, limit: 12, windowMs: 60 * 60 * 1000 }
  ])) return fail("操作过于频繁，请稍后再试", 429, "RATE_LIMIT");
  const password = String(body.password || "");
  if (password.length < 8 || password.length > 128) return fail("请重新输入当前密码", 400, "BAD_PASSWORD");
  const hash = await pbkdf2Hash(password, user.password_salt, user.pbkdf2_iterations);
  if (!safeEqual(user.password_hash, hash)) return fail("密码不正确", 403, "BAD_PASSWORD");
  const membership = await activeMember(env, user.id);
  if (!membership) return fail("还没有双人空间", 403, "NOT_MEMBER");
  const now = Date.now();
  const archive = await spaceView(env, user, membership);
  const results = await env.DB.batch([
    env.DB.prepare(
      "UPDATE couple_spaces SET status = 'dissolved', dissolved_at = ?1, updated_at = ?1 WHERE id = ?2 AND status = 'active'"
    ).bind(now, membership.couple_id),
    env.DB.prepare(
      "UPDATE couple_members SET status = 'left', left_at = ?1 WHERE couple_id = ?2 AND status = 'active'"
    ).bind(now, membership.couple_id),
    env.DB.prepare(
      "INSERT INTO couple_events (id, couple_id, actor_id, kind, detail, created_at) VALUES (?1,?2,?3,'dissolve','解除双人关系',?4)"
    ).bind(newId("cev"), membership.couple_id, user.id, now)
  ]);
  if (changes(results[0]) !== 1) return fail("关系已经解除", 409, "ALREADY_DISSOLVED");
  return json({
    ok: true,
    state: "unbound",
    archive,
    notice: "双方都已退出这个空间。历史记录仍保留给曾经的成员查看，重新绑定不会继承这段内容。"
  });
}
async function archive(env, user) {
  const rows = await env.DB.prepare(
    `SELECT s.id AS couple_id, s.name, s.welcome, s.theme, s.met_on, s.anniversary, s.home_note, s.cat_name,
            s.dissolved_at, m.joined_at, m.left_at,
            (SELECT COALESCE(NULLIF(om.nick_name, ''), u.nick_name)
             FROM couple_members om JOIN users u ON u.id = om.user_id
             WHERE om.couple_id = s.id AND om.user_id != m.user_id
             ORDER BY om.joined_at LIMIT 1) AS partner_nick
     FROM couple_members m
     JOIN couple_spaces s ON s.id = m.couple_id
     WHERE m.user_id = ?1 AND m.status = 'left'
     ORDER BY m.left_at DESC
     LIMIT 20`
  ).bind(user.id).all();
  const past = (Array.isArray(rows) ? rows : (rows && rows.results) || []).map((row) => ({
    coupleId: row.couple_id,
    name: row.name || "",
    welcome: row.welcome || "",
    theme: row.theme || "moon",
    metOn: row.met_on || "",
    anniversary: row.anniversary || "",
    homeNote: row.home_note || "",
    catName: row.cat_name || "",
    partnerNick: row.partner_nick || "",
    joinedAt: row.joined_at,
    leftAt: row.left_at,
    dissolvedAt: row.dissolved_at
  }));
  return json({ ok: true, past });
}
async function events(env, user) {
  const rows = await env.DB.prepare(
    `SELECT kind, detail, created_at FROM couple_events
     WHERE actor_id = ?1 OR couple_id IN (SELECT couple_id FROM couple_members WHERE user_id = ?1)
     ORDER BY created_at DESC LIMIT 20`
  ).bind(user.id).all();
  return json({
    ok: true,
    events: (Array.isArray(rows) ? rows : (rows && rows.results) || []).map((row) => ({ kind: row.kind, detail: row.detail, createdAt: row.created_at }))
  });
}
async function devExpire(env, user) {
  const now = Date.now() - 1000;
  const result = await env.DB.prepare(
    "UPDATE couple_invites SET expires_at = ?1 WHERE issuer_id = ?2 AND status = 'active'"
  ).bind(now, user.id).run();
  if (!changes(result)) return fail("当前没有可过期的邀请码", 404, "NO_INVITE");
  return json({ ok: true, expired: true });
}
