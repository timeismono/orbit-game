// ORBIT 3.0 · 20.4A-4：验收测试环境编排（独立测试库 / 测试账号 / 两对情侣 / 双登录会话）
//
// 约定（见 stage20.4a/MIGRATION-PLAN-204A.md §2.4 与 CONTRACT-BRIEF.md）：
//   - 本地开发库：C:\Temp\orbit-state（8787）—— **不使用**。
//   - 验收测试库：C:\Temp\orbit-state-test（8788）—— 独立 persist 目录，**绝不使用生产库**（不带 --remote）。
//   - 认证：--var LOCAL_AUTH:1 → src/local-auth.js 的本地注册/登录（不依赖上游鉴权服务）。
//   - 账号：orbit-<stamp>-<role>@example.com / Orbit-<stamp>-Key9（沿用 test/couple-flow.mjs 规范）。
//
// 本模块只做编排与工具，不含任何断言；断言写在 test/engine3d-204a-e2e.mjs 与 test/orbit3-concurrency.mjs。

import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { createHash, randomBytes } from "node:crypto";
// 实体判定必须与服务端同一份方块表（src/orbit3-rules-core.mjs 就是这么 import 的）：
// 石板路 / 草坡 / 石阶都是「原型形态」，def.solid = false —— 服务端不算它们是支撑面。
import { isSolid as engineIsSolid } from "../../src/engine3d/voxel/blocks.mjs";

export const REPO_ROOT = fileURLToPath(new URL("../../", import.meta.url));

export const TEST_PORT = Number(process.env.ORBIT_TEST_PORT || 8788);
export const TEST_BASE = (process.env.ORBIT_TEST_BASE || `http://127.0.0.1:${TEST_PORT}`).replace(/\/+$/, "");
export const TEST_PERSIST_DIR = process.env.ORBIT_TEST_PERSIST || "C:\\Temp\\orbit-state-test";
export const DEV_PORT = Number(process.env.ORBIT_DEV_PORT || 8787);
export const DEV_BASE = (process.env.ORBIT_BASE || `http://127.0.0.1:${DEV_PORT}`).replace(/\/+$/, "");
export const LOCAL_AUTH_VAR = "LOCAL_AUTH:1";

/** 测试库需要的建表脚本（v2 迁移只能执行一次，重复执行会报 duplicate column，视为已建）。 */
export const TEST_SCHEMA_FILES = [
  "db/local-base.sql",
  "db/20261206_admin_logs.sql",
  "db/20261206_couple.sql",
  "db/20261206_world.sql",
  "db/20261206_world_build.sql",
  "db/20261206_world_coop.sql",
  "db/20261206_world_farm.sql",
  "db/20261206_world_interact.sql",
  "db/20261206_world_map.sql",
  "db/20261206_world_move.sql",
  "db/20261206_world_pet.sql",
  "db/20261207_orbit3_world.sql",
  "db/20261207_world_art182.sql",
  "db/20261207_world_build2.sql",
  "db/20261207_world_life.sql",
  "db/20261207_world_terrain.sql",
  "db/20261207_world_yard2.sql",
  "db/20261209_orbit3_world_v2.sql"
];

export function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** 解析 wrangler 可执行文件：ORBIT_WRANGLER → 工作区副本 → PATH 上的 wrangler → npx 兜底。 */
export function resolveWrangler() {
  const fromEnv = process.env.ORBIT_WRANGLER;
  if (fromEnv) return { cmd: fromEnv, prefix: [] };
  const probe = runCommand("wrangler", ["--version"], { cwd: REPO_ROOT });
  if (!probe.error && probe.status === 0) return { cmd: "wrangler", prefix: [] };
  return { cmd: "npx", prefix: ["--yes", "wrangler@4"] };
}

/**
 * 在 Windows 上 Node 无法直接 spawn .cmd/.ps1 包装脚本（ENOENT），
 * 这里统一改走 cmd.exe /d /s /c "<命令>" —— 既能命中 npx/wrangler.cmd，
 * 又不会触发 shell:true 的参数转义警告。
 */
export function runCommand(cmd, args, options = {}) {
  if (process.platform !== "win32") {
    return spawnSync(cmd, args, { encoding: "utf8", ...options });
  }
  const quote = (value) => {
    const text = String(value);
    return /[\s"&|<>^]/.test(text) ? `"${text.replace(/"/g, '\\"')}"` : text;
  };
  const line = [cmd, ...args].map(quote).join(" ");
  return spawnSync(process.env.ComSpec || "cmd.exe", ["/d", "/s", "/c", line], {
    encoding: "utf8",
    ...options
  });
}

/** 执行一条 wrangler 子命令（返回 spawnSync 结果）。 */
export function runWrangler(args, options = {}) {
  const { cmd, prefix } = resolveWrangler();
  return runCommand(cmd, [...prefix, ...args], { cwd: REPO_ROOT, ...options });
}


/** 在指定 persist 目录上执行 D1 建表脚本（--local，绝不 --remote）。 */
export function applySchema(persistDir = TEST_PERSIST_DIR, files = TEST_SCHEMA_FILES) {
  const { cmd, prefix } = resolveWrangler();
  const results = [];
  for (const file of files) {
    const abs = join(REPO_ROOT, file);
    if (!existsSync(abs)) {
      results.push({ file, ok: false, detail: "missing" });
      continue;
    }
    const run = runWrangler(
      ["d1", "execute", "waimai-db", "--local", "--persist-to", persistDir, "--file", abs],
      { encoding: "utf8" }
    );
    const out = `${run.stdout || ""}${run.stderr || ""}`;
    const ok = run.status === 0 && /"success":\s*true/.test(out);
    // v2 迁移只能执行一次：重复执行报 duplicate column 时视为「已建表」。
    const alreadyApplied = /duplicate column name/i.test(out);
    results.push({ file, ok: ok || alreadyApplied, alreadyApplied, detail: ok ? "applied" : out.replace(/\s+/g, " ").slice(0, 300) });
  }
  return results;
}

/** 启动独立测试 dev server（后台独立进程树，不阻塞调用方）。 */
export function startDevServer({ port = TEST_PORT, persistDir = TEST_PERSIST_DIR, cwd = REPO_ROOT } = {}) {
  const { cmd, prefix } = resolveWrangler();
  const child = spawn(
    cmd,
    [...prefix, "dev", "--port", String(port), "--ip", "127.0.0.1", "--persist-to", persistDir, "--var", LOCAL_AUTH_VAR],
    { cwd, detached: true, stdio: "ignore", shell: process.platform === "win32" }
  );
  child.unref();
  return { pid: child.pid, port, persistDir };
}

export async function waitForServer(base = TEST_BASE, { timeoutMs = 90000, intervalMs = 500 } = {}) {
  const deadline = Date.now() + timeoutMs;
  let lastError = "timeout";
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${base}/api/auth/me`);
      if (res.status > 0) {
        await res.text().catch(() => "");
        return true;
      }
    } catch (error) {
      lastError = String((error && error.message) || error);
    }
    await sleep(intervalMs);
  }
  throw new Error(`dev server not ready at ${base}: ${lastError}`);
}

/* ------------------------------------------------------------------ *
 * 带 cookie jar 的 HTTP 客户端（每个客户端 = 一个独立登录会话）
 * ------------------------------------------------------------------ */

export function createClient(base = TEST_BASE, label = "") {
  const jar = new Map();

  function cookieHeader() {
    return [...jar.values()].map((cookie) => `${cookie.name}=${cookie.value}`).join("; ");
  }

  function cookieList(host = "127.0.0.1") {
    return [...jar.values()].map((cookie) => ({
      name: cookie.name,
      value: cookie.value,
      domain: cookie.domain || host,
      path: cookie.path || "/",
      expires: cookie.expires,
      httpOnly: Boolean(cookie.httpOnly),
      secure: Boolean(cookie.secure),
      sameSite: cookie.sameSite || "Lax"
    }));
  }

  function absorbSetCookie(list) {
    for (const line of list || []) {
      const parts = line.split(";");
      const pair = parts[0] || "";
      const cut = pair.indexOf("=");
      if (cut <= 0) continue;
      const cookie = { name: pair.slice(0, cut).trim(), value: pair.slice(cut + 1).trim() };
      for (const attr of parts.slice(1)) {
        const [rawKey, ...rest] = attr.split("=");
        const key = String(rawKey || "").trim().toLowerCase();
        const value = rest.join("=").trim();
        if (key === "path") cookie.path = value;
        else if (key === "domain") cookie.domain = value.replace(/^\./, "");
        else if (key === "expires") cookie.expires = Math.floor(Date.parse(value) / 1000);
        else if (key === "httponly") cookie.httpOnly = true;
        else if (key === "secure") cookie.secure = true;
        else if (key === "samesite") cookie.sameSite = value.charAt(0).toUpperCase() + value.slice(1).toLowerCase();
        else if (key === "max-age") cookie.maxAge = Number(value);
      }
      jar.set(cookie.name, cookie);
    }
  }

  async function call(path, body, options = {}) {
    const method = options.method || (body === undefined ? "GET" : "POST");
    const headers = { accept: "application/json" };
    const cookie = cookieHeader();
    if (cookie) headers.cookie = cookie;
    let payload;
    if (body !== undefined && body !== null) {
      headers["content-type"] = "application/json";
      payload = typeof body === "string" ? body : JSON.stringify(body);
    }
    // 限流（429）：退避重试，避免把服务端限流误判成业务失败
    const maxRetries = options.maxRetries === undefined ? 4 : options.maxRetries;
    // 超时 / 外部中断：timeoutMs 用 AbortSignal.timeout，signal 可与外部信号合并。
    const signals = [];
    if (options.signal) signals.push(options.signal);
    if (options.timeoutMs && Number(options.timeoutMs) > 0) {
      signals.push(AbortSignal.timeout(Number(options.timeoutMs)));
    }
    const requestSignal = signals.length ? AbortSignal.any(signals) : undefined;
    let attempt = 0;
    for (;;) {
      let res;
      try {
        res = await fetch(base + path, { method, headers, body: payload, signal: requestSignal });
      } catch (error) {
        // 客户端主动超时 / 中断：不重试（重试会掩盖「超时后状态是否一致」的验证）
        if (options.signal && options.signal.aborted) throw error;
        if (options.timeoutMs && Number(options.timeoutMs) > 0 && (error.name === "TimeoutError" || error.name === "AbortError")) {
          throw error;
        }
        // socket 层抖动（wrangler 热重载 / 连接复用失败）：退避重试
        if (attempt < maxRetries) {
          attempt += 1;
          await sleep(Math.min(4000, 250 * 2 ** attempt));
          continue;
        }
        throw error;
      }
      const setCookies = typeof res.headers.getSetCookie === "function" ? res.headers.getSetCookie() : [];
      absorbSetCookie(setCookies);
      const text = await res.text();
      let data = {};
      if (text) {
        try { data = JSON.parse(text); } catch { data = { raw: text.slice(0, 400) }; }
      }
      if (res.status === 429 && options.retryRateLimit !== false && attempt < maxRetries) {
        attempt += 1;
        const retryAfter = Number(res.headers.get("retry-after"));
        const waitMs = Number.isFinite(retryAfter) && retryAfter > 0
          ? retryAfter * 1000
          : Math.min(8000, 700 * 2 ** attempt);
        await new Promise((resolve) => setTimeout(resolve, waitMs));
        continue;
      }
      return { status: res.status, data, setCookies, label, attempts: attempt + 1 };
    }
  }

  return {
    base,
    label,
    jar,
    call,
    cookieHeader,
    cookieList,
    hasSession: () => jar.has("wm_sid"),
    clearCookies: () => jar.clear(),
    setCookie: (name, value) => jar.set(name, { name, value })
  };
}

/* ------------------------------------------------------------------ *
 * 测试账号与情侣
 * ------------------------------------------------------------------ */

export function makeAccount(suffix, stamp, nickName) {
  return {
    email: `orbit-${stamp}-${suffix}@example.com`,
    password: `Orbit-${stamp}-Key9`,
    nickName: nickName || suffix.toUpperCase()
  };
}

export async function registerUser(client, account) {
  // 认证接口按 IP 限流（LOCAL_AUTH 下 40 次/小时），不重试，直接把 429 暴露给调用方。
  const res = await client.call("/api/auth/register", {
    email: account.email,
    password: account.password,
    nickName: account.nickName
  }, { maxRetries: 4, retryRateLimit: false });
  return res;
}

export async function loginUser(client, account) {
  const res = await client.call("/api/auth/login", { email: account.email, password: account.password }, { maxRetries: 4, retryRateLimit: false });
  return res;
}

/** 从 cookie jar 里取出会话 cookie 的值。 */
export function sessionCookieValue(client) {
  const cookie = client.cookieList().find((c) => c.name === "wm_sid");
  return cookie ? cookie.value : null;
}

/** 用已有的会话 cookie 恢复一个已登录客户端；会话失效返回 null。 */
export async function resumeSession(base, label, sid) {
  if (!sid) return null;
  const client = createClient(base, label);
  client.setCookie("wm_sid", sid);
  const me = await client.call("/api/auth/me", undefined, { maxRetries: 4, retryRateLimit: false });
  if (me.status === 200 && me.data && me.data.ok === true && me.data.user) {
    return { client, user: me.data.user };
  }
  return null;
}

/** 注册（已存在则登录）一个测试用户，返回带会话的 client。 */
export async function ensureUser(base, suffix, stamp, nickName) {
  const account = makeAccount(suffix, stamp, nickName);
  const client = createClient(base, suffix);
  const res = await registerUser(client, account);
  if (res.status === 200 && res.data && res.data.ok === true) {
    return { account, client, userId: res.data.user && res.data.user.id };
  }
  const relogin = await loginUser(client, account);
  if (relogin.status === 200 && relogin.data && relogin.data.ok === true) {
    return { account, client, userId: null };
  }
  throw new Error(`register/login failed for ${account.email}: ${res.status} ${JSON.stringify(res.data).slice(0, 200)}`);
}

/** A 建邀请 → B 接受 → 返回情侣空间 id。 */
export async function bindCouple(inviter, invitee) {
  const invite = await inviter.call("/api/couple/invites", {});
  if (!invite.data || !invite.data.invite || !invite.data.invite.code) {
    throw new Error(`invite failed: ${invite.status} ${JSON.stringify(invite.data).slice(0, 200)}`);
  }
  const code = invite.data.invite.code;
  const accepted = await invitee.call("/api/couple/accept", { code });
  if (!accepted.data || accepted.data.ok !== true) {
    throw new Error(`accept failed: ${accepted.status} ${JSON.stringify(accepted.data).slice(0, 200)}`);
  }
  return { code, coupleId: accepted.data.space && accepted.data.space.id };
}

/* ------------------------------------------------------------------ *
 * 账号复用（注册接口按 IP 限流：LOCAL_AUTH 下 40 次/小时）
 * ——测试必须能反复运行，因此优先复用测试库里已有的账号。
 * ------------------------------------------------------------------ */

export function testAccountStorePath() {
  return process.env.ORBIT_TEST_ACCOUNT_FILE || "C:\\Temp\\orbit3-test-accounts.json";
}

export function loadAccountStore() {
  try {
    if (!existsSync(testAccountStorePath())) return { users: {}, couples: {} };
    return JSON.parse(readFileSync(testAccountStorePath(), "utf8"));
  } catch {
    return { users: {}, couples: {} };
  }
}

export function saveAccountStore(store) {
  try {
    const file = testAccountStorePath();
    mkdirSync(file.slice(0, Math.max(1, file.lastIndexOf("\\"))), { recursive: true });
    writeFileSync(file, JSON.stringify(store, null, 2), "utf8");
  } catch {
    /* 账号缓存写不进去不影响测试 */
  }
}

/** 测试账号的密码是 stamp 的纯函数：orbit-<stamp>-<role>@example.com / Orbit-<stamp>-Key9 */
export function accountFromEmail(email) {
  const match = /^orbit-([A-Za-z0-9]+)-(a1|a2|b1|b2)@example\.com$/.exec(String(email || ""));
  if (!match) return null;
  return { email, password: `Orbit-${match[1]}-Key9`, stamp: match[1], suffix: match[2] };
}

/** 只读列出测试库里已注册的测试账号（本地 D1，绝不 --remote）。 */
export function listLocalUsers({ persistDir = TEST_PERSIST_DIR } = {}) {
  const { cmd, prefix } = resolveWrangler();
  // shell:true 时 Node 不转义参数，SQL 里的空格会被拆开 —— 走临时 .sql 文件。
  const sqlFile = join(tmpdir(), `orbit3-users-${Date.now()}.sql`);
  writeFileSync(sqlFile, "SELECT email FROM users;\n", "utf8");
  const run = runWrangler(
    ["d1", "execute", "waimai-db", "--local", "--persist-to", persistDir, "--file", sqlFile, "--json"],
    { encoding: "utf8", maxBuffer: 16 * 1024 * 1024 }
  );
  try {
    const parsed = JSON.parse(run.stdout || "[]");
    const rows = Array.isArray(parsed) ? (parsed[0] && parsed[0].results) || [] : parsed.results || [];
    return rows.map((row) => accountFromEmail(row.email)).filter(Boolean);
  } catch {
    return [];
  }
}

/**
 * 清空本地测试库的注册限流计数（auth_attempts）。
 *
 * 为什么需要：本地注册限额是每 IP 每小时 40 次（src/index.js guardedProxy，
 * LOCAL_AUTH 分支），计数写在 D1 的 auth_attempts 表里、**跨运行不消失**。
 * e2e + 6 个 flow 回归套件一轮下来要注册十几个账号，跑几轮就把额度用光，
 * 后面的套件全部 429 —— 于是回归「不可重复执行」。
 *
 * 只操作本地测试库（--local + --persist-to），绝不 --remote。
 * dev server 正在运行时 D1 可能被锁，失败会如实返回，由调用方记 BLOCKED。
 */
export function clearAuthAttempts({ persistDir = TEST_PERSIST_DIR, scopes = null, retries = 5, retryDelayMs = 3000 } = {}) {
  const where = Array.isArray(scopes) && scopes.length
    ? ` WHERE scope LIKE '${scopes[0]}'${scopes.slice(1).map((s) => ` OR scope LIKE '${s}'`).join("")}`
    : "";
  const sqlFile = join(tmpdir(), `orbit3-clear-auth-${Date.now()}.sql`);
  writeFileSync(sqlFile, `DELETE FROM auth_attempts${where};\n`, "utf8");
  let last = null;
  for (let attempt = 1; attempt <= Math.max(1, retries); attempt += 1) {
    const run = runWrangler(
      ["d1", "execute", "waimai-db", "--local", "--persist-to", persistDir, "--file", sqlFile],
      { encoding: "utf8", maxBuffer: 16 * 1024 * 1024 }
    );
    const out = `${run.stdout || ""}${run.stderr || ""}`;
    const ok = run.status === 0 && !/database is locked|SQLITE_BUSY|Error/i.test(out);
    last = {
      ok,
      status: run.status,
      attempt,
      detail: ok
        ? `auth_attempts 已清空${where ? "（限定 scope）" : "（全表）"}`
        : out.replace(/\s+/g, " ").slice(0, 300)
    };
    if (ok) return last;
    // dev server 占着库时会 SQLITE_BUSY，退避后重试（最多 retries 次）
    if (attempt < retries) syncSleep(retryDelayMs);
  }
  return last;
}

/** 同步等待（Node 主线程里没有 Atomics.wait 的替代品，这里用它实现退避）。 */
export function syncSleep(ms) {
  const shared = new Int32Array(new SharedArrayBuffer(4));
  Atomics.wait(shared, 0, 0, Math.max(0, Number(ms) || 0));
}

/**
 * 注入「持久化失败」故障：在本地测试库里给某个世界的元信息行挂一个
 * BEFORE UPDATE 触发器，写入时 SQLite 直接 ABORT —— 读取照常，写入必失败。
 *
 * 用途：验收第 ⑲ 条「持久化失败时不返回虚假成功」。
 * 读路径完全不受影响，所以这是**存储层**的真实故障注入，不是伪造响应。
 * 只作用在本地测试库（--local + --persist-to），并且可逆（clearPersistFailure）。
 */
export function injectPersistFailure(worldId, { persistDir = TEST_PERSIST_DIR } = {}) {
  const name = `trg_orbit3_fail_${String(worldId).replace(/[^A-Za-z0-9]/g, "_").slice(-40)}`;
  const sqlFile = join(tmpdir(), `orbit3-persist-fail-${Date.now()}.sql`);
  writeFileSync(
    sqlFile,
    `DROP TRIGGER IF EXISTS ${name};\n` +
    `CREATE TRIGGER ${name} BEFORE UPDATE ON orbit3_worlds\n` +
    `WHEN OLD.id = '${String(worldId).replace(/'/g, "''")}'\n` +
    `BEGIN SELECT RAISE(ABORT, 'injected persistence failure'); END;\n`,
    "utf8"
  );
  const run = runWrangler(
    ["d1", "execute", "waimai-db", "--local", "--persist-to", persistDir, "--file", sqlFile],
    { encoding: "utf8", maxBuffer: 16 * 1024 * 1024 }
  );
  const out = `${run.stdout || ""}${run.stderr || ""}`;
  const ok = run.status === 0 && !/Error|error:/i.test(out);
  return { ok, status: run.status, trigger: name, detail: ok ? `已注入持久化故障（${name}）` : out.replace(/\s+/g, " ").slice(0, 300) };
}

/** 撤销 injectPersistFailure 注入的触发器。 */
export function clearPersistFailure(worldId, { persistDir = TEST_PERSIST_DIR } = {}) {
  const name = `trg_orbit3_fail_${String(worldId).replace(/[^A-Za-z0-9]/g, "_").slice(-40)}`;
  const sqlFile = join(tmpdir(), `orbit3-persist-fix-${Date.now()}.sql`);
  writeFileSync(sqlFile, `DROP TRIGGER IF EXISTS ${name};\n`, "utf8");
  const run = runWrangler(
    ["d1", "execute", "waimai-db", "--local", "--persist-to", persistDir, "--file", sqlFile],
    { encoding: "utf8", maxBuffer: 16 * 1024 * 1024 }
  );
  const out = `${run.stdout || ""}${run.stderr || ""}`;
  const ok = run.status === 0 && !/Error|error:/i.test(out);
  return { ok, status: run.status, detail: ok ? `已撤销持久化故障（${name}）` : out.replace(/\s+/g, " ").slice(0, 300) };
}

/** 读取用户的当前情侣空间 id（未绑定返回 null）。 */
async function currentSpaceId(client) {
  const res = await client.call("/api/couple/me");
  if (res.status !== 200 || !res.data || res.data.ok !== true) return null;
  return (res.data.space && res.data.space.id) || null;
}

/* ------------------------------------------------------------------ *
 * 本地测试库会话直开（绕开登录接口的 IP 限流）
 *
 * 为什么需要：登录接口按 IP 限流（LOCAL_AUTH 下 40 次 / 10 分钟），
 * 压测与 E2E 需要反复建立会话，会被自己的限流挡住。
 * 做法：只在 **本地测试库**（C:\Temp\orbit-state-test）里为已注册的测试用户
 * 插入一行 sessions（token_hash = sha256(token)，与 src/session.js 的口径一致），
 * 然后把 token 当作 wm_sid cookie 使用 —— 会话仍由服务端逐请求校验，
 * 用户身份真实，没有任何结果伪造。绝不用于生产库。
 * ------------------------------------------------------------------ */

/** 在本地测试库里为给定邮箱列表开出会话，返回 [{email, userId, sid}]。 */
export function mintLocalSessions({ persistDir = TEST_PERSIST_DIR, emails = [] } = {}) {
  const list = [...new Set(emails.filter(Boolean))];
  if (!list.length) return [];
  const { cmd, prefix } = resolveWrangler();

  const readFile = join(tmpdir(), `orbit3-users-${Date.now()}.sql`);
  writeFileSync(readFile, "SELECT id, email FROM users;\n", "utf8");
  const read = runWrangler(
    ["d1", "execute", "waimai-db", "--local", "--persist-to", persistDir, "--file", readFile, "--json"],
    { encoding: "utf8", maxBuffer: 16 * 1024 * 1024 }
  );
  let rows = [];
  try {
    const parsed = JSON.parse(read.stdout || "[]");
    rows = (Array.isArray(parsed) ? (parsed[0] && parsed[0].results) || [] : parsed.results || []);
  } catch {
    rows = [];
  }
  const byEmail = new Map(rows.map((row) => [String(row.email || "").toLowerCase(), row.id]));

  const now = Date.now();
  const expires = now + 7 * 24 * 3600 * 1000;
  const statements = [];
  const minted = [];
  for (const email of list) {
    const userId = byEmail.get(String(email).toLowerCase());
    if (!userId) continue;
    const token = `orbit3test-${randomBytes(16).toString("hex")}`;
    const tokenHash = createHash("sha256").update(token).digest("hex");
    const sessionId = `sess_test_${randomBytes(10).toString("hex")}`;
    statements.push(
      `INSERT INTO sessions (id, user_id, token_hash, user_agent, created_at, last_seen_at, expires_at, revoked_at) ` +
      `VALUES ('${sessionId}', '${userId}', '${tokenHash}', 'orbit3-204a-test', ${now}, ${now}, ${expires}, 0);`
    );
    minted.push({ email, userId, sid: token });
  }
  if (!statements.length) return [];

  const writeFile = join(tmpdir(), `orbit3-mint-${Date.now()}.sql`);
  writeFileSync(writeFile, statements.join("\n"), "utf8");
  const run = runWrangler(
    ["d1", "execute", "waimai-db", "--local", "--persist-to", persistDir, "--file", writeFile, "--json"],
    { encoding: "utf8", maxBuffer: 16 * 1024 * 1024 }
  );
  const ok = /"success"\s*:\s*true/.test(run.stdout || "");
  return ok ? minted : [];
}

/**
 * 组织 N 对情侣（每个角色都是独立账号 + 独立会话）。
 *
 * 策略（注册接口按 IP 限流，必须尽量复用）：
 *   1. 候选账号 = 账号缓存 + 本地测试库里已注册的测试账号；
 *   2. 会话 = 本地测试库直开（mintLocalSessions）优先，其次登录，最后才注册；
 *   3. 情侣 = 优先复用测试库里已绑定的空间（a1+a2 一组、b1+b2 一组），
 *      不足时用空闲账号现场 invite + accept。
 */
export async function setupCouples({ base = TEST_BASE, stamp = Date.now().toString(36), count = 2, forceNew = false, maxSessionsPerRole = 12 } = {}) {
  const store = loadAccountStore();
  const known = [];
  if (!forceNew) {
    for (const item of Object.values(store.users || {})) known.push(item);
    for (const item of listLocalUsers()) known.push(item);
  }
  const nicks = { a1: "验收甲一", a2: "验收甲二", b1: "验收乙一", b2: "验收乙二" };
  // 本地测试库直开会话（登录接口按 IP 限流，压测/E2E 不能反复登录）
  const unique = new Map();
  for (const item of known) {
    if (!item || !item.email) continue;
    const parsed = accountFromEmail(item.email);
    if (!parsed) continue;                 // 只认 orbit-<stamp>-<role>@example.com 形态的测试账号
    const merged = { ...item, ...parsed };
    if (!unique.has(merged.email)) unique.set(merged.email, merged);
  }
  const all = [...unique.values()];
  const minted = mintLocalSessions({ emails: all.map((item) => item.email) });
  const sidByEmail = new Map(minted.map((item) => [item.email, item.sid]));

  const sessions = {};
  for (const suffix of ["a1", "a2", "b1", "b2"]) {
    const candidates = all.filter((item) => item.suffix === suffix);
    const list = [];
    // 0) 复用已有会话 cookie（本地测试库直开 / 上次保存）
    for (const item of candidates) {
      if (list.length >= maxSessionsPerRole) break;
      const sid = item.sid || sidByEmail.get(item.email);
      if (!sid) continue;
      const resumed = await resumeSession(base, suffix, sid);
      if (resumed) {
        list.push({ suffix, account: { ...item, sid }, client: resumed.client });
      }
    }
    // 1) 其次尝试登录已有账号
    if (!list.length) {
      for (const account of candidates) {
        const client = createClient(base, suffix);
        const res = await loginUser(client, account);
        if (res.status === 200 && res.data && res.data.ok === true) list.push({ suffix, account, client });
      }
    }
    // 2) 最后才注册新账号（注册按 IP 限流，务必复用）
    if (!list.length) {
      const account = makeAccount(suffix, stamp, nicks[suffix]);
      const client = createClient(base, suffix);
      const res = await registerUser(client, account);
      if (res.status === 200 && res.data && res.data.ok === true) list.push({ suffix, account, client });
      else {
        const relogin = await loginUser(client, account);
        if (relogin.status === 200 && relogin.data && relogin.data.ok === true) list.push({ suffix, account, client });
      }
    }
    if (!list.length) throw new Error(`账号 ${suffix} 既无法登录也无法注册（可能触发注册限流，请稍后再试）`);
    sessions[suffix] = list;
    for (const item of list) {
      store.users[`${item.account.stamp || stamp}-${suffix}`] = {
        ...item.account,
        sid: item.account.sid || sessionCookieValue(item.client)
      };
    }
  }

  // 收集全部候选会话及其当前情侣空间
  const pool = [];
  for (const suffix of ["a1", "a2", "b1", "b2"]) {
    for (const item of sessions[suffix]) {
      pool.push({ suffix, account: item.account, client: item.client, space: await currentSpaceId(item.client) });
    }
  }
  // 按情侣空间分组：已绑定同一空间的两个账号即可组成一对情侣
  const spaceGroups = new Map();
  for (const item of pool) {
    if (!item.space) continue;
    if (!spaceGroups.has(item.space)) spaceGroups.set(item.space, []);
    spaceGroups.get(item.space).push(item);
  }
  const usedSpaces = new Set();
  const pairs = [];
  const groups = [...spaceGroups.entries()].filter(([, members]) => members.length >= 2);
  const has = (members, suffix) => members.some((m) => m.suffix === suffix);
  // 第 1 轮：a1 + a2；第 2 轮：b1 + b2；第 3 轮：任意两人
  const passes = [
    (members) => has(members, "a1") && has(members, "a2") ? ["a1", "a2"] : null,
    (members) => has(members, "b1") && has(members, "b2") ? ["b1", "b2"] : null,
    () => null
  ];
  for (const pick of passes) {
    for (const [space, members] of groups) {
      if (pairs.length >= count) break;
      if (usedSpaces.has(space)) continue;
      const suffixes = pick(members);
      const chosen = suffixes
        ? suffixes.map((s) => members.find((m) => m.suffix === s)).filter(Boolean)
        : members.slice(0, 2);
      if (chosen.length < 2) continue;
      usedSpaces.add(space);
      pairs.push({ coupleId: space, members: chosen, reused: true });
    }
    if (pairs.length >= count) break;
  }
  // 还不够：现场绑定空闲账号
  const free = pool.filter((item) => !item.space);
  while (pairs.length < count && free.length >= 2) {
    const first = free.shift();
    const second = free.shift();
    const bound = await bindCouple(first.client, second.client);
    if (bound && bound.coupleId) {
      first.space = bound.coupleId;
      second.space = bound.coupleId;
      pairs.push({ coupleId: bound.coupleId, members: [first, second], reused: false });
    }
  }
  // 还不够：**现场注册全新情侣补足**（不依赖既有账号池——全新测试库或账号池被清空时，
  // per-suffix 注册只会产生 a1/a2/b1/b2 四个账号 = 最多两对，第三对必须现场注册）。
  let extra = 0;
  while (pairs.length < count) {
    extra += 1;
    const fresh = await createFreshCouple({ base, stamp: `${stamp}-x${extra}` });
    if (!fresh || !fresh.coupleId) break;
    pairs.push({
      coupleId: fresh.coupleId,
      members: fresh.members.map((client, idx) => ({
        suffix: idx === 0 ? "a1" : "a2",
        account: fresh.accounts[idx],
        client,
        space: fresh.coupleId
      })),
      reused: false
    });
  }
  if (pairs.length < count) {
    throw new Error(`无法凑出 ${count} 对情侣（候选账号都已绑定其它情侣，且没有可绑定的空闲账号）`);
  }
  saveAccountStore(store);
  const couples = pairs.slice(0, count).map((pair, index) => ({
    key: String.fromCharCode(65 + index),
    coupleId: pair.coupleId,
    members: pair.members.map((m) => m.client),
    accounts: pair.members.map((m) => m.account),
    reused: pair.reused
  }));
  return { stamp, couples };
}

/**
 * 现场造一对**全新**情侣（两个新账号 + 一次绑定）。
 *
 * 用途：并发压测要在「可重复执行」的前提下凑够 ≥100 组有效迭代，
 * 而测试库里的世界是持久的 —— 上一轮搭的塔会让本轮可用的
 * 「连续可达前缀」目标格变少。目标格用尽时用这个函数换一个新世界。
 */
export async function createFreshCouple({ base = TEST_BASE, stamp = Date.now().toString(36) } = {}) {
  const accountA = makeAccount("a1", stamp, "压测甲一");
  const accountB = makeAccount("a2", stamp, "压测甲二");
  const clientA = createClient(base, "a1");
  const clientB = createClient(base, "a2");
  const regA = await registerUser(clientA, accountA);
  if (regA.status !== 200 || !regA.data || regA.data.ok !== true) {
    throw new Error(`新账号 ${accountA.email} 注册失败 HTTP ${regA.status} ${JSON.stringify(regA.data || {}).slice(0, 160)}`);
  }
  const regB = await registerUser(clientB, accountB);
  if (regB.status !== 200 || !regB.data || regB.data.ok !== true) {
    throw new Error(`新账号 ${accountB.email} 注册失败 HTTP ${regB.status} ${JSON.stringify(regB.data || {}).slice(0, 160)}`);
  }
  const bound = await bindCouple(clientA, clientB);
  if (!bound || !bound.coupleId) throw new Error(`新情侣绑定失败：${JSON.stringify(bound)}`);
  // 记进账号缓存，下一轮可以直接复用（避免重复注册）
  const store = loadAccountStore();
  store.users[`${accountA.stamp}-a1`] = { ...accountA, sid: sessionCookieValue(clientA) };
  store.users[`${accountB.stamp}-a2`] = { ...accountB, sid: sessionCookieValue(clientB) };
  saveAccountStore(store);
  return {
    key: null,
    coupleId: bound.coupleId,
    members: [clientA, clientB],
    accounts: [accountA, accountB],
    reused: false
  };
}

/**
 * 组织两对情侣（4 个账号）—— 兼容旧调用方式。
 * clients 键固定为 a1 / a2 / b1 / b2（分别属于情侣 A 与情侣 B）。
 */
export async function setupTwoCouples(options = {}) {
  const result = await setupCouples({ ...options, count: 2 });
  const [A, B] = result.couples;
  const clients = {};
  const accounts = {};
  A.members.forEach((client, index) => { clients[index === 0 ? "a1" : "a2"] = client; });
  B.members.forEach((client, index) => { clients[index === 0 ? "b1" : "b2"] = client; });
  A.accounts.forEach((account, index) => { accounts[index === 0 ? "a1" : "a2"] = account; });
  B.accounts.forEach((account, index) => { accounts[index === 0 ? "b1" : "b2"] = account; });
  return {
    stamp: result.stamp,
    accounts,
    clients,
    couples: {
      A: { coupleId: A.coupleId, members: A.members, accounts: A.accounts, reused: A.reused },
      B: { coupleId: B.coupleId, members: B.members, accounts: B.accounts, reused: B.reused }
    }
  };
}

/* ------------------------------------------------------------------ *
 * 限流节流：服务端 orbit3 命令限流 40 条 / 10 秒 / (worldId, userId)
 * ------------------------------------------------------------------ */

export function createPacer({ max = 35, windowMs = 10000 } = {}) {
  const stamps = [];
  return async function pace() {
    for (;;) {
      const now = Date.now();
      while (stamps.length && now - stamps[0] > windowMs) stamps.shift();
      if (stamps.length < max) {
        stamps.push(now);
        return;
      }
      const wait = windowMs - (now - stamps[0]) + 50;
      await sleep(wait);
    }
  };
}

/* ------------------------------------------------------------------ *
 * orbit3 世界接口（按 stage20.4a/WORLD-PROTOCOL.md）
 * ------------------------------------------------------------------ */

export async function fetchWorld(client, worldId) {
  const query = worldId ? `?worldId=${encodeURIComponent(worldId)}` : "";
  return client.call(`/api/orbit3/world${query}`);
}

export async function submitCommands(client, commands, { worldId } = {}) {
  const body = { protocol: "orbit3-world/v1", commands };
  if (worldId) body.worldId = worldId;
  return client.call("/api/orbit3/build", body);
}

/** 把服务端响应归一化为 {ok, revision, accepted[], rejected[], results[], code}。 */
export function normalizeBuildResponse(res) {
  const data = res && res.data ? res.data : {};
  const rejected = Array.isArray(data.rejected) ? data.rejected : [];
  const results = Array.isArray(data.results) ? data.results : [];
  const accepted = Array.isArray(data.accepted) ? data.accepted : Array.isArray(data.applied) ? data.applied : [];
  return {
    status: res.status,
    ok: data.ok === true,
    code: data.code || data.error || (rejected[0] && rejected[0].code) || null,
    message: data.message || (rejected[0] && rejected[0].message) || null,
    revision: data.worldRevision !== undefined ? data.worldRevision : data.revision !== undefined ? data.revision : null,
    accepted,
    rejected,
    results,
    raw: data
  };
}

/**
 * 解析一次 build 响应里「与指定 operationId 对应的那条命令」的结果。
 * 协议形状 = { ok, worldRevision, accepted[], rejected[], results[] }
 * 引擎形状 = { ok, revision, applied[] }
 * 返回 { ok, status, code, revision, raw, httpStatus }。
 */
export function parseBuildResult(res, operationId) {
  const data = (res && res.data) || {};
  const results = Array.isArray(data.results) ? data.results : [];
  const accepted = Array.isArray(data.accepted) ? data.accepted : [];
  const rejected = Array.isArray(data.rejected) ? data.rejected : [];
  const applied = Array.isArray(data.applied) ? data.applied : [];
  const revision = Number.isFinite(Number(data.worldRevision)) ? Number(data.worldRevision)
    : (Number.isFinite(Number(data.revision)) ? Number(data.revision) : null);
  const entry = results.find((r) => r && r.operationId === operationId) || null;
  const status = entry ? String(entry.status || "") : "";
  let code = entry ? (entry.code || null) : null;
  let ok = false;
  if (status === "duplicate") ok = true;                  // 幂等命中：不是新执行
  else if (status === "accepted" || status === "applied") ok = true;
  else if (accepted.some((a) => a && a.operationId === operationId)) ok = true;
  else if (!entry && applied.length) ok = true;           // 引擎形状
  else if (!entry && rejected.length) code = code || (rejected[0] && rejected[0].code) || null;
  else if (!res || res.status >= 400) code = code || data.code || null;
  // applied：本次请求「真的新建了一次执行」。幂等命中（duplicate）不算 applied。
  const didApply = ok && status !== "duplicate";
  return { ok, applied: didApply, status, code, revision, raw: data, httpStatus: res ? res.status : 0 };
}

/* ------------------------------------------------------------------ *
 * 世界方块解码（区块 16³ 一字节一方块，索引 (y*16 + z)*16 + x）
 * ------------------------------------------------------------------ */
export const CHUNK_SIZE = 16;
export const AIR_BLOCK_ID = 0;
export const WATER_BLOCK_ID = 5;
export const BEDROCK_BLOCK_ID = 15;

/**
 * 方块 id 是否为「实体」（与服务端 isSolid 同一口径）。
 * 注意：石板路(10)/草坡(13)/石阶(14) 是原型形态，def.solid = false，
 * 服务端的六面依附判定**不**把它们当作支撑面。
 */
export function isBlockSolid(id) {
  const n = Number(id);
  if (!Number.isFinite(n)) return false;
  try {
    return engineIsSolid(n) === true;
  } catch {
    return false;
  }
}

/** 解码 GET /api/orbit3/world 的 chunks，返回一个可查询的方块视图。 */
export function decodeWorldBlocks(worldData) {
  const world = (worldData && worldData.world) || worldData || {};
  const size = world.size || { x: 32, y: 16, z: 32 };
  const blocks = new Map();
  for (const chunk of world.chunks || []) {
    const bytes = chunk.data instanceof Uint8Array
      ? chunk.data
      : Buffer.from(String(chunk.data || ""), "base64");
    const ox = (chunk.cx || 0) * CHUNK_SIZE;
    const oy = (chunk.cy || 0) * CHUNK_SIZE;
    const oz = (chunk.cz || 0) * CHUNK_SIZE;
    for (let y = 0; y < CHUNK_SIZE; y += 1) {
      for (let z = 0; z < CHUNK_SIZE; z += 1) {
        for (let x = 0; x < CHUNK_SIZE; x += 1) {
          const idx = (y * CHUNK_SIZE + z) * CHUNK_SIZE + x;
          if (idx >= bytes.length) continue;
          blocks.set(`${ox + x},${oy + y},${oz + z}`, bytes[idx]);
        }
      }
    }
  }
  const get = (x, y, z) => {
    const v = blocks.get(`${x},${y},${z}`);
    return v === undefined ? AIR_BLOCK_ID : v;
  };
  return {
    size,
    worldId: world.worldId || null,
    revision: Number.isFinite(world.worldRevision) ? world.worldRevision : Number(world.revision) || 0,
    get,
    isSolid: (x, y, z) => isBlockSolid(get(x, y, z))
  };
}

/**
 * 找出可放置的空气格：目标为空 + 至少有一个实体邻居（六面依附）+ 在所有 origin 的可达距离内。
 * 服务端规则见 src/orbit3-rules-core.mjs canPlace()。
 */
export function findPlaceableCells(blocks, { origins = [], maxDistance = 5, exclude = [], limit = 500, verticalWeight = 1 } = {}) {
  const { size } = blocks;
  const excluded = new Set(exclude.map((c) => `${c.x},${c.y},${c.z}`));
  const cells = [];
  const inReach = (cell) => origins.every((origin) => {
    const dx = origin.x - (cell.x + 0.5);
    const dy = origin.y - (cell.y + 0.5);
    const dz = origin.z - (cell.z + 0.5);
    return Math.hypot(dx, dy * verticalWeight, dz) <= maxDistance;
  });
  for (let y = 1; y < size.y; y += 1) {
    for (let z = 0; z < size.z; z += 1) {
      for (let x = 0; x < size.x; x += 1) {
        const key = `${x},${y},${z}`;
        if (excluded.has(key)) continue;
        if (blocks.get(x, y, z) !== AIR_BLOCK_ID) continue;
        const supported = blocks.isSolid(x - 1, y, z) || blocks.isSolid(x + 1, y, z)
          || blocks.isSolid(x, y - 1, z) || blocks.isSolid(x, y + 1, z)
          || blocks.isSolid(x, y, z - 1) || blocks.isSolid(x, y, z + 1);
        if (!supported) continue;
        const cell = { x, y, z };
        if (!inReach(cell)) continue;
        cells.push(cell);
        if (cells.length >= limit) return cells;
      }
    }
  }
  return cells;
}

/** 找一个「角色能站上去」的位置（脚下是实体，头顶两格是空气）。 */
export function findStandingSpot(blocks, { near = { x: 8, z: 8 }, radius = 6, limit = 40 } = {}) {
  const { size } = blocks;
  for (let r = 0; r <= radius; r += 1) {
    for (let dz = -r; dz <= r; dz += 1) {
      for (let dx = -r; dx <= r; dx += 1) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
        const x = near.x + dx;
        const z = near.z + dz;
        if (x < 1 || z < 1 || x >= size.x - 1 || z >= size.z - 1) continue;
        for (let y = 1; y < size.y - 2; y += 1) {
          if (!blocks.isSolid(x, y - 1, z)) continue;
          if (blocks.get(x, y, z) !== AIR_BLOCK_ID) continue;
          if (blocks.get(x, y + 1, z) !== AIR_BLOCK_ID) continue;
          return { x: x + 0.5, y, z: z + 0.5, cell: { x, y, z } };
        }
      }
    }
  }
  return null;
}

/* ------------------------------------------------------------------ *
 * 服务端「口味」适配：传输层协议形状 vs 引擎层形状
 * （world-server-lead 正在把服务端切到协议形状；测试要两种都能跑）
 * ------------------------------------------------------------------ */

export const SERVER_FLAVOR = Object.freeze({ PROTOCOL: "protocol", ENGINE: "engine" });

export function buildPlaceCommand(flavor, { target, blockId = 3, operationId = null, actorPosition = null, expectedTargetVersion = null, worldId = null } = {}) {
  if (flavor === SERVER_FLAVOR.PROTOCOL) {
    return {
      protocol: "orbit3-world/v1",
      operationId: operationId || `op_${Math.random().toString(36).slice(2, 12)}${Date.now().toString(36)}`,
      worldId,
      operationType: "placeBlock",
      target: { x: target.x, y: target.y, z: target.z },
      blockId,
      rotation: 0,
      expectedTargetVersion,
      actorPosition: actorPosition ? { x: actorPosition.x, y: actorPosition.y, z: actorPosition.z } : null,
      issuedAt: Date.now()
    };
  }
  return {
    op: "place",
    target: { x: target.x, y: target.y, z: target.z },
    blockId,
    expectedTargetVersion,
    position: actorPosition ? { x: actorPosition.x, y: actorPosition.y, z: actorPosition.z } : null
  };
}

export function buildRemoveCommand(flavor, { target, operationId = null, actorPosition = null, expectedTargetVersion = null, sessionId = null } = {}) {
  if (flavor === SERVER_FLAVOR.PROTOCOL) {
    return {
      protocol: "orbit3-world/v1",
      operationId: operationId || `op_${Math.random().toString(36).slice(2, 12)}${Date.now().toString(36)}`,
      operationType: "removeBlock",
      target: { x: target.x, y: target.y, z: target.z },
      expectedTargetVersion,
      actorPosition: actorPosition ? { x: actorPosition.x, y: actorPosition.y, z: actorPosition.z } : null,
      ...(sessionId ? { sessionId } : {}),
      issuedAt: Date.now()
    };
  }
  return {
    op: "remove",
    target: { x: target.x, y: target.y, z: target.z },
    expectedTargetVersion,
    ...(sessionId ? { sessionId } : {}),
    position: actorPosition ? { x: actorPosition.x, y: actorPosition.y, z: actorPosition.z } : null
  };
}

export function buildRequestBody(flavor, { worldId, commands, position = null, revision = null } = {}) {
  if (flavor === SERVER_FLAVOR.PROTOCOL) {
    const body = { protocol: "orbit3-world/v1", commands };
    if (worldId) body.worldId = worldId;
    return body;
  }
  const body = { commands };
  if (worldId) body.worldId = worldId;
  if (position) body.position = { x: position.x, y: position.y, z: position.z };
  if (Number.isFinite(revision)) body.revision = revision;
  return body;
}

/**
 * 探测服务端接受的命令形状。
 * 返回 { flavor, probes:[{flavor,status,code}] }。
 */
export async function detectServerFlavor(client, { worldId, position, targets = [] } = {}) {
  const probes = [];
  const protocolTarget = targets[0];
  if (protocolTarget) {
    const cmd = buildPlaceCommand(SERVER_FLAVOR.PROTOCOL, { target: protocolTarget, blockId: 3, actorPosition: position, worldId });
    const res = await client.call("/api/orbit3/build", buildRequestBody(SERVER_FLAVOR.PROTOCOL, { worldId, commands: [cmd] }));
    const norm = normalizeBuildResponse(res);
    probes.push({ flavor: SERVER_FLAVOR.PROTOCOL, status: res.status, code: norm.code, ok: norm.ok });
    if (norm.ok) return { flavor: SERVER_FLAVOR.PROTOCOL, probes };
  }
  const engineTarget = targets[1] || protocolTarget;
  if (engineTarget) {
    const cmd = buildPlaceCommand(SERVER_FLAVOR.ENGINE, { target: engineTarget, blockId: 3, actorPosition: position, worldId });
    const res = await client.call("/api/orbit3/build", buildRequestBody(SERVER_FLAVOR.ENGINE, { worldId, commands: [cmd], position }));
    const norm = normalizeBuildResponse(res);
    probes.push({ flavor: SERVER_FLAVOR.ENGINE, status: res.status, code: norm.code, ok: norm.ok });
    if (norm.ok) return { flavor: SERVER_FLAVOR.ENGINE, probes };
  }
  return { flavor: null, probes };
}

/**
 * 找出可以「逐层往上搭塔」的列：返回每列的地表高度与若干层空气格。
 * 塔的意义：服务端要求放置必须依附支撑，同一列只有紧贴地面的第一格天然可放；
 * 上一格放好之后，下一格才满足「六面依附」，于是每列可以贡献多枚目标格。
 */
export function findBuildableColumns(blocks, { origins = [], maxDistance = 5, maxLevels = 4, excludeCells = [], limit = 400 } = {}) {
  const { size } = blocks;
  const excluded = new Set(excludeCells.map((cell) => `${cell.x},${cell.y},${cell.z}`));
  const columns = [];
  for (let z = 0; z < size.z; z += 1) {
    for (let x = 0; x < size.x; x += 1) {
      let top = -1;
      for (let y = size.y - 1; y >= 0; y -= 1) {
        if (blocks.isSolid(x, y, z)) { top = y; break; }
      }
      if (top < 0) continue;
      const levels = [];
      for (let i = 0; i < maxLevels; i += 1) {
        const y = top + 1 + i;
        if (y >= size.y - 1) break;
        if (blocks.get(x, y, z) !== AIR_BLOCK_ID) break;
        if (excluded.has(`${x},${y},${z}`)) break;
        const reachable = origins.every((origin) => {
          const dx = origin.x - (x + 0.5);
          const dy = origin.y - (y + 0.5);
          const dz = origin.z - (z + 0.5);
          return Math.hypot(dx, dy, dz) <= maxDistance;
        });
        if (!reachable) break;
        levels.push({ x, y, z });
      }
      if (!levels.length) continue;
      columns.push({ x, z, top, levels, placed: 0, failures: 0, dead: false });
      if (columns.length >= limit) return columns;
    }
  }
  return columns;
}

/* ------------------------------------------------------------------ *
 * Playwright：双账号两个独立 context（先例 stage20.1/e2e.mjs:109-118）
 * ------------------------------------------------------------------ */

export const PLAYWRIGHT_SPECIFIER = process.env.ORBIT_PLAYWRIGHT || "file:///d:/ai/grok/winter-qa/node_modules/playwright/index.js";

export async function loadPlaywright() {
  try {
    const mod = await import(PLAYWRIGHT_SPECIFIER);
    return mod.default || mod;
  } catch (error) {
    try {
      const mod = await import("playwright");
      return mod.default || mod;
    } catch {
      throw new Error(`playwright not loadable (${PLAYWRIGHT_SPECIFIER}): ${error && error.message}`);
    }
  }
}

/**
 * 启动浏览器：本仓库既有 e2e 一律用 channel:"msedge"（test/engine3d-*-e2e.mjs），
 * 避免依赖 playwright 自带浏览器下载；找不到 msedge 时回退到默认 chromium。
 */
export async function launchBrowser({ headless = true, channel = process.env.ORBIT_BROWSER_CHANNEL || "msedge" } = {}) {
  const playwright = await loadPlaywright();
  try {
    return await playwright.chromium.launch({ channel, headless });
  } catch (error) {
    if (!channel) throw error;
    console.warn(`[orbit3-test-env] channel=${channel} 启动失败，回退默认 chromium：${error && error.message}`);
    return playwright.chromium.launch({ headless });
  }
}

/** 为两个客户端各开一个独立浏览器上下文，并把各自的 wm_sid cookie 注入。 */
export async function openDualContexts(browser, clientA, clientB, { host = "127.0.0.1" } = {}) {
  const contextA = await browser.newContext();
  const contextB = await browser.newContext();
  const cookiesA = clientA.cookieList(host).filter((cookie) => cookie.name === "wm_sid");
  const cookiesB = clientB.cookieList(host).filter((cookie) => cookie.name === "wm_sid");
  if (cookiesA.length) await contextA.addCookies(cookiesA);
  if (cookiesB.length) await contextB.addCookies(cookiesB);
  return { contextA, contextB, cookiesA, cookiesB };
}

/* ------------------------------------------------------------------ *
 * 结果收集（三态：pass / fail / blocked —— blocked = 依赖未就绪，不算通过也不算回归）
 * ------------------------------------------------------------------ */

export function createReporter(title) {
  const rows = [];
  let currentSection = "";
  return {
    section(name) {
      currentSection = name;
      console.log(`\n=== ${name} ===`);
    },
    ok(name, cond, detail) {
      const passed = Boolean(cond);
      rows.push({ section: currentSection, name, status: passed ? "pass" : "fail", detail: passed ? "" : detail || "" });
      console.log(`${passed ? "PASS" : "FAIL"} ${name}${passed || !detail ? "" : ` :: ${detail}`}`);
      return passed;
    },
    blocked(name, reason) {
      rows.push({ section: currentSection, name, status: "blocked", detail: reason || "" });
      console.log(`BLOCKED ${name} :: ${reason || ""}`);
      return false;
    },
    note(text) {
      console.log(`NOTE  ${text}`);
    },
    rows() {
      return rows;
    },
    summary() {
      const pass = rows.filter((row) => row.status === "pass").length;
      const fail = rows.filter((row) => row.status === "fail").length;
      const blocked = rows.filter((row) => row.status === "blocked").length;
      const text = `${title}: pass=${pass} fail=${fail} blocked=${blocked} total=${rows.length}`;
      console.log(`\n${text}`);
      return { pass, fail, blocked, total: rows.length, rows };
    }
  };
}

export function ensureTestPersistDir(dir = TEST_PERSIST_DIR) {
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  return dir;
}

/* ------------------------------------------------------------------ *
 * 建造区选址：服务端按「角色脚底位置 → 目标格中心」的距离判定可达
 * （TUNING.range.place = 5 格，垂直权重 1），因此测试需要先算出
 * 「哪些格子在两个角色的可达范围内」，再拿它们当并发目标。
 * ------------------------------------------------------------------ */

/** 与服务端 distanceToCell 同口径的距离（脚底位置 → 格中心）。 */
export function distanceToCell(origin, cell, verticalWeight = 1) {
  const dx = cell.x + 0.5 - origin.x;
  const dy = (cell.y + 0.5 - origin.y) * verticalWeight;
  const dz = cell.z + 0.5 - origin.z;
  return Math.hypot(dx, dy, dz);
}

/** 全世界所有「能站上去」的点（脚下实体、头顶两格空气）。 */
export function listStandingSpots(blocks) {
  const { size } = blocks;
  const spots = [];
  for (let z = 1; z < size.z - 1; z += 1) {
    for (let x = 1; x < size.x - 1; x += 1) {
      for (let y = 1; y < size.y - 2; y += 1) {
        if (!blocks.isSolid(x, y - 1, z)) continue;
        if (blocks.get(x, y, z) !== AIR_BLOCK_ID) continue;
        if (blocks.get(x, y + 1, z) !== AIR_BLOCK_ID) continue;
        spots.push({ x: x + 0.5, y, z: z + 0.5, cell: { x, y, z } });
      }
    }
  }
  return spots;
}

/** 全世界所有可以「自下而上搭塔」的列（含每一层的空气格）。 */
export function listColumns(blocks, { maxLevels = 3 } = {}) {
  const { size } = blocks;
  const columns = [];
  for (let z = 0; z < size.z; z += 1) {
    for (let x = 0; x < size.x; x += 1) {
      let top = -1;
      for (let y = size.y - 1; y >= 0; y -= 1) {
        if (blocks.isSolid(x, y, z)) { top = y; break; }
      }
      if (top < 0) continue;
      const levels = [];
      for (let i = 0; i < maxLevels; i += 1) {
        const y = top + 1 + i;
        if (y >= size.y - 1) break;
        if (blocks.get(x, y, z) !== AIR_BLOCK_ID) break;
        levels.push({ x, y, z });
      }
      if (!levels.length) continue;
      columns.push({ x, z, top, levels, nextLevel: 0, dead: false });
    }
  }
  return columns;
}

/**
 * 一列里「从最底层开始、连续可达」的层数。
 *
 * 服务端要求放置必须依附支撑（目标格六向要有实体），所以一列只能自下而上搭塔；
 * 而塔基（第 0 层）必须落在角色的可达范围内，否则这一列根本建不起来
 * （先放塔基 → 再放塔身 → …）。因此可用层必须是**连续前缀**：
 * 第 0..m 层可达，第 m+1 层不可达。
 *
 * 这一条是并发压测能稳定跑满百组的关键：早先按「所有可达格」取目标，
 * 会拿到「悬空的第 3 层」，服务端一律回 NO_SUPPORT，看起来就像「目标不合法」。
 */
export function reachablePrefix(spot, column, maxDistance = 4.8) {
  let count = 0;
  for (const level of column.levels) {
    if (distanceToCell(spot, level) > maxDistance) break;
    count += 1;
  }
  return count;
}

/** 角色 AABB 覆盖到的格子（服务端 ACTOR_OCCUPIED 判定口径）。 */
export function actorCellsOf(spot, { halfWidth = 0.32, height = 1.8 } = {}) {
  const x0 = Math.floor(spot.x - halfWidth);
  const x1 = Math.floor(spot.x + halfWidth);
  const z0 = Math.floor(spot.z - halfWidth);
  const z1 = Math.floor(spot.z + halfWidth);
  const y0 = Math.floor(spot.y + 0.05);
  const y1 = Math.floor(spot.y + height - 0.05);
  const cells = [];
  for (let x = x0; x <= x1; x += 1) {
    for (let z = z0; z <= z1; z += 1) {
      for (let y = y0; y <= y1; y += 1) cells.push({ x, y, z });
    }
  }
  return cells;
}

const cellKeyOf = (cell) => `${cell.x},${cell.y},${cell.z}`;

/**
 * 选一对「脚下有地、周围有足够可建目标格」的角色站位。
 * 返回 { a, b, columns, commonCells, cellsA, cellsB }：
 *   commonCells —— 两个角色都够得着的格子（用于「同一目标」冲突组）；
 *   cellsA/cellsB —— 各自够得着的格子（用于「互不相关目标」并发组）。
 *
 * 每一列只取「连续可达前缀」，保证自下而上能真的搭起来。
 */
export function chooseBuildZone(blocks, { maxDistance = 4.8, maxLevels = 6, minCommon = 40, maxSpots = 200 } = {}) {
  const spots = listStandingSpots(blocks).slice(0, maxSpots);
  const columns = listColumns(blocks, { maxLevels });
  let best = null;
  for (const a of spots) {
    const prefixA = new Map();
    for (const column of columns) {
      const n = reachablePrefix(a, column, maxDistance);
      if (n > 0) prefixA.set(column, n);
    }
    if (prefixA.size < minCommon) continue;
    for (const b of spots) {
      const gap = Math.max(Math.abs(a.cell.x - b.cell.x), Math.abs(a.cell.z - b.cell.z));
      if (gap === 0 || gap > 2) continue;
      let common = 0;
      const prefixes = [];
      for (const [column, pa] of prefixA) {
        const pb = reachablePrefix(b, column, maxDistance);
        if (!pb) continue;
        prefixes.push([column, pa, pb]);
        common += Math.min(pa, pb);
      }
      if (!best || common > best.common) best = { a, b, common, prefixes };
      if (best.common >= 400) break;
    }
    if (best && best.common >= 400) break;
  }
  if (!best) return null;
  const blockedA = new Set(actorCellsOf(best.a).map(cellKeyOf));
  const blockedB = new Set(actorCellsOf(best.b).map(cellKeyOf));
  const cellsA = [];
  const cellsB = [];
  const commonCells = [];
  for (const [column, pa, pb] of best.prefixes) {
    for (let i = 0; i < pa; i += 1) {
      const cell = column.levels[i];
      if (!blockedA.has(cellKeyOf(cell))) cellsA.push({ cell, column });
    }
    for (let i = 0; i < pb; i += 1) {
      const cell = column.levels[i];
      if (!blockedB.has(cellKeyOf(cell))) cellsB.push({ cell, column });
    }
    const shared = Math.min(pa, pb);
    for (let i = 0; i < shared; i += 1) {
      const cell = column.levels[i];
      const key = cellKeyOf(cell);
      if (!blockedA.has(key) && !blockedB.has(key)) commonCells.push({ cell, column });
    }
  }
  return {
    a: best.a,
    b: best.b,
    common: best.common,
    columns: best.prefixes.map((entry) => entry[0]),
    commonCells,
    cellsA,
    cellsB
  };
}

/**
 * 选两个**相距较远**的角色站位（用于「互不相关的修改」并发组）。
 *
 * 契约 §3 要求「远处无关方块的变化不得取消当前合法操作」，
 * 因此这一组的两个角色必须站在不同区域、各改各的格子，
 * 而不是挤在一起改同一片地方。
 *
 * 返回 { a, b, gap, cellsA, cellsB } 或 null。
 */
export function chooseDistantZones(blocks, { maxDistance = 4.6, minCells = 110, minGap = 6, maxLevels = 4 } = {}) {
  const spots = listStandingSpots(blocks);
  const columns = listColumns(blocks, { maxLevels });
  // 列索引：按 (x,z) 建表，避免每个站位都全量扫描
  const columnIndex = new Map();
  for (const column of columns) {
    const key = `${column.x},${column.z}`;
    if (!columnIndex.has(key)) columnIndex.set(key, []);
    columnIndex.get(key).push(column);
  }
  const radius = Math.ceil(maxDistance);
  const candidates = [];
  for (const spot of spots) {
    const cells = [];
    for (let dz = -radius; dz <= radius; dz += 1) {
      for (let dx = -radius; dx <= radius; dx += 1) {
        const list = columnIndex.get(`${spot.cell.x + dx},${spot.cell.z + dz}`);
        if (!list) continue;
        for (const column of list) {
          // 只取「连续可达前缀」：塔基必须在可达范围内，否则整列搭不起来
          const prefix = reachablePrefix(spot, column, maxDistance);
          for (let i = 0; i < prefix; i += 1) cells.push({ cell: column.levels[i], column });
        }
      }
    }
    if (cells.length >= minCells) {
      const blocked = new Set(actorCellsOf(spot).map(cellKeyOf));
      const usable = cells.filter((item) => !blocked.has(cellKeyOf(item.cell)));
      if (usable.length >= minCells) candidates.push({ spot, cells: usable });
    }
  }
  for (let i = 0; i < candidates.length; i += 1) {
    for (let j = i + 1; j < candidates.length; j += 1) {
      const a = candidates[i];
      const b = candidates[j];
      const gap = Math.max(
        Math.abs(a.spot.cell.x - b.spot.cell.x),
        Math.abs(a.spot.cell.z - b.spot.cell.z)
      );
      if (gap < minGap) continue;
      return { a: a.spot, b: b.spot, gap, cellsA: a.cells, cellsB: b.cells };
    }
  }
  return null;
}

/* ------------------------------------------------------------------ *
 * 角色位置「预热」
 *
 * 服务端反传送规则（src/orbit3-world.mjs acceptActorPosition）：
 *   上报位置必须落在「上次被接受的位置 + maxSpeed × elapsed + 容差」内；
 *   且每条命令还会用 actor.lastPosition 再校验一次（容差只有 0.75 格）。
 * 于是「换了一个建造区就整段跳过去」会被判 TELEPORT。
 *
 * 解法：**整个压测期间角色位置保持不变**。
 *   第一次上报新位置时，命令级校验可能仍以旧位置为基准而拒绝该命令，
 *   但顶层的位置真值已经被写入；再上报一次同样的位置即可全部通过。
 *   预热命令故意打在基岩格上（必定被 BEDROCK_LOCKED 拒绝），不改世界。
 * ------------------------------------------------------------------ */

export async function primeActorPosition(client, { worldId, position, flavor = SERVER_FLAVOR.PROTOCOL, blockId = 3 } = {}) {
  const results = [];
  for (let i = 0; i < 2; i += 1) {
    const cmd = buildPlaceCommand(flavor, {
      target: { x: 0, y: 0, z: 0 },       // 基岩层：必定被拒，不会改动世界
      blockId,
      actorPosition: position,
      operationId: `op_prime_${Date.now().toString(36)}_${i}_${Math.random().toString(36).slice(2, 8)}`,
      worldId
    });
    const body = buildRequestBody(flavor, { worldId, commands: [cmd] });
    const res = await client.call("/api/orbit3/build", body);
    results.push(normalizeBuildResponse(res));
  }
  return results;
}

/* ------------------------------------------------------------------ *
 * 20.4B：世界清理（让 e2e 可重复执行）
 *
 * 20.4A 的并发压测第二轮掉到 88/100 的根因：测试库的世界是**持久
 * 存**的，上一轮搭的塔让本轮「连续可达前缀」能用的目标格变少。
 *
 * 20.4B 的做法（Lead 允许的方案之一）：**只删本次测试自己造的世界
 * 行**，绝不碰别人的世界。删除后下一次 GET /api/orbit3/world 会按
 * 情侣关系重新生成一个干净世界。
 *
 * 只操作本地测试库（--local + --persist-to），绝不 --remote。
 * ------------------------------------------------------------------ */

/**
 * 清空某个世界的全部权威行（世界元信息 / 区块 / 目标版本 / 操作日志
 * / 拆除会话 / 实体）。
 * @param {string} worldId
 * @param {{persistDir?: string}} [options]
 * @returns {{ok:boolean, status:number, detail:string}}
 */
export function clearWorldRows(worldId, { persistDir = TEST_PERSIST_DIR } = {}) {
  if (!worldId) return { ok: false, status: -1, detail: "missing world id" };
  const safe = String(worldId).replace(/'/g, "''");
  const sqlFile = join(tmpdir(), `orbit3-clear-world-${Date.now().toString(36)}.sql`);
  writeFileSync(
    sqlFile,
    [
      `DELETE FROM orbit3_operations WHERE world_id = '${safe}';`,
      `DELETE FROM orbit3_targets WHERE world_id = '${safe}';`,
      `DELETE FROM orbit3_demolition_sessions WHERE world_id = '${safe}';`,
      `DELETE FROM orbit3_chunks WHERE world_id = '${safe}';`,
      `DELETE FROM orbit3_entities WHERE world_id = '${safe}';`,
      `DELETE FROM orbit3_worlds WHERE id = '${safe}';`,
      ""
    ].join("\n"),
    "utf8"
  );
  const run = runWrangler(
    ["d1", "execute", "waimai-db", "--local", "--persist-to", persistDir, "--file", sqlFile],
    { encoding: "utf8", maxBuffer: 16 * 1024 * 1024 }
  );
  const out = `${run.stdout || ""}${run.stderr || ""}`;
  const ok = run.status === 0 && !/database is locked|Error/i.test(out);
  return {
    ok,
    status: run.status,
    detail: ok ? `world ${worldId} 已清空` : out.replace(/\s+/g, " ").slice(0, 300)
  };
}

