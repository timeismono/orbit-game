const FORGED = ["coupleId", "userId", "authorId", "dust", "bond", "qty", "amount", "balance", "resources", "online", "role", "seen", "day", "today", "createdAt"];
const COMPLETABLE = ["wish", "goal", "plan", "thing"];

function empty(partial) {
  return Object.assign({
    ok: false,
    code: "",
    message: "",
    unchanged: false,
    silent: false,
    revision: null,
    insert: null,
    patch: null,
    removeId: "",
    read: false,
    notify: false,
    decor: null,
    space: null,
    acceptImage: false
  }, partial);
}
function deny(code, message) {
  return empty({ ok: false, code, message });
}
function clip(value, max) {
  return String(value == null ? "" : value).replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, max);
}
export function dayKey(now) {
  const shifted = new Date(Number(now) + 8 * 3600 * 1000);
  const y = shifted.getUTCFullYear();
  const m = String(shifted.getUTCMonth() + 1).padStart(2, "0");
  const d = String(shifted.getUTCDate()).padStart(2, "0");
  return y + "-" + m + "-" + d;
}
function validDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || "")) return false;
  const parts = value.split("-").map(Number);
  const time = Date.UTC(parts[0], parts[1] - 1, parts[2]);
  if (!Number.isFinite(time)) return false;
  const back = new Date(time);
  return back.getUTCFullYear() === parts[0] && back.getUTCMonth() === parts[1] - 1 && back.getUTCDate() === parts[2];
}
export function canSee(row, actorId, now) {
  if (!row) return false;
  if (row.scope === "self" || row.status === "draft") return row.authorId === actorId;
  if (row.scope === "couple" && Number(row.deliverAt) > now && row.authorId !== actorId) return false;
  return true;
}
export function adminLifeView(rows) {
  void rows;
  return { items: [], note: "管理员不读取情侣私密内容。" };
}
export function todayPrompt(prompts, now) {
  const list = (prompts || []).filter((item) => item.kindId === "answer").slice().sort((a, b) => (a.sort || 0) - (b.sort || 0) || String(a.id).localeCompare(String(b.id)));
  if (!list.length) return null;
  const parts = dayKey(now).split("-").map(Number);
  const index = Math.floor(Date.UTC(parts[0], parts[1] - 1, parts[2]) / 86400000);
  return list[((index % list.length) + list.length) % list.length];
}
export function linkWish(words, imageReady) {
  if (!String(words || "").trim()) return { ok: false, code: "TEXT", album: false, photo: false };
  return { ok: true, album: imageReady === true, photo: imageReady === true };
}
export function linkTree(confirmed) {
  if (confirmed !== true) return { ok: false, code: "WAIT", wrote: false, photo: false };
  return { ok: true, wrote: true, photo: false };
}
export function linkExpand(changed) {
  if (changed !== true) return { wrote: false, photo: false };
  return { wrote: true, photo: false };
}
function rowById(ctx, id) {
  return (ctx.rows || []).find((item) => item.id === id);
}
function kindById(ctx, id) {
  return (ctx.kinds || []).find((item) => item.id === id);
}
function deliverOf(value, now) {
  if (value == null || value === "" || value === 0) return { ok: true, at: 0 };
  const at = Number(value);
  if (!Number.isFinite(at) || at < 0) return { ok: false };
  const rounded = Math.floor(at);
  if (rounded > now + 400 * 86400000) return { ok: false };
  return { ok: true, at: rounded };
}

export function planLife(op, ctx, now) {
  if (!op || typeof op !== "object" || Array.isArray(op)) return deny("BAD_JSON", "无法读取。");
  for (const key of FORGED) {
    if (op[key] != null) return deny("UNTRUSTED", "关系、身份和日期由服务器决定。");
  }
  const actorId = ctx && ctx.actorId || "";
  if (op.op === "read") return empty({ ok: true, code: "OK", message: "", unchanged: true, silent: true, read: true, revision: ctx.revision });
  if (!Number.isInteger(op.revision) || !ctx || op.revision !== ctx.revision) return deny("CONFLICT", "记录刚刚有变化，请再看一次。");
  const next = ctx.revision + 1;
  if (op.op === "checkin") {
    const today = dayKey(now);
    const existing = (ctx.rows || []).find((item) => item.kindId === "checkin" && item.title === today);
    if (existing) return empty({ ok: true, code: "ALREADY", message: "今天已经打过卡。", unchanged: true, silent: true, revision: ctx.revision });
    return empty({
      ok: true,
      code: "OK",
      message: "今天的打卡写好了。",
      revision: next,
      insert: { kindId: "checkin", placeId: "field", title: today, body: "", status: "open", deliverAt: 0, promptId: "", scope: "shared" }
    });
  }
  if (op.op === "answer") {
    const prompt = todayPrompt(ctx.prompts, now);
    if (!prompt) return deny("CATALOG", "今天的问题还没有写进目录。");
    if (op.promptId !== prompt.id) return deny("PROMPT", "今天的问题以服务器这一题为准。");
    const body = clip(op.body, 2000);
    if (!body) return deny("TEXT", "需要写一点内容。");
    const today = dayKey(now);
    const existing = (ctx.rows || []).find((item) => item.kindId === "answer" && item.authorId === actorId && item.title === today);
    if (existing) return empty({ ok: true, code: "ALREADY", message: "今天已经答过。", unchanged: true, silent: true, revision: ctx.revision });
    return empty({
      ok: true,
      code: "OK",
      message: "回答写进纪念公园了。",
      revision: next,
      insert: { kindId: "answer", placeId: "field", title: today, body, status: "open", deliverAt: 0, promptId: prompt.id, scope: "shared" }
    });
  }
  if (op.op === "decor") {
    const space = ctx.space || {};
    if (!space.anniversary && !space.metOn) return deny("DATE", "先写下纪念日或相识日。");
    const on = op.on === true;
    return empty({
      ok: true,
      code: "OK",
      message: on ? "纪念日装饰已打开。只有到了那一天才会出现。" : "纪念日装饰已关上。",
      revision: next,
      decor: on
    });
  }
  if (op.op === "date") {
    const field = op.field === "anniversary" || op.field === "metOn" ? op.field : "";
    if (!field) return deny("DATE", "日期格式不正确。");
    const value = clip(op.value, 10);
    if (!validDate(value)) return deny("DATE", "日期格式不正确。");
    if (field === "metOn" && value > dayKey(now)) return deny("DATE", "相识日期不能晚于今天。");
    const space = {};
    space[field] = value;
    return empty({ ok: true, code: "OK", message: "日期写在原来的空间里。", revision: next, space });
  }
  if (op.op === "remove") {
    const row = rowById(ctx, op.id);
    if (!row || row.authorId !== actorId || row.status !== "draft") return deny("DENY", "只能收回自己还没寄出的草稿。");
    return empty({ ok: true, code: "OK", message: "草稿已收回。", silent: true, revision: next, removeId: row.id });
  }
  if (op.op === "send") {
    const row = rowById(ctx, op.id);
    if (!row) return deny("MISSING", "没有这封草稿。");
    if (row.authorId !== actorId) return deny("DENY", "这封草稿只有写下的人能寄出。");
    if (row.status !== "draft") return deny("STATE", "这封已经不在草稿里。");
    const kind = kindById(ctx, row.kindId);
    if (!kind || kind.scope !== "couple") return deny("STATE", "这一项不用寄出。");
    const deliverAt = Number(row.deliverAt) || 0;
    const notify = !(deliverAt > now);
    return empty({
      ok: true,
      code: "OK",
      message: notify ? "已经寄出。对方的信箱会收到提醒。" : "已经设好时间。到了之后，对方打开记录或回到页面时会看到。现在没有后台定时投递。",
      revision: next,
      notify,
      patch: { id: row.id, status: "sent" }
    });
  }
  if (op.op === "done") {
    const row = rowById(ctx, op.id);
    if (!row) return deny("MISSING", "没有这项愿望。");
    if (row.status !== "open" || !COMPLETABLE.includes(row.kindId)) return deny("STATE", "这一项现在不能完成。");
    const body = clip(op.body, 2000);
    if (!body) return deny("TEXT", "完成时要留下一句感言。");
    const acceptImage = op.image === true;
    return empty({
      ok: true,
      code: "OK",
      message: acceptImage ? "记下了，照片会进同一本相册。" : "记下了。没有附上照片。",
      revision: next,
      acceptImage,
      patch: { id: row.id, status: "done", body }
    });
  }
  if (op.op !== "add") return deny("UNKNOWN", "没有这个记录操作。");
  const kind = kindById(ctx, op.kindId);
  if (!kind) return deny("UNKNOWN", "没有这种记录。");
  if (kind.status !== "open") return deny("LATER", kind.summary || "这个入口还没有开放。");
  if (kind.id === "checkin" || kind.id === "answer") return deny("UNKNOWN", "这一项有自己的按钮。");
  let title = clip(op.title, 80);
  const body = clip(op.body, 2000);
  if (kind.needsTitle && !title) return deny("TITLE", "需要一个标题。");
  if (kind.needsText && !body) return deny("TEXT", "需要写一点内容。");
  let promptId = "";
  if (kind.id === "thing") {
    const prompt = (ctx.prompts || []).find((item) => item.id === op.promptId && item.kindId === "thing");
    if (!prompt) return deny("PROMPT", "先从清单里选一件。");
    promptId = prompt.id;
    if (!title) title = clip(prompt.text, 80);
  }
  const timing = deliverOf(op.deliverAt, now);
  if (!timing.ok) return deny("TIME", "时间不正确。");
  let deliverAt = 0;
  if (timing.at > 0 && (kind.scope === "couple" || kind.id === "date")) deliverAt = timing.at;
  else if (timing.at > now) return deny("TIME", "这一项不能定时隐藏。");
  if (kind.id === "capsule" && !(deliverAt > now)) return deny("TIME", "时间胶囊要选一个以后的时间。");
  const status = kind.scope === "couple" ? (op.publish === true ? "sent" : "draft") : "open";
  const notify = status === "sent" && !(deliverAt > now);
  let message = "已经写进同一本记录。";
  if (status === "draft") message = "草稿只在你这里。对方还看不到。";
  else if (status === "sent" && notify) message = "已经寄出。对方的信箱会收到提醒。";
  else if (status === "sent") message = "已经设好时间。到了之后，对方打开记录或回到页面时会看到。现在没有后台定时投递。";
  return empty({
    ok: true,
    code: "OK",
    message,
    silent: status === "draft",
    revision: next,
    notify,
    insert: { kindId: kind.id, placeId: kind.placeId, title, body, status, deliverAt, promptId, scope: kind.scope }
  });
}
