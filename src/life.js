import { applyDustAward } from "./build-rules.mjs";
import { canSee, dayKey, planLife, todayPrompt } from "./life-rules.mjs";
import { cleanText, currentAuth, fail, json, newId } from "./session.js";

const NOTICE = "这台浏览器里的心情和草稿不会自动上传。空间里已经写下的日期、动态和相册会显示在这里。";

function rowsOf(result) {
  if (Array.isArray(result)) return result;
  return (result && result.results) || [];
}
function saved(result) {
  return !!(result && result.meta && result.meta.changes === 1);
}
function readObject(text) {
  try {
    const value = JSON.parse(text || "");
    return value && typeof value === "object" && !Array.isArray(value) ? value : {};
  } catch {
    return {};
  }
}
function decodeImage(value) {
  try {
    const match = /^data:image\/(jpeg|png);base64,([A-Za-z0-9+/=]+)$/.exec(String(value || ""));
    if (!match || match[2].length > 140000) return null;
    const bytes = Uint8Array.from(atob(match[2]), (char) => char.charCodeAt(0));
    if (bytes.length < 32 || bytes.length > 90000) return null;
    const jpeg = bytes[0] === 255 && bytes[1] === 216;
    const png = bytes[0] === 137 && bytes[1] === 80;
    if (match[1] === "jpeg" && !jpeg) return null;
    if (match[1] === "png" && !png) return null;
    return { mime: match[1] === "png" ? "image/png" : "image/jpeg", text: match[2] };
  } catch {
    return null;
  }
}
async function memberOf(env, userId) {
  return env.DB.prepare(
    `SELECT m.couple_id, s.name, s.met_on, s.anniversary, s.home_note, s.created_at
     FROM couple_members m JOIN couple_spaces s ON s.id = m.couple_id
     WHERE m.user_id = ?1 AND m.status = 'active' AND s.status = 'active'`
  ).bind(userId).first();
}
async function catalog(env) {
  const places = await env.DB.prepare(
    "SELECT id, name, object_id, summary, sort_order FROM world_life_places ORDER BY sort_order, id"
  ).all();
  const kinds = await env.DB.prepare(
    "SELECT id, place_id, name, scope, status, needs_text, needs_title, summary, sort_order FROM world_life_kinds ORDER BY sort_order, id"
  ).all();
  const prompts = await env.DB.prepare(
    "SELECT id, kind_id, text, sort_order FROM world_life_prompts ORDER BY sort_order, id"
  ).all();
  return { places: rowsOf(places), kinds: rowsOf(kinds), prompts: rowsOf(prompts) };
}
function kindMap(book) {
  return new Map(book.kinds.map((item) => [item.id, item]));
}
async function stateOf(env, coupleId) {
  const row = await env.DB.prepare("SELECT revision FROM couple_life_state WHERE couple_id = ?1").bind(coupleId).first();
  return row ? Number(row.revision) || 0 : 0;
}
async function lock(env, coupleId, revision, now) {
  if (revision === 0) {
    try {
      const inserted = await env.DB.prepare(
        "INSERT INTO couple_life_state (couple_id, revision, updated_at) SELECT ?1, 1, ?2 WHERE NOT EXISTS (SELECT 1 FROM couple_life_state WHERE couple_id = ?1)"
      ).bind(coupleId, now).run();
      if (saved(inserted)) return true;
    } catch (error) {
      if (!/UNIQUE/i.test(String(error && error.message || ""))) throw error;
    }
  }
  const wrote = await env.DB.prepare(
    "UPDATE couple_life_state SET revision = ?1, updated_at = ?2 WHERE couple_id = ?3 AND revision = ?4"
  ).bind(revision + 1, now, coupleId, revision).run();
  return saved(wrote);
}
async function notify(env, coupleId, revision, mailbox) {
  if (!env.ROOMS) return;
  const stub = env.ROOMS.get(env.ROOMS.idFromName(coupleId));
  await stub.fetch("https://orbit-room/life", {
    method: "POST",
    body: JSON.stringify({ type: "life", revision, mailbox: mailbox === true })
  });
}
async function loadRows(env, coupleId) {
  const rows = await env.DB.prepare(
    `SELECT id, author_id, kind_id, place_id, title, body, status, deliver_at, prompt_id, album_id, created_at, updated_at
     FROM couple_life WHERE couple_id = ?1 ORDER BY created_at DESC LIMIT 200`
  ).bind(coupleId).all();
  return rowsOf(rows);
}
function clockOf(space, now) {
  const anniversary = space.anniversary || "";
  const fromDate = /^\d{4}-\d{2}-\d{2}$/.test(anniversary) ? Date.parse(anniversary + "T00:00:00+08:00") : NaN;
  const created = Number(space.createdAt) || 0;
  const days = Number.isFinite(fromDate)
    ? Math.max(0, Math.floor((now - fromDate) / 86400000))
    : created > 0 ? Math.max(0, Math.floor((now - created) / 86400000)) : null;
  return {
    days,
    daysLabel: Number.isFinite(fromDate) ? "相爱天数" : "相伴天数",
    daysSource: Number.isFinite(fromDate) ? "anniversary" : "created",
    metOn: space.metOn || "",
    anniversary,
    createdAt: created
  };
}
function decorOf(space, payload, now) {
  const today = dayKey(now).slice(5);
  const source = /^\d{4}-\d{2}-\d{2}$/.test(space.anniversary || "") ? space.anniversary : (space.metOn || "");
  const mark = /^\d{4}-\d{2}-\d{2}$/.test(source) ? source.slice(5) : "";
  const armed = payload.lifeDecor === true;
  const active = !!(armed && mark && mark === today);
  let reason = "还没有写下纪念日。";
  if (mark) reason = armed ? (active ? "今天是纪念日，装饰可以出现。" : "今天还不是纪念日。") : "纪念日装饰还没有打开。";
  return { armed, active, reason };
}
async function present(env, member, userId, book, message, code) {
  const now = Date.now();
  const coupleId = member.couple_id;
  const kinds = kindMap(book);
  const payloadRow = await env.DB.prepare("SELECT payload FROM couple_settings WHERE couple_id = ?1").bind(coupleId).first();
  const payload = readObject(payloadRow && payloadRow.payload);
  const space = {
    anniversary: member.anniversary || "",
    metOn: member.met_on || "",
    createdAt: Number(member.created_at) || 0
  };
  const stored = await loadRows(env, coupleId);
  const items = stored.filter((row) => {
    const kind = kinds.get(row.kind_id);
    return canSee({
      authorId: row.author_id,
      status: row.status,
      scope: kind ? kind.scope : "shared",
      deliverAt: Number(row.deliver_at) || 0
    }, userId, now);
  }).map((row) => {
    const kind = kinds.get(row.kind_id);
    return {
      id: row.id,
      kindId: row.kind_id,
      placeId: row.place_id,
      title: row.title || "",
      body: row.body || "",
      status: row.status,
      deliverAt: Number(row.deliver_at) || 0,
      promptId: row.prompt_id || "",
      albumId: row.album_id || "",
      scope: kind ? kind.scope : "shared",
      mine: row.author_id === userId,
      createdAt: Number(row.created_at) || 0,
      updatedAt: Number(row.updated_at) || 0
    };
  });
  const albumRows = await env.DB.prepare(
    "SELECT id, author_id, caption, created_at FROM couple_album WHERE couple_id = ?1 ORDER BY created_at DESC LIMIT 12"
  ).bind(coupleId).all();
  const historyRows = await env.DB.prepare(
    "SELECT kind, detail, created_at FROM couple_events WHERE couple_id = ?1 ORDER BY created_at DESC LIMIT 20"
  ).bind(coupleId).all();
  const unreadRow = await env.DB.prepare(
    "SELECT COUNT(*) AS n FROM couple_life WHERE couple_id = ?1 AND author_id != ?2 AND status = 'sent' AND deliver_at <= ?3 AND seen_at = 0"
  ).bind(coupleId, userId, now).first();
  const prompt = todayPrompt(book.prompts.map((item) => ({ id: item.id, kindId: item.kind_id, text: item.text, sort: Number(item.sort_order) || 0 })), now);
  const body = {
    ok: true,
    message: message || "",
    code: code || "OK",
    revision: await stateOf(env, coupleId),
    now,
    notice: NOTICE,
    homeNote: member.home_note || "",
    places: book.places.map((item) => ({ id: item.id, name: item.name, objectId: item.object_id || "", summary: item.summary || "" })),
    kinds: book.kinds.map((item) => ({
      id: item.id,
      placeId: item.place_id,
      name: item.name,
      scope: item.scope,
      status: item.status,
      needsText: Number(item.needs_text) === 1,
      needsTitle: Number(item.needs_title) === 1,
      summary: item.summary || ""
    })),
    prompts: book.prompts.map((item) => ({ id: item.id, kindId: item.kind_id, text: item.text })),
    todayPrompt: prompt ? { id: prompt.id, text: prompt.text } : null,
    clock: clockOf(space, now),
    decor: decorOf(space, payload, now),
    album: rowsOf(albumRows).map((row) => ({
      id: row.id,
      caption: row.caption || "",
      createdAt: Number(row.created_at) || 0,
      mine: row.author_id === userId
    })),
    history: rowsOf(historyRows).map((row) => ({
      kind: row.kind || "",
      detail: row.detail || "",
      createdAt: Number(row.created_at) || 0
    })),
    items,
    unread: Number(unreadRow && unreadRow.n) || 0
  };
  return body;
}
async function insertRow(env, coupleId, authorId, plan, albumId, now) {
  const row = plan.insert;
  await env.DB.prepare(
    `INSERT INTO couple_life
      (id, couple_id, author_id, kind_id, place_id, title, body, status, deliver_at, prompt_id, album_id, seen_at, created_at, updated_at)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, 0, ?12, ?12)`
  ).bind(
    newId("lif"),
    coupleId,
    authorId,
    row.kindId,
    row.placeId,
    row.title || "",
    row.body || "",
    row.status,
    row.deliverAt || 0,
    row.promptId || "",
    albumId || "",
    now
  ).run();
}
async function trimAlbum(env, coupleId) {
  const extra = await env.DB.prepare(
    "SELECT id FROM couple_album WHERE couple_id = ?1 ORDER BY created_at DESC"
  ).bind(coupleId).all();
  for (const row of rowsOf(extra).slice(12)) {
    await env.DB.prepare("DELETE FROM couple_album WHERE id = ?1 AND couple_id = ?2").bind(row.id, coupleId).run();
  }
}
// 第 17.5 阶段：每日打卡 +1 星尘。计数存 couple_builds 的星尘日列，
// 与 farm 收获/制作共用同一套服务端日期判定（applyDustAward）。
// 打卡行本身每日唯一（planLife 的 ALREADY 与唯一约束），计数是第二层防线；
// 计数列不存在的库（17.5 SQL 未执行）静默跳过，绝不影响打卡本身。
async function awardCheckinDust(env, coupleId, actorId, now) {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    let row = null;
    try {
      row = await env.DB.prepare(
        "SELECT revision, dust, dust_day, dust_harvest, dust_craft, dust_checkin FROM couple_builds WHERE couple_id = ?1"
      ).bind(coupleId).first();
    } catch {
      return;
    }
    if (!row) return;
    const result = applyDustAward({
      day: row.dust_day || "",
      harvest: Number(row.dust_harvest) || 0,
      craft: Number(row.dust_craft) || 0,
      checkin: Number(row.dust_checkin) || 0
    }, "checkin", now);
    if (!result.award) return;
    const wrote = await env.DB.prepare(
      `UPDATE couple_builds
       SET dust = ?1, dust_day = ?2, dust_harvest = ?3, dust_craft = ?4, dust_checkin = ?5,
           revision = revision + 1, updated_at = ?6
       WHERE couple_id = ?7 AND revision = ?8`
    ).bind(
      (Number(row.dust) || 0) + result.award,
      result.state.day,
      result.state.harvest,
      result.state.craft,
      result.state.checkin,
      now,
      coupleId,
      Number(row.revision) || 0
    ).run();
    if (!saved(wrote)) continue;
    try {
      await env.DB.prepare(
        `INSERT INTO couple_resource_log
          (id, couple_id, actor_id, kind, resource_id, amount, reason, created_at)
         VALUES (?1, ?2, ?3, 'gain', 'dust', ?4, '打卡', ?5)`
      ).bind(newId("g"), coupleId, actorId, result.award, now).run();
    } catch { /* 流水写不下不影响星尘到账。 */ }
    try {
      if (env.ROOMS) {
        const stub = env.ROOMS.get(env.ROOMS.idFromName(coupleId));
        await stub.fetch("https://orbit-room/build", {
          method: "POST",
          body: JSON.stringify({ type: "build", revision: (Number(row.revision) || 0) + 1 })
        });
      }
    } catch { /* 星尘已经到账，通知失败时刷新仍能看到。 */ }
    return;
  }
}

export async function recordMoment(env, coupleId, authorId, kindId, title, body, now) {
  const kind = await env.DB.prepare("SELECT id, place_id FROM world_life_kinds WHERE id = ?1").bind(kindId).first();
  if (!kind) return false;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const current = await stateOf(env, coupleId);
    if (!await lock(env, coupleId, current, now)) continue;
    await env.DB.prepare(
      `INSERT INTO couple_life
        (id, couple_id, author_id, kind_id, place_id, title, body, status, deliver_at, prompt_id, album_id, seen_at, created_at, updated_at)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, 'open', 0, '', '', 0, ?8, ?8)`
    ).bind(newId("lif"), coupleId, authorId, kindId, kind.place_id, title || "", body || "", now).run();
    try { await notify(env, coupleId, current === 0 ? 1 : current + 1, false); } catch { /* 记录已经写下。 */ }
    return true;
  }
  return false;
}
function prepare(raw) {
  const next = {};
  if (raw.op) next.op = String(raw.op).slice(0, 16);
  if (Number.isInteger(raw.revision)) next.revision = raw.revision;
  if (raw.kindId) next.kindId = cleanText(raw.kindId, 32);
  if (raw.id) next.id = cleanText(raw.id, 80);
  if (raw.promptId) next.promptId = cleanText(raw.promptId, 32);
  if (raw.title != null) next.title = cleanText(raw.title, 80);
  if (raw.body != null) next.body = cleanText(raw.body, 2000);
  if (raw.field) next.field = cleanText(raw.field, 16);
  if (raw.value != null) next.value = cleanText(raw.value, 10);
  if (raw.publish === true) next.publish = true;
  if (raw.on === true) next.on = true;
  if (raw.deliverAt != null && raw.deliverAt !== "") next.deliverAt = raw.deliverAt;
  if (raw.image === true) next.image = true;
  for (const key of ["coupleId", "userId", "authorId", "dust", "bond", "qty", "amount", "balance", "resources", "online", "role", "seen", "day", "today", "createdAt"]) {
    if (raw[key] != null) next[key] = raw[key];
  }
  return next;
}

export async function handleLife(request, env) {
  if (request.method !== "GET" && request.method !== "POST") return fail("不支持的请求", 405, "METHOD");
  try {
    const auth = await currentAuth(request, env);
    if (!auth) return fail("请先登录", 401, "AUTH");
    const member = await memberOf(env, auth.user.id);
    if (!member) return fail("匹配之后才能一起记录", 403, "NOT_MEMBER");
    let book;
    try { book = await catalog(env); } catch { return fail("记录目录还没有写入当前数据库。", 500, "CATALOG"); }
    if (!book.places.length || !book.kinds.length) return fail("记录目录还没有写入当前数据库。", 500, "CATALOG");
    if (request.method === "GET") return json(await present(env, member, auth.user.id, book, "", "OK"));
    const text = await request.text();
    if (text.length > 150000) return fail("内容太长", 400, "LARGE");
    let raw;
    try { raw = JSON.parse(text); } catch { return fail("无法读取", 400, "BAD_JSON"); }
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return fail("无法读取", 400, "BAD_JSON");
    let image = null;
    if (raw.op === "done" && raw.image) {
      image = decodeImage(raw.image);
      if (!image) return fail("画面需要是一张不大的图片。", 400, "IMAGE");
    }
    const op = prepare(raw);
    if (image) op.image = true;
    const now = Date.now();
    const stored = await loadRows(env, member.couple_id);
    const kinds = kindMap(book);
    const plan = planLife(op, {
      actorId: auth.user.id,
      revision: await stateOf(env, member.couple_id),
      space: { anniversary: member.anniversary || "", metOn: member.met_on || "" },
      kinds: book.kinds.map((item) => ({
        id: item.id,
        placeId: item.place_id,
        name: item.name,
        scope: item.scope,
        status: item.status,
        needsText: Number(item.needs_text) === 1,
        needsTitle: Number(item.needs_title) === 1,
        summary: item.summary || ""
      })),
      prompts: book.prompts.map((item) => ({ id: item.id, kindId: item.kind_id, text: item.text, sort: Number(item.sort_order) || 0 })),
      rows: stored.map((row) => ({
        id: row.id,
        authorId: row.author_id,
        kindId: row.kind_id,
        placeId: row.place_id,
        title: row.title,
        body: row.body,
        status: row.status,
        deliverAt: Number(row.deliver_at) || 0,
        scope: kinds.get(row.kind_id) ? kinds.get(row.kind_id).scope : "shared"
      }))
    }, now);
    if (!plan.ok) {
      const status = plan.code === "CONFLICT" ? 409 : 400;
      return fail(plan.message, status, plan.code);
    }
    if (plan.read) {
      await env.DB.prepare(
        "UPDATE couple_life SET seen_at = ?1 WHERE couple_id = ?2 AND author_id != ?3 AND status = 'sent' AND deliver_at <= ?1 AND seen_at = 0"
      ).bind(now, member.couple_id, auth.user.id).run();
      return json(await present(env, member, auth.user.id, book, "", "OK"));
    }
    if (plan.unchanged) return json(await present(env, member, auth.user.id, book, plan.message, plan.code));
    const revision = await stateOf(env, member.couple_id);
    if (!await lock(env, member.couple_id, revision, now)) return fail("记录刚刚有变化，请再看一次。", 409, "CONFLICT");
    try {
      if (plan.insert) {
        let albumId = "";
        if (image && plan.acceptImage) {
          albumId = newId("ph");
          await env.DB.prepare(
            "INSERT INTO couple_album (id, couple_id, author_id, caption, mime, image_text, created_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)"
          ).bind(albumId, member.couple_id, auth.user.id, cleanText(plan.insert.title || plan.insert.body, 80), image.mime, image.text, now).run();
          await trimAlbum(env, member.couple_id);
        }
        await insertRow(env, member.couple_id, auth.user.id, plan, albumId, now);
      }
      if (plan.patch) {
        let albumId = "";
        if (image && plan.acceptImage) {
          albumId = newId("ph");
          await env.DB.prepare(
            "INSERT INTO couple_album (id, couple_id, author_id, caption, mime, image_text, created_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)"
          ).bind(albumId, member.couple_id, auth.user.id, cleanText(plan.patch.body, 80), image.mime, image.text, now).run();
          await trimAlbum(env, member.couple_id);
        }
        if (plan.patch.body != null) {
          await env.DB.prepare(
            "UPDATE couple_life SET status = ?1, body = ?2, album_id = CASE WHEN ?3 = '' THEN album_id ELSE ?3 END, updated_at = ?4 WHERE id = ?5 AND couple_id = ?6"
          ).bind(plan.patch.status, plan.patch.body, albumId, now, plan.patch.id, member.couple_id).run();
        } else {
          await env.DB.prepare(
            "UPDATE couple_life SET status = ?1, updated_at = ?2 WHERE id = ?3 AND couple_id = ?4"
          ).bind(plan.patch.status, now, plan.patch.id, member.couple_id).run();
        }
      }
      if (plan.removeId) {
        await env.DB.prepare(
          "DELETE FROM couple_life WHERE id = ?1 AND couple_id = ?2 AND author_id = ?3 AND status = 'draft'"
        ).bind(plan.removeId, member.couple_id, auth.user.id).run();
      }
      if (plan.decor != null) {
        const current = await env.DB.prepare("SELECT payload FROM couple_settings WHERE couple_id = ?1").bind(member.couple_id).first();
        const payload = readObject(current && current.payload);
        payload.lifeDecor = plan.decor === true;
        await env.DB.prepare(
          "UPDATE couple_settings SET payload = ?1, updated_at = ?2, updated_by = ?3 WHERE couple_id = ?4"
        ).bind(JSON.stringify(payload), now, auth.user.id, member.couple_id).run();
      }
      if (plan.space) {
        await env.DB.prepare(
          `UPDATE couple_spaces SET
             anniversary = COALESCE(?1, anniversary),
             met_on = COALESCE(?2, met_on),
             updated_at = ?3
           WHERE id = ?4 AND status = 'active'`
        ).bind(plan.space.anniversary || null, plan.space.metOn || null, now, member.couple_id).run();
        await env.DB.prepare(
          "INSERT INTO couple_events (id, couple_id, actor_id, kind, detail, created_at) VALUES (?1, ?2, ?3, 'settings', '更新了空间设置', ?4)"
        ).bind(newId("e"), member.couple_id, auth.user.id, now).run();
        member.anniversary = plan.space.anniversary || member.anniversary;
        member.met_on = plan.space.metOn || member.met_on;
      }
    } catch (error) {
      if (/UNIQUE/i.test(String(error && error.message || ""))) {
        return json(await present(env, member, auth.user.id, book, "今天已经记过了。", "ALREADY"));
      }
      throw error;
    }
    if (plan.insert && plan.insert.kindId === "checkin") {
      try { await awardCheckinDust(env, member.couple_id, auth.user.id, now); } catch { /* 打卡已经记下，星尘失败不回滚。 */ }
    }
    if (!plan.silent) {
      try { await notify(env, member.couple_id, revision === 0 ? 1 : revision + 1, plan.notify); } catch { /* 内容已经保存。 */ }
    }
    return json(await present(env, member, auth.user.id, book, plan.message, plan.code));
  } catch (error) {
    console.error("life", String(error && error.message || error).replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[email]"));
    return fail("记录暂时没有写上", 500, "SERVER");
  }
}
