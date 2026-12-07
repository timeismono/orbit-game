import { cleanText, clientIp, currentAuth, fail, json, newId } from "./session.js";


const PAGE_SIZE = 8;
let logsReady = false;

function like(value) {
  return "%" + value.replace(/[\\%_]/g, (ch) => "\\" + ch) + "%";
}
function pageOf(url) {
  const page = Math.max(1, Math.min(200, Math.floor(Number(url.searchParams.get("page")) || 1)));
  return { page, offset: (page - 1) * PAGE_SIZE };
}
function queryText(url) {
  return cleanText(url.searchParams.get("q"), 40);
}
async function ensureLogs(env) {
  if (logsReady) return;
  await env.DB.prepare(
    `CREATE TABLE IF NOT EXISTS orbit_admin_logs (
      id TEXT PRIMARY KEY,
      actor_id TEXT NOT NULL,
      action TEXT NOT NULL,
      target TEXT NOT NULL,
      reason TEXT NOT NULL,
      created_at INTEGER NOT NULL
    )`
  ).run();
  await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_orbit_admin_logs_time ON orbit_admin_logs(created_at)").run();
  logsReady = true;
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
async function actor(request, env) {
  const auth = await currentAuth(request, env);
  if (!auth) return { error: fail("请先登录", 401, "AUTH") };
  const row = await env.DB.prepare(
    "SELECT id, email, nick_name, emoji, role, status, is_super FROM users WHERE id = ?1"
  ).bind(auth.user.id).first();
  if (!row || row.status !== "active") return { error: fail("请先登录", 401, "AUTH") };
  if (row.role !== "admin") return { error: fail("需要管理员权限", 403, "FORBIDDEN") };
  return { user: row };
}
async function readJson(request) {
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body)) return { error: fail("请求体不是合法 JSON", 400, "BAD_JSON") };
  return { body };
}
function reasonOf(body) {
  const reason = cleanText(body.reason, 160);
  if (reason.length < 2) return "";
  return reason;
}
async function writeLog(env, user, action, target, reason) {
  await ensureLogs(env);
  await env.DB.prepare(
    "INSERT INTO orbit_admin_logs (id, actor_id, action, target, reason, created_at) VALUES (?1,?2,?3,?4,?5,?6)"
  ).bind(newId("alog"), user.id, action, target, reason, Date.now()).run();
}
function shanghaiDay(ms) {
  return new Date(Number(ms) + 8 * 60 * 60 * 1000).toISOString().slice(0, 10);
}
async function trend(env, range) {
  const days = range === 30 ? 30 : 7;
  const start = Date.now() - (days + 1) * 24 * 60 * 60 * 1000;
  const [users, couples] = await Promise.all([
    env.DB.prepare(
      "SELECT created_at FROM users WHERE created_at >= ?1"
    ).bind(start).all(),
    env.DB.prepare(
      "SELECT created_at FROM couple_spaces WHERE created_at >= ?1"
    ).bind(start).all()
  ]);
  const keys = [];
  for (let i = days - 1; i >= 0; i -= 1) keys.push(shanghaiDay(Date.now() - i * 24 * 60 * 60 * 1000));
  const count = (rows) => {
    const map = new Map(keys.map((key) => [key, 0]));
    for (const row of rows.results || []) {
      const key = shanghaiDay(row.created_at);
      if (map.has(key)) map.set(key, map.get(key) + 1);
    }
    return map;
  };
  const userMap = count(users);
  const coupleMap = count(couples);
  return keys.map((day) => ({ day: day.slice(5), users: userMap.get(day), couples: coupleMap.get(day) }));
}
async function counts(env) {
  const now = Date.now();
  const row = await env.DB.prepare(
    `SELECT
      (SELECT COUNT(*) FROM users) AS users,
      (SELECT COUNT(*) FROM users WHERE status != 'active') AS disabled,
      (SELECT COUNT(*) FROM couple_spaces WHERE status = 'active') AS couples,
      (SELECT COUNT(*) FROM couple_invites WHERE status = 'active' AND expires_at > ?1) AS invites`
  ).bind(now).first();
  let posts = null;
  try {
    const postRow = await env.DB.prepare(
      `SELECT
        (SELECT COUNT(*) FROM community_posts WHERE status != 'deleted') AS total,
        (SELECT COUNT(*) FROM community_posts WHERE status = 'hidden') AS hidden`
    ).first();
    posts = { total: Number(postRow.total) || 0, hidden: Number(postRow.hidden) || 0 };
  } catch {
    posts = null;
  }
  return {
    users: Number(row.users) || 0,
    disabled: Number(row.disabled) || 0,
    couples: Number(row.couples) || 0,
    invites: Number(row.invites) || 0,
    posts
  };
}
async function recentLogs(env) {
  try {
    await ensureLogs(env);
    const rows = await env.DB.prepare(
      `SELECT l.id, l.action, l.target, l.created_at, COALESCE(u.nick_name, '管理员') AS actor
       FROM orbit_admin_logs l LEFT JOIN users u ON u.id = l.actor_id
       ORDER BY l.created_at DESC LIMIT 4`
    ).all();
    return (rows.results || []).map((row) => ({
      id: row.id, action: row.action, target: row.target, createdAt: row.created_at, actor: row.actor
    }));
  } catch {
    return [];
  }
}
function listResult(paging, total, items) {
  return { ok: true, items, total, page: paging.page, pageSize: PAGE_SIZE };
}
async function users(env, url) {
  const paging = pageOf(url);
  const q = queryText(url);
  const status = cleanText(url.searchParams.get("status"), 16);
  const where = [];
  const binds = [];
  if (q) {
    binds.push(like(q), like(q), like(q));
    where.push("(nick_name LIKE ? ESCAPE '\\' OR email LIKE ? ESCAPE '\\' OR id LIKE ? ESCAPE '\\')");
  }
  if (status === "active" || status === "disabled") {
    binds.push(status);
    where.push("status = ?");
  }
  const clause = where.length ? " WHERE " + where.join(" AND ") : "";
  const totalRow = await env.DB.prepare("SELECT COUNT(*) AS n FROM users" + clause).bind(...binds).first();
  const rows = await env.DB.prepare(
    `SELECT id, email, nick_name, emoji, role, status, created_at, last_login_at, is_super,
            EXISTS(SELECT 1 FROM couple_members m WHERE m.user_id = users.id AND m.status = 'active') AS paired
     FROM users` + clause + " ORDER BY created_at DESC LIMIT ? OFFSET ?"
  ).bind(...binds, PAGE_SIZE, paging.offset).all();
  return json(listResult(paging, Number(totalRow.n) || 0, (rows.results || []).map((row) => ({
    id: row.id,
    email: row.email,
    nickName: row.nick_name || "未命名",
    emoji: row.emoji || "🌙",
    role: row.role || "user",
    status: row.status || "active",
    paired: !!row.paired,
    super: !!row.is_super,
    createdAt: row.created_at || 0,
    lastLoginAt: row.last_login_at || 0
  }))));
}
async function couples(env, url) {
  const paging = pageOf(url);
  const q = queryText(url);
  const where = [];
  const binds = [];
  if (q) {
    binds.push(like(q), like(q), like(q));
    where.push(`(s.id LIKE ? ESCAPE '\\' OR s.name LIKE ? ESCAPE '\\' OR EXISTS (
      SELECT 1 FROM couple_members m JOIN users u ON u.id = m.user_id
      WHERE m.couple_id = s.id AND u.nick_name LIKE ? ESCAPE '\\'
    ))`);
  }
  const clause = where.length ? " WHERE " + where.join(" AND ") : "";
  const totalRow = await env.DB.prepare("SELECT COUNT(*) AS n FROM couple_spaces s" + clause).bind(...binds).first();
  // 管理列表只看名称、状态和昵称，不读取信件、相册或记录正文。
  const spaces = await env.DB.prepare(
    "SELECT s.id, s.name, s.status, s.created_at FROM couple_spaces s" + clause +
    " ORDER BY s.created_at DESC LIMIT ? OFFSET ?"
  ).bind(...binds, PAGE_SIZE, paging.offset).all();
  const ids = (spaces.results || []).map((row) => row.id);
  let members = [];
  if (ids.length) {
    const marks = ids.map(() => "?").join(",");
    const memberRows = await env.DB.prepare(
      `SELECT m.couple_id, u.nick_name, m.joined_at
       FROM couple_members m JOIN users u ON u.id = m.user_id
       WHERE m.couple_id IN (${marks})
       ORDER BY m.joined_at`
    ).bind(...ids).all();
    members = memberRows.results || [];
  }
  return json(listResult(paging, Number(totalRow.n) || 0, (spaces.results || []).map((row) => ({
    id: row.id,
    name: row.name || "未命名空间",
    status: row.status || "active",
    createdAt: row.created_at || 0,
    members: members.filter((member) => member.couple_id === row.id).map((member) => member.nick_name || "未命名")
  }))));
}
function inviteStatus(row, now) {
  if (row.status === "active" && Number(row.expires_at) <= now) return "expired";
  return row.status || "expired";
}
async function invites(env, url) {
  const paging = pageOf(url);
  const q = queryText(url);
  const status = cleanText(url.searchParams.get("status"), 16);
  const now = Date.now();
  const where = [];
  const binds = [];
  if (q) {
    binds.push(like(q), like(q));
    where.push("(u.nick_name LIKE ? ESCAPE '\\' OR i.id LIKE ? ESCAPE '\\')");
  }
  if (status === "used" || status === "revoked") {
    binds.push(status);
    where.push("i.status = ?");
  } else if (status === "expired") {
    binds.push(now);
    where.push("(i.status = 'expired' OR (i.status = 'active' AND i.expires_at <= ?))");
  } else if (status === "active") {
    binds.push(now);
    where.push("i.status = 'active' AND i.expires_at > ?");
  }
  const clause = where.length ? " WHERE " + where.join(" AND ") : "";
  const from = " FROM couple_invites i LEFT JOIN users u ON u.id = i.issuer_id";
  const totalRow = await env.DB.prepare("SELECT COUNT(*) AS n" + from + clause).bind(...binds).first();
  const rows = await env.DB.prepare(
    "SELECT i.id, i.status, i.expires_at, i.created_at, substr(i.code, 5, 2) AS tail, u.nick_name AS issuer" +
    from + clause + " ORDER BY i.created_at DESC LIMIT ? OFFSET ?"
  ).bind(...binds, PAGE_SIZE, paging.offset).all();
  return json(listResult(paging, Number(totalRow.n) || 0, (rows.results || []).map((row) => ({
    id: row.id,
    issuer: row.issuer || "未知",
    tail: row.tail || "",
    status: inviteStatus(row, now),
    expiresAt: row.expires_at || 0,
    createdAt: row.created_at || 0
  }))));
}
async function posts(env, url) {
  const paging = pageOf(url);
  const q = queryText(url);
  const status = cleanText(url.searchParams.get("status"), 16);
  const where = ["status != 'deleted'"];
  const binds = [];
  if (status === "visible" || status === "hidden") {
    binds.push(status);
    where.push("status = ?");
  }
  if (q) {
    binds.push(like(q), like(q), like(q));
    where.push("(title LIKE ? ESCAPE '\\' OR author_name LIKE ? ESCAPE '\\' OR id LIKE ? ESCAPE '\\')");
  }
  const clause = " WHERE " + where.join(" AND ");
  try {
    const totalRow = await env.DB.prepare("SELECT COUNT(*) AS n FROM community_posts" + clause).bind(...binds).first();
    const rows = await env.DB.prepare(
      "SELECT id, title, author_name, status, created_at FROM community_posts" + clause +
      " ORDER BY created_at DESC LIMIT ? OFFSET ?"
    ).bind(...binds, PAGE_SIZE, paging.offset).all();
    return json(listResult(paging, Number(totalRow.n) || 0, (rows.results || []).map((row) => ({
      id: row.id,
      title: row.title || "未命名",
      author: row.author_name || "未命名",
      status: row.status || "visible",
      createdAt: row.created_at || 0
    }))));
  } catch {
    return json({ ok: true, unavailable: true, items: [], total: 0, page: 1, pageSize: PAGE_SIZE });
  }
}
async function logs(env, url) {
  await ensureLogs(env);
  const paging = pageOf(url);
  const q = queryText(url);
  const where = [];
  const binds = [];
  if (q) {
    binds.push(like(q), like(q), like(q), like(q));
    where.push("(l.action LIKE ? ESCAPE '\\' OR l.target LIKE ? ESCAPE '\\' OR l.reason LIKE ? ESCAPE '\\' OR u.nick_name LIKE ? ESCAPE '\\')");
  }
  const clause = where.length ? " WHERE " + where.join(" AND ") : "";
  const from = " FROM orbit_admin_logs l LEFT JOIN users u ON u.id = l.actor_id";
  const totalRow = await env.DB.prepare("SELECT COUNT(*) AS n" + from + clause).bind(...binds).first();
  const rows = await env.DB.prepare(
    "SELECT l.id, l.action, l.target, l.reason, l.created_at, COALESCE(u.nick_name, '管理员') AS actor" +
    from + clause + " ORDER BY l.created_at DESC LIMIT ? OFFSET ?"
  ).bind(...binds, PAGE_SIZE, paging.offset).all();
  return json(listResult(paging, Number(totalRow.n) || 0, (rows.results || []).map((row) => ({
    id: row.id, action: row.action, target: row.target, reason: row.reason, createdAt: row.created_at, actor: row.actor
  }))));
}
async function setUserStatus(request, env, user) {
  const input = await readJson(request);
  if (input.error) return input.error;
  const id = cleanText(input.body.id, 80);
  const status = input.body.status === "disabled" ? "disabled" : input.body.status === "active" ? "active" : "";
  const reason = reasonOf(input.body);
  if (!id || !status) return fail("请指定账号和状态", 400, "BAD_STATUS");
  if (!reason) return fail("请填写操作原因", 400, "BAD_REASON");
  const row = await env.DB.prepare(
    "SELECT id, role, status, is_super FROM users WHERE id = ?1"
  ).bind(id).first();
  if (!row) return fail("账号不存在", 404, "NOT_FOUND");
  if (row.is_super) return fail("超级管理员账号不能在这里停用", 403, "SUPER");
  if (status === "disabled" && row.id === user.id) return fail("不能停用当前登录的管理员", 400, "SELF_DISABLE");
  if (row.status === status) return json({ ok: true, changed: false });
  if (status === "disabled" && row.role === "admin") {
    const left = await env.DB.prepare(
      "SELECT COUNT(*) AS n FROM users WHERE role = 'admin' AND status = 'active' AND id != ?1"
    ).bind(row.id).first();
    if (Number(left.n) < 1) return fail("至少要保留一名管理员", 409, "LAST_ADMIN");
  }
  const now = Date.now();
  await env.DB.prepare("UPDATE users SET status = ?1, updated_at = ?2 WHERE id = ?3").bind(status, now, row.id).run();
  if (status === "disabled") {
    await env.DB.prepare("UPDATE sessions SET revoked_at = ?1 WHERE user_id = ?2 AND revoked_at = 0").bind(now, row.id).run();
  }
  await writeLog(env, user, status === "disabled" ? "停用账号" : "恢复账号", row.id, reason);
  return json({ ok: true, changed: true });
}
async function revokeInvite(request, env, user) {
  const input = await readJson(request);
  if (input.error) return input.error;
  const id = cleanText(input.body.id, 80);
  const reason = reasonOf(input.body);
  if (!id) return fail("请指定邀请记录", 400, "BAD_ID");
  if (!reason) return fail("请填写操作原因", 400, "BAD_REASON");
  const now = Date.now();
  const result = await env.DB.prepare(
    "UPDATE couple_invites SET status = 'revoked', revoked_at = ?1 WHERE id = ?2 AND status = 'active' AND expires_at > ?1"
  ).bind(now, id).run();
  if (!Number(result.meta && result.meta.changes)) return fail("这张邀请已经不能撤销", 409, "INVITE_CLOSED");
  await writeLog(env, user, "撤销邀请", id, reason);
  return json({ ok: true });
}
async function setPostStatus(request, env, user) {
  const input = await readJson(request);
  if (input.error) return input.error;
  const id = cleanText(input.body.id, 80);
  const status = input.body.status === "hidden" ? "hidden" : input.body.status === "visible" ? "visible" : "";
  const reason = reasonOf(input.body);
  if (!id || !status) return fail("请指定公开内容", 400, "BAD_STATUS");
  if (!reason) return fail("请填写操作原因", 400, "BAD_REASON");
  try {
    const result = await env.DB.prepare(
      "UPDATE community_posts SET status = ?1, updated_at = ?2 WHERE id = ?3 AND status != 'deleted'"
    ).bind(status, Date.now(), id).run();
    if (!Number(result.meta && result.meta.changes)) return fail("这条公开内容不存在", 404, "NOT_FOUND");
  } catch {
    return fail("公开内容还没有接入", 404, "UNAVAILABLE");
  }
  await writeLog(env, user, status === "hidden" ? "下架公开内容" : "恢复公开内容", id, reason);
  return json({ ok: true });
}

export async function handleAdmin(request, env, path) {
  try {
    const gate = await actor(request, env);
    const route = path.slice("/api/orbit-admin".length) || "/";
    if (route === "/me" && request.method === "GET") {
      if (gate.error) {
        const auth = await currentAuth(request, env);
        if (!auth) return json({ ok: true, admin: false, user: null });
        const row = await env.DB.prepare(
          "SELECT id, email, nick_name, emoji, role, status FROM users WHERE id = ?1"
        ).bind(auth.user.id).first();
        if (!row || row.status !== "active") return json({ ok: true, admin: false, user: null });
        return json({
          ok: true, admin: false,
          user: { id: row.id, email: row.email, nickName: row.nick_name || "未命名", emoji: row.emoji || "🌙", role: row.role || "user" }
        });
      }
      const row = gate.user;
      return json({
        ok: true, admin: true,
        user: { id: row.id, email: row.email, nickName: row.nick_name || "未命名", emoji: row.emoji || "🌙", role: "admin" }
      });
    }
    if (gate.error) return gate.error;
    if (request.method === "GET" && route === "/overview") {
      const range = urlRange(request);
      return json({ ok: true, counts: await counts(env), trend: await trend(env, range), recent: await recentLogs(env) });
    }
    if (request.method === "GET" && route === "/users") return users(env, new URL(request.url));
    if (request.method === "GET" && route === "/couples") return couples(env, new URL(request.url));
    if (request.method === "GET" && route === "/invites") return invites(env, new URL(request.url));
    if (request.method === "GET" && route === "/posts") return posts(env, new URL(request.url));
    if (request.method === "GET" && route === "/logs") return logs(env, new URL(request.url));
    if (request.method === "POST") {
      const ip = clientIp(request);
      if (await blocked(env, [
        { scope: "orbit-admin:user:" + gate.user.id, limit: 40, windowMs: 60 * 60 * 1000 },
        { scope: "orbit-admin:ip:" + ip, limit: 80, windowMs: 60 * 60 * 1000 }
      ])) return fail("操作过于频繁，请稍后再试", 429, "RATE_LIMIT");
      if (route === "/users/status") return setUserStatus(request, env, gate.user);
      if (route === "/invites/revoke") return revokeInvite(request, env, gate.user);
      if (route === "/posts/status") return setPostStatus(request, env, gate.user);
    }
    return fail("接口不存在", 404, "NOT_FOUND");
  } catch (error) {
    console.error("admin", String(error && error.message || error).replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[email]").replace(/\b[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}\b/g, "[code]"));
    return fail("后台暂时没有连上", 500, "SERVER");
  }
}
function urlRange(request) {
  return new URL(request.url).searchParams.get("range") === "30" ? 30 : 7;
}
