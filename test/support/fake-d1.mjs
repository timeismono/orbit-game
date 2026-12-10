// ============================================================
// ORBIT 3.0 · 20.4A · 共享的「内存假 D1」
// ------------------------------------------------------------
// 服务端权威世界（orbit3_worlds / orbit3_chunks / orbit3_entities /
// orbit3_operations / orbit3_targets / orbit3_demolition_sessions）
// 的离线替身：够用即可，但必须**忠实模拟 SQLite / D1 的关键语义**：
//
//   * `.first()` 返回**单行对象**（不是 {results:[]}）—— D1 语义；
//   * 数值比较忽略「字符串 vs 数字」的类型差异（SQLite 语义），
//     否则 revision 存成 "0" 与 0 比较会失败，乐观锁永远不成立；
//   * `INSERT ... ON CONFLICT(...) DO UPDATE SET ... WHERE <table>.<col> = ?N`
//     支持**条件更新**（条件不满足 → changes=0）—— 这是逐格 / 逐区块 CAS
//     的基础；
//   * `revision = <table>.revision + 1` 这类**表限定自增**表达式；
//   * hooks 可以在写库**之前**注入「另一个客户端」的写入，用来复现真实并发；
//   * hooks.failChunkWrite 可以注入**写库失败**（静默 changes=0 / 抛错），
//     用来验证「持久化失败绝不能返回虚假成功」。
//
// 用法：
//   import { createFakeD1, makeFakeEnv, fakeRequest, readJson }
//     from "./support/fake-d1.mjs";
//   const { env, tables, hooks } = makeFakeEnv({ coupleId: "c1" });
//   const res = await readJson(await handler(
//     fakeRequest("/api/orbit3/world", { cookie: "wm_sid=tok" }), env,
//     { path: "/api/orbit3/world", method: "GET" }));
// ============================================================

import { sha256Hex } from "../../src/session.js";

/** 假登录令牌（cookie: wm_sid=tok）与其 sha256（sessions.token_hash）。 */
export const FAKE_AUTH_TOKEN = "tok";
export const FAKE_TOKEN_HASH = await sha256Hex(FAKE_AUTH_TOKEN);

/** 各表的主键（用于 UPSERT / ON CONFLICT 判定）。 */
export const FAKE_TABLE_KEYS = {
  orbit3_worlds: ["id"],
  orbit3_chunks: ["world_id", "cx", "cy", "cz"],
  orbit3_entities: ["world_id", "entity_id"],
  orbit3_operations: ["world_id", "operation_id"],
  orbit3_targets: ["world_id", "cell_key"],
  orbit3_demolition_sessions: ["id"],
  couple_members: ["id"],
  couple_spaces: ["id"],
  sessions: ["id"],
  users: ["id"]
};

/** 当前毫秒时间戳。 */
export function nowMs() {
  return Date.now();
}

/**
 * 创建一个内存假 D1。
 *
 * @param {object} [seed] 初始数据
 * @param {object} [seed.user] 登录用户行（默认 {id:"u1",email:"a@b.c",nick_name:"A",status:"active"}）
 * @param {string} [seed.coupleId] 若给定，则自动建一对「active」情侣关系（该用户是成员）
 * @param {Array}  [seed.worlds] orbit3_worlds 初始行
 * @param {Array}  [seed.chunks] orbit3_chunks 初始行
 * @param {Array}  [seed.entities] orbit3_entities 初始行
 * @param {Array}  [seed.operations] orbit3_operations 初始行
 * @param {Array}  [seed.targets] orbit3_targets 初始行
 * @param {Array}  [seed.sessions] orbit3_demolition_sessions 初始行
 * @param {Array}  [seed.userSessions] sessions 初始行（登录令牌）
 * @returns {{db: object, tables: object, hooks: object}}
 *   db —— 可直接挂到 `env.DB`；tables —— 各表的可变数组（测试可直接改）；
 *   hooks —— 并发 / 失败注入钩子。
 */
export function createFakeD1(seed = {}) {
  const tables = {
    users: [],
    sessions: [],
    couple_members: [],
    couple_spaces: [],
    orbit3_worlds: [],
    orbit3_chunks: [],
    orbit3_entities: [],
    orbit3_operations: [],
    orbit3_targets: [],
    orbit3_demolition_sessions: []
  };
  const push = (table, row) => {
    const list = tables[table];
    const keys = FAKE_TABLE_KEYS[table] || ["id"];
    const idx = list.findIndex((r) => keys.every((k) => r[k] === row[k]));
    if (idx >= 0) list[idx] = row;
    else list.push(row);
    return row;
  };

  // ---- INSERT ----
  function doInsert(s, args) {
    const m = /^INSERT INTO (\w+) \(([^)]*)\) VALUES \(([^)]*)\)/.exec(s);
    if (!m) return { meta: { changes: 0 } };
    const table = m[1];
    const cols = m[2].split(",").map((c) => c.trim());
    const items = m[3].split(",").map((v) => v.trim());
    const row = {};
    cols.forEach((c, i) => {
      const item = items[i];
      if (item === undefined) { row[c] = null; return; }
      const ph = /^\?(\d+)$/.exec(item);
      if (ph) { row[c] = args[Number(ph[1]) - 1]; return; }
      const lit = /^'([^']*)'$/.exec(item);
      if (lit) { row[c] = lit[1]; return; }
      row[c] = item === "NULL" ? null : item;
    });
    if (!tables[table]) tables[table] = [];
    const keys = FAKE_TABLE_KEYS[table] || ["id"];
    const existingIdx = tables[table].findIndex((r) => keys.every((k) => r[k] === row[k]));
    if (/ON CONFLICT\([^)]*\) DO NOTHING/.test(s)) {
      if (existingIdx >= 0) return { meta: { changes: 0 } };
      tables[table].push(row);
      return { meta: { changes: 1 } };
    }
    if (/DO UPDATE SET/.test(s)) {
      // 支持 `ON CONFLICT(...) DO UPDATE SET ... WHERE <table>.<col> = ?N`
      // —— 这是**逐格 / 逐区块 CAS** 的条件：不满足就不更新（changes=0）。
      const dm = /DO UPDATE SET (.+?)(?:\s+WHERE\s+(.+))?$/s.exec(s);
      const setPart = dm[1];
      const wherePart = dm[2] || null;
      const pairs = setPart.split(",").map((p) => p.trim()).filter(Boolean);
      const target = existingIdx >= 0 ? tables[table][existingIdx] : null;
      if (!target) { tables[table].push(row); return { meta: { changes: 1 } }; }
      // CAS 条件（基于**旧值**判断）
      if (wherePart) {
        const wconds = wherePart.split(" AND ").map((c) => c.trim()).filter(Boolean);
        if (!wconds.every((c) => evalCondition(target, c, args, null))) {
          return { meta: { changes: 0 } };
        }
      }
      for (const pair of pairs) {
        const pm = /^(\w+)\s*=\s*excluded\.(\w+)$/.exec(pair);
        // excluded.<col> = 本次插入该列的值（可能是占位符，也可能是字面量）
        if (pm) { target[pm[1]] = row[pm[2]]; continue; }
        // revision = orbit3_chunks.revision + 1（带表限定名的自增）
        const inc = /^(\w+)\s*=\s*(\w+)\.(\w+)\s*\+\s*1$/.exec(pair);
        if (inc) { target[inc[1]] = Number(target[inc[3]] || 0) + 1; continue; }
      }
      return { meta: { changes: 1 } };
    }
    if (existingIdx >= 0) tables[table][existingIdx] = row;
    else tables[table].push(row);
    return { meta: { changes: 1 } };
  }

  // ---- SELECT ----
  /** SQLite 语义：数值列与数值比较时忽略字符串/数字类型差异。 */
  function sameValue(a, b) {
    if (a === b) return true;
    if (a === null || a === undefined || b === null || b === undefined) return false;
    if (typeof a === "number" || typeof b === "number") return Number(a) === Number(b);
    return String(a) === String(b);
  }
  function evalCondition(row, cond, args, joined) {
    let m = /^(\w+)\.(\w+)\s*=\s*\?(\d+)$/.exec(cond);
    if (m) {
      const value = args[Number(m[3]) - 1];
      if (joined && m[1] === "s") return sameValue(joined.space[m[2]], value);
      if (joined && m[1] === "m") return sameValue(joined.member[m[2]], value);
      return sameValue(row[m[2]], value);
    }
    m = /^(\w+)\.(\w+)\s*=\s*'([^']*)'$/.exec(cond);
    if (m) {
      if (joined && m[1] === "s") return sameValue(joined.space[m[2]], m[3]);
      if (joined && m[1] === "m") return sameValue(joined.member[m[2]], m[3]);
      return sameValue(row[m[2]], m[3]);
    }
    m = /^(\w+)\s*=\s*\?(\d+)$/.exec(cond);
    if (m) return sameValue(row[m[1]], args[Number(m[2]) - 1]);
    m = /^(\w+)\s*=\s*'([^']*)'$/.exec(cond);
    if (m) return sameValue(row[m[1]], m[2]);
    // 数字字面量（例如 revoked_at = 0）
    m = /^(\w+)\s*=\s*(-?\d+(?:\.\d+)?)$/.exec(cond);
    if (m) return sameValue(row[m[1]], Number(m[2]));
    // IS NULL / IS NOT NULL
    m = /^(\w+)\s+IS NOT NULL$/.exec(cond);
    if (m) return row[m[1]] !== null && row[m[1]] !== undefined;
    m = /^(\w+)\s+IS NULL$/.exec(cond);
    if (m) return row[m[1]] === null || row[m[1]] === undefined;
    m = /^(\w+)\s*>=\s*\?(\d+)$/.exec(cond);
    if (m) return Number(row[m[1]] || 0) >= Number(args[Number(m[2]) - 1]);
    m = /^(\w+)\s*>\s*\?(\d+)$/.exec(cond);
    if (m) return Number(row[m[1]] || 0) > Number(args[Number(m[2]) - 1]);
    // ⚠️ 少了 < / <= 会让「不认识的条件」走到最后一行 return true ——
    // 那等于「条件恒成立」，DELETE 就会把整张表删光
    // （20.4B 实测：orbit3_operations 记录完就被 maybePruneOperations 清空）。
    m = /^(\w+)\s*<=\s*\?(\d+)$/.exec(cond);
    if (m) return Number(row[m[1]] || 0) <= Number(args[Number(m[2]) - 1]);
    m = /^(\w+)\s*<\s*\?(\d+)$/.exec(cond);
    if (m) return Number(row[m[1]] || 0) < Number(args[Number(m[2]) - 1]);
    m = /^(\w+)\s*!=\s*\?(\d+)$/.exec(cond);
    if (m) return !sameValue(row[m[1]], args[Number(m[2]) - 1]);
    m = /^(\w+)\s*<>\s*\?(\d+)$/.exec(cond);
    if (m) return !sameValue(row[m[1]], args[Number(m[2]) - 1]);
    m = /^(\w+)\s*IN\s*\(([^)]*)\)$/.exec(cond);
    if (m) {
      const wanted = m[2].split(",").map((v) => {
        const ph = /^\?(\d+)$/.exec(v.trim());
        return ph ? args[Number(ph[1]) - 1] : v.trim().replace(/^'|'$/g, "");
      });
      return wanted.includes(row[m[1]]);
    }
    return true;
  }

  function doSelect(s, args) {
    const countMatch = /^SELECT COUNT\(\*\) AS n FROM (\w+)/.exec(s);
    if (countMatch) {
      const table = countMatch[1];
      const wherePart = /WHERE (.+?)(?: ORDER BY|$)/.exec(s);
      const conds = wherePart ? wherePart[1].split(" AND ").map((c) => c.trim()) : [];
      const rows = (tables[table] || []).filter((r) => conds.every((c) => evalCondition(r, c, args, null)));
      return { results: [{ n: rows.length }] };
    }
    const fromIdx = s.indexOf(" FROM ");
    if (fromIdx < 0) return { results: [] };
    const projection = s.slice("SELECT ".length, fromIdx).trim();
    const rest = s.slice(fromIdx + " FROM ".length);
    const tableMatch = /^(\w+)/.exec(rest);
    if (!tableMatch) return { results: [] };
    const table = tableMatch[1];
    const joinMatch = /JOIN (\w+) AS (\w+) ON \w+\.(\w+) = \w+\.(\w+)/.exec(rest);
    const whereMatch = /WHERE (.+?)(?: ORDER BY|$)/.exec(s);
    const conds = whereMatch ? whereMatch[1].split(" AND ").map((c) => c.trim()) : [];
    let rows = [];
    if (joinMatch) {
      const spaceTable = joinMatch[1];
      for (const member of tables[table] || []) {
        const space = (tables[spaceTable] || []).find((sp) => sp.id === member.couple_id);
        if (!space) continue;
        if (!conds.every((c) => evalCondition(member, c, args, { member, space }))) continue;
        rows.push({ ...member, __space: space });
      }
    } else {
      rows = (tables[table] || []).filter((r) => conds.every((c) => evalCondition(r, c, args, null)));
    }
    const orderMatch = /ORDER BY (.+?)(?: LIMIT|$)/.exec(s);
    if (orderMatch) {
      const key = orderMatch[1].split(",")[0].trim().split(".").pop();
      rows = rows.slice().sort((a, b) => (Number(a[key] || 0) - Number(b[key] || 0)));
    }
    const limitMatch = /LIMIT (\d+)/.exec(s);
    if (limitMatch) rows = rows.slice(0, Number(limitMatch[1]));
    if (projection === "*") {
      return { results: rows.map((r) => {
        const copy = { ...r };
        delete copy.__space;
        return copy;
      }) };
    }
    const fields = projection.split(",").map((f) => f.trim());
    const out = rows.map((r) => {
      const o = {};
      for (const f of fields) {
        const aliasMatch = /^(\w+)\.(\w+) AS (\w+)$/.exec(f);
        if (aliasMatch) {
          const src = aliasMatch[1] === "s" ? r.__space : r;
          o[aliasMatch[3]] = src ? src[aliasMatch[2]] : undefined;
          continue;
        }
        const col = f.split(".").pop();
        o[col] = r[col];
      }
      return o;
    });
    return { results: out };
  }

  // ---- UPDATE ----
  function doUpdate(s, args) {
    const m = /^UPDATE (\w+) SET (.+?) WHERE (.+)$/.exec(s);
    if (!m) return { meta: { changes: 0 } };
    const table = m[1];
    const setPart = m[2];
    const wherePart = m[3];
    const conds = wherePart.split(" AND ").map((c) => c.trim()).filter((c) => c && !/^(ORDER|LIMIT)/i.test(c));
    const rows = tables[table] || [];
    let changes = 0;
    for (const row of rows) {
      if (!conds.every((c) => evalCondition(row, c, args, null))) continue;
      const incMatch = /^revision = revision \+ 1$/.exec(setPart);
      if (incMatch) {
        row.revision = Number(row.revision || 0) + 1;
        changes += 1;
        continue;
      }
      const pairs = setPart.split(",").map((p) => p.trim());
      for (const pair of pairs) {
        const inc = /^(\w+)\s*=\s*(\w+)\s*\+\s*1$/.exec(pair);
        if (inc) { row[inc[1]] = Number(row[inc[2]] || 0) + 1; continue; }
        // 带表限定名的自增：revision = orbit3_chunks.revision + 1
        const qinc = /^(\w+)\s*=\s*(\w+)\.(\w+)\s*\+\s*1$/.exec(pair);
        if (qinc) { row[qinc[1]] = Number(row[qinc[3]] || 0) + 1; continue; }
        const pm = /^(\w+)\s*=\s*\?(\d+)$/.exec(pair);
        if (pm) { row[pm[1]] = args[Number(pm[2]) - 1]; continue; }
        const lit = /^(\w+)\s*=\s*'([^']*)'$/.exec(pair);
        if (lit) { row[lit[1]] = lit[2]; continue; }
      }
      changes += 1;
    }
    return { meta: { changes } };
  }

  function doDelete(s, args) {
    const m = /^DELETE FROM (\w+) WHERE (.+)$/.exec(s);
    if (!m) return { meta: { changes: 0 } };
    const table = m[1];
    const conds = m[2].split(" AND ").map((c) => c.trim());
    const before = tables[table].length;
    tables[table] = tables[table].filter((r) => !conds.every((c) => evalCondition(r, c, args, null)));
    return { meta: { changes: before - tables[table].length } };
  }

  // ---- 并发 / 失败注入钩子 ----
  const hooks = {
    /** 在写区块**之前**注入「另一个客户端改了同一区块的另一格」：(tables, args) => void */
    onBeforeChunkWrite: null,
    /** 在写目标版本**之前**注入「另一个客户端改了同一格」：(tables, args) => void */
    onBeforeTargetWrite: null,
    /**
     * 写失败注入（持续生效，不自动摘除）：
     *   "changes0" —— 写入静默失败（影响行数 0，但没有任何异常）
     *   "throw"    —— 直接抛错
     */
    failChunkWrite: null
  };

  function exec(sql, args) {
    const s = String(sql).replace(/\s+/g, " ").trim();
    // ---- 并发模拟钩子 ----
    // 在真正写库**之前**注入「另一个客户端」的写入，用来复现真实并发：
    //   * onBeforeChunkWrite  ：别的客户端改了同一区块的另一格（区块 revision +1）
    //   * onBeforeTargetWrite ：别的客户端改了同一格（target revision +1）
    // 钩子只注入一次（注入后自动摘除），避免递归。
    if (hooks.onBeforeChunkWrite && /^INSERT INTO orbit3_chunks/.test(s)) {
      const fn = hooks.onBeforeChunkWrite;
      hooks.onBeforeChunkWrite = null;
      fn(tables, args);
    }
    if (hooks.onBeforeTargetWrite && /^INSERT INTO orbit3_targets/.test(s)) {
      const fn = hooks.onBeforeTargetWrite;
      hooks.onBeforeTargetWrite = null;
      fn(tables, args);
    }
    // ---- 持久化失败注入（规格 §18-19：写库失败绝不能返回虚假成功）----
    if (hooks.failChunkWrite && /^INSERT INTO orbit3_chunks/.test(s)) {
      if (hooks.failChunkWrite === "throw") {
        throw new Error("simulated D1 chunk write failure");
      }
      // "changes0"：写入静默失败（影响行数 0，无异常）
      if (process.env.ORBIT_DEBUG_SQL) {
        console.log("[sql] chunk write injected failure (changes0)");
      }
      return { meta: { changes: 0 }, results: [] };
    }
    let res;
    if (/^INSERT INTO/.test(s)) res = doInsert(s, args);
    else if (/^SELECT/.test(s)) res = doSelect(s, args);
    else if (/^UPDATE/.test(s)) res = doUpdate(s, args);
    else if (/^DELETE FROM/.test(s)) res = doDelete(s, args);
    else res = { meta: { changes: 0 }, results: [] };
    if (process.env.ORBIT_DEBUG_SQL) {
      console.log("[sql]", s, "|args=", JSON.stringify(args), "|res=", JSON.stringify(res));
    }
    return res;
  }

  const db = {
    prepare(sql) {
      const bound = {
        __sql: sql,
        __args: [],
        bind(...args) {
          return {
            __sql: sql,
            __args: args,
            first: async () => {
              const r = await exec(sql, args);
              return r.results && r.results.length ? r.results[0] : null;
            },
            all: async () => exec(sql, args),
            run: async () => exec(sql, args)
          };
        },
        first: async () => {
          const r = await exec(sql, []);
          return r.results && r.results.length ? r.results[0] : null;
        },
        all: async () => exec(sql, []),
        run: async () => exec(sql, [])
      };
      return bound;
    },
    async batch(stmts) {
      const out = [];
      for (const st of stmts) out.push(await st.run());
      return out;
    }
  };

  // ---- 初始数据 ----
  const user = seed.user || { id: "u1", email: "a@b.c", nick_name: "A", status: "active" };
  tables.users.push(user);
  if (seed.userSessions !== false) {
    tables.sessions.push({
      id: "s1",
      user_id: user.id,
      token_hash: FAKE_TOKEN_HASH,
      expires_at: nowMs() + 3600000,
      revoked_at: 0,
      last_seen_at: nowMs()
    });
  }
  if (seed.coupleId) {
    tables.couple_spaces.push({ id: seed.coupleId, status: "active", name: "space" });
    tables.couple_members.push({
      id: "m1", couple_id: seed.coupleId, user_id: user.id, status: "active", joined_at: 1
    });
  }
  for (const row of seed.worlds || []) tables.orbit3_worlds.push(row);
  for (const row of seed.chunks || []) tables.orbit3_chunks.push(row);
  for (const row of seed.entities || []) tables.orbit3_entities.push(row);
  for (const row of seed.operations || []) tables.orbit3_operations.push(row);
  for (const row of seed.targets || []) tables.orbit3_targets.push(row);
  for (const row of seed.demolitionSessions || []) tables.orbit3_demolition_sessions.push(row);

  return { db, tables, hooks };
}

/**
 * 造一个带假 D1 的 env。
 *
 * @param {object} [seed] 见 {@link createFakeD1}；额外支持
 *   `devWorld: true` → env.ORBIT3_DEV_WORLD = "1"（开放 dev-/local- 共享开发世界）
 * @returns {{env: object, tables: object, db: object, hooks: object}}
 */
export function makeFakeEnv(seed = {}) {
  const { db, tables, hooks } = createFakeD1(seed);
  const env = { DB: db };
  if (seed.devWorld) env.ORBIT3_DEV_WORLD = "1";
  return { env, tables, db, hooks };
}

/**
 * 造一个 Request（离线调用服务端处理器用）。
 * @param {string} path 例如 "/api/orbit3/world?worldId=couple-c1"
 * @param {object} [opts]
 * @param {string} [opts.method="GET"]
 * @param {object|null} [opts.body=null] JSON 请求体
 * @param {string} [opts.cookie="wm_sid=tok"]
 */
export function fakeRequest(path, { method = "GET", body = null, cookie = "wm_sid=tok" } = {}) {
  const headers = {};
  if (cookie) headers.cookie = cookie;
  if (body !== null) headers["content-type"] = "application/json";
  return new Request("http://127.0.0.1:8787" + path, {
    method,
    headers,
    body: body === null ? undefined : JSON.stringify(body)
  });
}

/** 安全地读 JSON 响应体（失败返回 null）。 */
export async function readJson(res) {
  try { return await res.json(); } catch { return null; }
}
