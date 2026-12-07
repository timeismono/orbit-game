import { cleanText, currentAuth, fail } from "./session.js";

const MAPS = { "yard-1": { cols: 16, rows: 10 }, "house-1": { cols: 8, rows: 6 }, "yard-2": { cols: 24, rows: 16 } };
// 第 18.1 阶段：各模板的默认出生点（与模板 slot-a 一致）。
const SPAWNS = { "yard-1": { x: 3, y: 5 }, "house-1": { x: 3, y: 4 }, "yard-2": { x: 3, y: 9 } };
async function homeMapOf(env, coupleId) {
  try {
    const row = await env.DB.prepare("SELECT home_map FROM couple_spaces WHERE id = ?1").bind(coupleId).first();
    return row && row.home_map === "yard-2" ? "yard-2" : "yard-1";
  } catch { return "yard-1"; }
}
const POSES = new Set(["idle", "walk", "run", "sit", "use", "wave", "hug", "hand", "photo"]);
const FACINGS = new Set(["n", "e", "s", "w"]);

async function memberOf(env, userId) {
  return env.DB.prepare(
    `SELECT m.couple_id, COALESCE(NULLIF(m.nick_name, ''), u.nick_name) AS nick_name, u.emoji
     FROM couple_members m
     JOIN couple_spaces s ON s.id = m.couple_id AND s.status = 'active'
     JOIN users u ON u.id = m.user_id
     WHERE m.user_id = ?1 AND m.status = 'active' AND u.status = 'active'`
  ).bind(userId).first();
}

export async function handleLive(request, env) {
  if (!env.ROOMS) return fail("实时房间还没有准备好", 503, "NO_ROOM");
  if (request.headers.get("Upgrade") !== "websocket") return fail("需要实时连接", 426, "UPGRADE");
  const auth = await currentAuth(request, env);
  if (!auth) return fail("请先登录", 401, "AUTH");
  const member = await memberOf(env, auth.user.id);
  if (!member) return fail("匹配之后才能进入同一个世界", 403, "NOT_MEMBER");
  const stub = env.ROOMS.get(env.ROOMS.idFromName(member.couple_id));
  return stub.fetch(request);
}

export class CoupleRoom {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.env = env;
    this.players = new Map();
    this.seq = 0;
    this.coupleId = "";
    this.lastPersist = 0;
    this.hits = new Map();
    ctx.blockConcurrencyWhile(async () => {
      const saved = await ctx.storage.get("room");
      if (!saved) return;
      this.seq = Number(saved.seq) || 0;
      this.coupleId = saved.coupleId || "";
      for (const player of saved.players || []) {
        player.online = false;
        player.events = [];
        this.players.set(player.userId, player);
      }
    });
  }

  live() {
    return this.ctx.getWebSockets().map((ws) => {
      const info = ws.deserializeAttachment() || {};
      return { ws, userId: info.userId || "" };
    }).filter((item) => item.userId);
  }

  send(ws, body) {
    try { ws.send(JSON.stringify(body)); } catch { /* 对方已经断开。 */ }
  }

  broadcast(body, except) {
    for (const item of this.live()) {
      if (item.userId !== except) this.send(item.ws, body);
    }
  }

  async persist(force) {
    const now = Date.now();
    if (!force && now - this.lastPersist < 1500) return;
    this.lastPersist = now;
    const players = [...this.players.values()].map((player) => ({
      userId: player.userId,
      name: player.name,
      emoji: player.emoji,
      mapId: player.mapId,
      x: player.x,
      y: player.y,
      facing: player.facing,
      pose: player.pose,
      clientSeq: player.clientSeq
    }));
    await this.ctx.storage.put("room", { seq: this.seq, coupleId: this.coupleId, players });
  }

  snapshot(userId) {
    const online = new Set(this.live().map((item) => item.userId));
    return {
      type: "snapshot",
      serverSeq: this.seq,
      you: userId,
      players: [...this.players.values()].map((player) => ({
        userId: player.userId,
        name: player.name,
        emoji: player.emoji,
        online: online.has(player.userId),
        mapId: player.mapId,
        x: player.x,
        y: player.y,
        facing: player.facing,
        pose: player.onlinePose && online.has(player.userId) ? player.pose : (player.pose === "sit" ? "sit" : "idle"),
        serverSeq: this.seq
      }))
    };
  }

  async fetch(request) {
    const notice = new URL(request.url).pathname;
    if (request.method === "POST" && notice === "/build") {
      let data = null;
      try { data = await request.json(); } catch { data = null; }
      if (!data || data.type !== "build" || !Number.isInteger(data.revision)) return fail("无法通知", 400, "BAD_BUILD");
      this.seq += 1;
      this.broadcast({ type: "build", revision: data.revision, serverSeq: this.seq });
      return new Response(JSON.stringify({ ok: true }), { headers: { "Content-Type": "application/json; charset=utf-8" } });
    }
    if (request.method === "GET" && notice === "/who") {
      const online = new Set(this.live().map((item) => item.userId));
      const players = [...this.players.values()].map((player) => ({
        userId: player.userId,
        online: online.has(player.userId),
        mapId: player.mapId,
        x: player.x,
        y: player.y
      }));
      return new Response(JSON.stringify({ ok: true, players }), { headers: { "Content-Type": "application/json; charset=utf-8" } });
    }
    if (request.method === "POST" && notice === "/coop") {
      let data = null;
      try { data = await request.json(); } catch { data = null; }
      if (!data || data.type !== "coop" || !Number.isInteger(data.revision)) return fail("无法通知", 400, "BAD_COOP");
      this.seq += 1;
      this.broadcast({ type: "coop", revision: data.revision, serverSeq: this.seq });
      return new Response(JSON.stringify({ ok: true }), { headers: { "Content-Type": "application/json; charset=utf-8" } });
    }
    if (request.method === "POST" && notice === "/life") {
      let data = null;
      try { data = await request.json(); } catch { data = null; }
      if (!data || data.type !== "life" || !Number.isInteger(data.revision)) return fail("无法通知", 400, "BAD_LIFE");
      this.seq += 1;
      this.broadcast({ type: "life", revision: data.revision, mailbox: data.mailbox === true, serverSeq: this.seq });
      return new Response(JSON.stringify({ ok: true }), { headers: { "Content-Type": "application/json; charset=utf-8" } });
    }
    if (request.method === "POST" && notice === "/pet") {
      let data = null;
      try { data = await request.json(); } catch { data = null; }
      if (!data || data.type !== "pet" || !Number.isInteger(data.revision)) return fail("无法通知", 400, "BAD_PET");
      const poses = new Set(["idle", "walk", "sleep", "eat", "wash", "play", "pet", "hold"]);
      const echo = data.echo && poses.has(data.echo.pose) && Number.isFinite(data.echo.until) ? { pose: data.echo.pose, until: data.echo.until } : null;
      this.seq += 1;
      this.broadcast({ type: "pet", revision: data.revision, echo, serverSeq: this.seq });
      return new Response(JSON.stringify({ ok: true }), { headers: { "Content-Type": "application/json; charset=utf-8" } });
    }
    if (request.headers.get("Upgrade") !== "websocket") return fail("需要实时连接", 426, "UPGRADE");
    const auth = await currentAuth(request, this.env);
    if (!auth) return fail("请先登录", 401, "AUTH");
    const member = await memberOf(this.env, auth.user.id);
    if (!member) return fail("匹配之后才能进入同一个世界", 403, "NOT_MEMBER");
    if (this.coupleId && this.coupleId !== member.couple_id) return fail("不能进入别人的世界", 403, "FOREIGN_ROOM");
    if (!this.coupleId) {
      this.coupleId = member.couple_id;
      await this.persist(true);
    }
    const pair = new WebSocketPair();
    const server = pair[1];
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ userId: auth.user.id });
    for (const item of this.live()) {
      if (item.userId === auth.user.id && item.ws !== server) item.ws.close(4001, "replaced");
    }
    const existing = this.players.get(auth.user.id);
    // 第 18.1 阶段：新玩家的默认世界 = 情侣当前模板（home_map），出生点随模板。
    const homeMap = existing ? existing.mapId : await homeMapOf(this.env, member.couple_id);
    const spawn = SPAWNS[homeMap] || SPAWNS["yard-1"];
    const player = existing || {
      userId: auth.user.id,
      mapId: homeMap,
      x: spawn.x,
      y: spawn.y,
      facing: "s",
      pose: "idle",
      clientSeq: 0,
      events: []
    };
    player.name = cleanText(member.nick_name || "", 24) || "未命名";
    player.emoji = cleanText(member.emoji || "🌙", 16) || "🌙";
    player.clientSeq = 0;
    player.events = player.events || [];
    player.events = [];
    player.onlinePose = true;
    this.players.set(auth.user.id, player);
    this.seq += 1;
    this.send(server, this.snapshot(auth.user.id));
    this.broadcast({
      type: "presence",
      serverSeq: this.seq,
      userId: player.userId,
      name: player.name,
      emoji: player.emoji,
      online: true,
      mapId: player.mapId,
      x: player.x,
      y: player.y,
      facing: player.facing,
      pose: player.pose === "sit" ? "sit" : "idle"
    }, auth.user.id);
    return new Response(null, { status: 101, webSocket: pair[0] });
  }

  async webSocketMessage(ws, message) {
    const info = ws.deserializeAttachment() || {};
    const player = this.players.get(info.userId);
    if (!player) return;
    const text = typeof message === "string" ? message : new TextDecoder().decode(message);
    if (text.length > 2000) return;
    let data;
    try { data = JSON.parse(text); } catch { return; }
    if (!data || data.type !== "state" || data.userId || data.coupleId || data.qty != null || data.balance != null || data.items) {
      this.send(ws, { type: "reject", code: "UNTRUSTED" });
      return;
    }
    const now = Date.now();
    const hits = (this.hits.get(player.userId) || []).filter((time) => now - time < 1000);
    if (hits.length > 25) {
      this.hits.set(player.userId, hits);
      return;
    }
    hits.push(now);
    this.hits.set(player.userId, hits);
    const map = MAPS[data.mapId];
    const seq = data.clientSeq;
    if (!map || !Number.isInteger(seq) || seq <= player.clientSeq) return;
    if (!Number.isFinite(data.x) || !Number.isFinite(data.y)) return;
    if (data.x < 0 || data.y < 0 || data.x > map.cols - 1 || data.y > map.rows - 1) {
      this.send(ws, { type: "reject", code: "BOUNDS" });
      return;
    }
    if (!POSES.has(data.pose) || !FACINGS.has(data.facing)) {
      this.send(ws, { type: "reject", code: "POSE" });
      return;
    }
    const eventId = cleanText(data.eventId || "", 64);
    if (eventId && player.events.includes(eventId)) return;
    player.clientSeq = seq;
    if (eventId) player.events = player.events.concat(eventId).slice(-40);
    const changed = player.mapId !== data.mapId || player.pose !== data.pose || player.facing !== data.facing;
    player.mapId = data.mapId;
    player.x = Math.round(data.x * 100) / 100;
    player.y = Math.round(data.y * 100) / 100;
    player.facing = data.facing;
    player.pose = data.pose;
    player.onlinePose = true;
    this.seq += 1;
    this.broadcast({
      type: "state",
      serverSeq: this.seq,
      eventId,
      userId: player.userId,
      name: player.name,
      emoji: player.emoji,
      online: true,
      mapId: player.mapId,
      x: player.x,
      y: player.y,
      facing: player.facing,
      pose: player.pose
    }, player.userId);
    await this.persist(changed);
  }

  async webSocketClose(ws) {
    const info = ws.deserializeAttachment() || {};
    const still = this.live().some((item) => item.userId === info.userId && item.ws !== ws);
    const player = this.players.get(info.userId);
    if (!player || still) return;
    player.onlinePose = false;
    if (player.pose !== "sit") player.pose = "idle";
    this.seq += 1;
    this.broadcast({
      type: "presence",
      serverSeq: this.seq,
      userId: player.userId,
      name: player.name,
      emoji: player.emoji,
      online: false,
      mapId: player.mapId,
      x: player.x,
      y: player.y,
      facing: player.facing,
      pose: player.pose
    });
    await this.persist(true);
  }
}
