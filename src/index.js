import page from "./page.html";
import home from "./home.html";
import homeMobile from "./home-mobile.html";
import couplePage from "./couple.html";
import profilePage from "./profile.html";
import adminPage from "./admin.html";
import { renderWorldPage, renderInspectPage } from "./engine3d/ui/index.mjs";
import engineGameBundle from "./engine3d/dist/game.js";
import engineInspectBundle from "./engine3d/dist/inspect.js";
import { handleCouple } from "./couple.js";
import { handleAdmin } from "./admin.js";
import { handleWorld } from "./world.js";
import { handleBuild } from "./build.js";
import { handleFarm } from "./farm.js";
import { handlePet } from "./pet.js";
import { handleCoop } from "./coop.js";
import { handleLife } from "./life.js";
// 20.3B：3D 体素世界服务端权威接口
import { handleOrbit3Request } from "./orbit3-api.mjs";
// 20.4B：三维世界的实时房间（WebSocket，canonical 路径 /api/world/ws）
import { handleWorldRoom } from "./world-room.js";
import petAtlas from "./pet-atlas.png";
import terrainAlbedo from "./engine3d/assets/terrain-v2/atlas/terrain_albedo.png";
import terrainNormal from "./engine3d/assets/terrain-v2/atlas/terrain_normal.png";
import terrainRoughness from "./engine3d/assets/terrain-v2/atlas/terrain_roughness.png";
// 20.3A rev3：Worker 只打包「在用」的九件模型（男孩/女孩/猫的
// V2 三档 LOD）。V1 三件与 20.2C 高模减面版 v2dec 六件保留在
// src/assets3d/ 仓库内作对照归档，但不再 import —— 未被 import
// 的文件不会进入上传包（实测：去掉 v2dec 六件后 Total Upload
// 由 53,591 KiB 降到 41,693 KiB）。生产包体积因此从
// ~42 MB 降到 ~17 MB，为后续新增角色/道具留出余量。
import charBoyV2Glb from "./assets3d/char-boy-v2.glb";
import charBoyV2Lod1Glb from "./assets3d/char-boy-v2-lod1.glb";
import charBoyV2Lod2Glb from "./assets3d/char-boy-v2-lod2.glb";
import charGirlV2Glb from "./assets3d/char-girl-v2.glb";
import charGirlV2Lod1Glb from "./assets3d/char-girl-v2-lod1.glb";
import charGirlV2Lod2Glb from "./assets3d/char-girl-v2-lod2.glb";
import petCatV2Glb from "./assets3d/pet-cat-v2.glb";
import petCatV2Lod1Glb from "./assets3d/pet-cat-v2-lod1.glb";
import petCatV2Lod2Glb from "./assets3d/pet-cat-v2-lod2.glb";


import { handleLive } from "./room.js";
import { localLogin, localLogout, localMe, localRegister } from "./local-auth.js";
import { handleProfile } from "./profile.js";
import {
  ITERATIONS, b64encode, clientIp, fail, json, localAuthEnabled, normalizeEmail, pbkdf2Hash,
  safeEqual, sha256Hex, validEmail
} from "./session.js";

const ORIGIN = "https://waimai-web.pages.dev";
const RESET_TTL_MS = 20 * 60 * 1000;
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
// 1×1 透明 PNG（占位 favicon，避免 /favicon.ico 404）
const FAVICON_PNG = Uint8Array.from(
  atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="),
  (c) => c.charCodeAt(0)
);

const SECURITY = [
  ["X-Content-Type-Options", "nosniff"],
  ["X-Frame-Options", "SAMEORIGIN"],
  ["Referrer-Policy", "strict-origin-when-cross-origin"],
  ["Permissions-Policy", "geolocation=(), microphone=(), camera=(), payment=()"],
  ["Cross-Origin-Opener-Policy", "same-origin"],
  ["Strict-Transport-Security", "max-age=31536000; includeSubDomains"],
  ["Content-Security-Policy", "default-src 'self'; script-src 'self' 'unsafe-inline' https://static.cloudflareinsights.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'self'"],
  ["Cache-Control", "no-store"]
];

async function readJson(request) {
  const text = await request.text();
  if (text.length > 65536) return { error: fail("请求体过大", 413, "BODY_TOO_LARGE") };
  try {
    const body = text ? JSON.parse(text) : {};
    return { body, raw: text };
  } catch {
    return { error: fail("请求体不是合法 JSON", 400, "BAD_JSON") };
  }
}
async function tooMany(env, scope, limit, windowMs) {
  const row = await env.DB.prepare(
    "SELECT COUNT(*) AS n FROM auth_attempts WHERE scope = ?1 AND created_at > ?2"
  ).bind(scope, Date.now() - windowMs).first();
  return Number(row && row.n) >= limit;
}
async function markAttempt(env, scope) {
  await env.DB.prepare("INSERT INTO auth_attempts (scope, created_at) VALUES (?1, ?2)")
    .bind(scope, Date.now()).run();
}
async function sweepAttempts(env) {
  if (Math.random() > 0.08) return;
  await env.DB.prepare("DELETE FROM auth_attempts WHERE created_at < ?1")
    .bind(Date.now() - 24 * 60 * 60 * 1000).run();
}
const HOME_CSP = "default-src 'self'; script-src 'self' 'unsafe-inline' https://static.cloudflareinsights.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https://tiantianhuzhu.top https://www.tiantianhuzhu.top; media-src 'self' https://tiantianhuzhu.top https://www.tiantianhuzhu.top; font-src 'self' data:; connect-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'self'";

async function legacyAdmin(head) {
  const upstream = await fetch("https://waimai-web.pages.dev/admin/");
  if (!upstream.ok) return fail("原有后台暂时打不开", 502, "LEGACY");
  return htmlResponse(await upstream.text(), HOME_CSP, head);
}
function htmlResponse(body, csp, head = false, extra) {
  const headers = new Headers({ "Content-Type": "text/html; charset=utf-8" });
  for (const [key, value] of SECURITY) headers.set(key, value);
  if (csp) headers.set("Content-Security-Policy", csp);
  if (extra) for (const [key, value] of extra) headers.set(key, value);
  if (head) headers.set("Content-Length", String(new TextEncoder().encode(body).length));
  return new Response(head ? null : body, { headers });
}
function phoneRequest(request, url) {
  const view = url.searchParams.get("view");
  if (view === "desktop") return false;
  if (view === "mobile") return true;
  const ua = request.headers.get("user-agent") || "";
  if (/iPhone|iPod|iPad|Android|HarmonyOS|OpenHarmony|ArkWeb|HuaweiBrowser|\bMobile\b|\bMobi\b/i.test(ua)) return true;
  return (request.headers.get("sec-ch-ua-mobile") || "").replace(/\s/g, "") === "?1";
}
async function proxyAuth(request, rawBody) {
  const url = new URL(request.url);
  const upstream = await fetch(ORIGIN + url.pathname, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "User-Agent": request.headers.get("user-agent") || ""
    },
    body: rawBody
  });
  const text = await upstream.text();
  const headers = new Headers();
  headers.set("Content-Type", upstream.headers.get("content-type") || "application/json; charset=utf-8");
  headers.set("Cache-Control", "no-store");
  headers.set("X-Content-Type-Options", "nosniff");
  const cookies = typeof upstream.headers.getSetCookie === "function" ? upstream.headers.getSetCookie() : [];
  if (cookies.length) cookies.forEach((cookie) => headers.append("Set-Cookie", cookie));
  else if (upstream.headers.get("set-cookie")) headers.append("Set-Cookie", upstream.headers.get("set-cookie"));
  return new Response(text, { status: upstream.status, headers });
}
async function guardedProxy(request, env, kind) {
  const parsed = await readJson(request);
  if (parsed.error) return parsed.error;
  const body = parsed.body || {};
  const email = normalizeEmail(body.email || body.account || "");
  const ip = clientIp(request);
  const windowMs = 10 * 60 * 1000;
  const ipScope = kind + ":ip:" + ip;
  const mailScope = email ? kind + ":mail:" + email : "";
  try {
    await sweepAttempts(env);
    const local = localAuthEnabled(request, env);
    // 本地开发/测试环境放宽注册限额：计数存在 D1 的 auth_attempts 里、跨运行不消失，
    // 40/小时 会被反复执行的 e2e 与业务回归套件（每轮十几个账号）迅速耗尽。
    // 生产（local=false）保持 5/小时 不变。
    const ipLimit = kind === "register" ? (local ? 200 : 5) : (local ? 40 : 8);
    if (await tooMany(env, ipScope, ipLimit, kind === "register" ? 60 * 60 * 1000 : windowMs)) {
      return fail("尝试过于频繁，请稍后再试", 429, "RATE_LIMIT");
    }
    if (mailScope && await tooMany(env, mailScope, 8, windowMs)) {
      return fail("尝试过于频繁，请稍后再试", 429, "RATE_LIMIT");
    }
    await markAttempt(env, ipScope);
    if (mailScope) await markAttempt(env, mailScope);
  } catch {
    // 计数表暂时不可用时仍放行登录与注册，避免把整个账号入口锁死。
  }
  if (localAuthEnabled(request, env)) {
    if (kind === "login") return localLogin(env, request, body);
    return localRegister(env, request, body);
  }
  return proxyAuth(request, parsed.raw);
}
function resetCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  return [...bytes].map((b) => ALPHABET[b % ALPHABET.length]).join("");
}
async function requestReset(request, env) {
  const parsed = await readJson(request);
  if (parsed.error) return parsed.error;
  const email = normalizeEmail(parsed.body && parsed.body.email);
  const ip = clientIp(request);
  if (!validEmail(email)) return fail("邮箱格式不正确", 400, "BAD_EMAIL");
  if (await tooMany(env, "reset:ip:" + ip, 10, 60 * 60 * 1000) || await tooMany(env, "reset:mail:" + email, 5, 60 * 60 * 1000)) {
    return fail("重置请求过于频繁，请稍后再试", 429, "RATE_LIMIT");
  }
  await markAttempt(env, "reset:ip:" + ip);
  await markAttempt(env, "reset:mail:" + email);
  const user = await env.DB.prepare("SELECT id, status FROM users WHERE email = ?1").bind(email).first();
  await sha256Hex(email + ":orbit-reset");
  if (user && user.status === "active") {
    const token = resetCode();
    const now = Date.now();
    const tokenHash = await sha256Hex(token);
    await env.DB.batch([
      env.DB.prepare("UPDATE password_resets SET used_at = ?1 WHERE email = ?2 AND used_at = 0").bind(now, email),
      env.DB.prepare(
        "INSERT INTO password_resets (id, user_id, email, token_hash, expires_at, used_at, created_at) VALUES (?1, ?2, ?3, ?4, ?5, 0, ?6)"
      ).bind("pr_" + crypto.randomUUID().replace(/-/g, "").slice(0, 12), user.id, email, tokenHash, now + RESET_TTL_MS, now)
    ]);
  }
  return json({ ok: true, accepted: true });
}
async function confirmReset(request, env) {
  const parsed = await readJson(request);
  if (parsed.error) return parsed.error;
  const body = parsed.body || {};
  const email = normalizeEmail(body.email);
  const token = String(body.token || body.code || "").trim().toUpperCase();
  const password = String(body.password || "");
  if (!validEmail(email) || !token) return fail("请填写邮箱和重置码", 400, "MISSING_FIELD");
  if (password.length < 8 || password.length > 128) return fail("新密码长度需为 8-128 位", 400, "BAD_PASSWORD");
  const ip = clientIp(request);
  if (await tooMany(env, "confirm:ip:" + ip, 12, 60 * 60 * 1000) || await tooMany(env, "confirm:mail:" + email, 8, 60 * 60 * 1000)) {
    return fail("尝试过于频繁，请稍后再试", 429, "RATE_LIMIT");
  }
  await markAttempt(env, "confirm:ip:" + ip);
  await markAttempt(env, "confirm:mail:" + email);
  const tokenHash = await sha256Hex(token);
  const row = await env.DB.prepare(
    "SELECT * FROM password_resets WHERE email = ?1 AND used_at = 0 AND expires_at > ?2 ORDER BY created_at DESC LIMIT 1"
  ).bind(email, Date.now()).first();
  if (!row || !safeEqual(row.token_hash, tokenHash)) return fail("重置码不正确或已过期", 400, "BAD_RESET");
  const salt = b64encode(crypto.getRandomValues(new Uint8Array(16)));
  const hash = await pbkdf2Hash(password, salt);
  const now = Date.now();
  await env.DB.batch([
    env.DB.prepare(
      "UPDATE users SET password_hash = ?1, password_salt = ?2, pbkdf2_iterations = ?3, updated_at = ?4 WHERE id = ?5 AND email = ?6"
    ).bind(hash, salt, ITERATIONS, now, row.user_id, email),
    env.DB.prepare("UPDATE sessions SET revoked_at = ?1 WHERE user_id = ?2 AND revoked_at = 0").bind(now, row.user_id),
    env.DB.prepare("UPDATE password_resets SET used_at = ?1 WHERE email = ?2 AND used_at = 0").bind(now, email)
  ]);
  return json({ ok: true, reset: true });
}

export { CoupleRoom } from "./room.js";
// 20.4B：三维世界的实时房间 Durable Object（wrangler.toml 的 WORLD_ROOMS 绑定）
export { WorldRoom } from "./world-room.js";

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";
    const head = request.method === "HEAD";
    if ((request.method === "GET" || head) && path === "/m") {
      return htmlResponse(homeMobile, HOME_CSP, head);
    }
    if ((request.method === "GET" || head) && (path === "/" || path === "/index.html")) {
      const mobile = phoneRequest(request, url);
      return htmlResponse(mobile ? homeMobile : home, HOME_CSP, head, [
        ["Vary", "User-Agent, Sec-CH-UA-Mobile"],
        ["Accept-CH", "Sec-CH-UA-Mobile"]
      ]);
    }
    if ((request.method === "GET" || head) && (path === "/login" || path === "/register" || path === "/login.html" || path === "/register.html")) {
      return htmlResponse(page, undefined, head);
    }
    if ((request.method === "GET" || head) && (path === "/couple" || path === "/couple.html")) {
      return htmlResponse(couplePage, HOME_CSP, head);
    }
    if ((request.method === "GET" || head) && (path === "/profile" || path === "/profile.html")) {
      return htmlResponse(profilePage, HOME_CSP, head);
    }
    // 占位 favicon（1×1 透明 PNG）：浏览器默认请求 /favicon.ico，
    // 没有它就是 404，会在控制台留噪声；品牌图标尚未设计，先用占位。
    if ((request.method === "GET" || head) && path === "/favicon.ico") {
      return new Response(head ? null : FAVICON_PNG, {
        headers: { "Content-Type": "image/png", "Cache-Control": "public, max-age=86400", "X-Content-Type-Options": "nosniff" }
      });
    }
    if ((request.method === "GET" || head) && path === "/world/pet-atlas.png") {
      return new Response(head ? null : petAtlas, {
        headers: { "Content-Type": "image/png", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" }
      });
    }
    // 20.2A：地形图集同源下发（白名单三张运行时图集，height 不下发）
    const TERRAIN_FILES = {
      "/world/terrain/terrain_albedo.png": terrainAlbedo,
      "/world/terrain/terrain_normal.png": terrainNormal,
      "/world/terrain/terrain_roughness.png": terrainRoughness
    };
    if ((request.method === "GET" || head) && Object.prototype.hasOwnProperty.call(TERRAIN_FILES, path)) {
      return new Response(head ? null : TERRAIN_FILES[path], {
        headers: { "Content-Type": "image/png", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" }
      });
    }
    // 20.2B：正式角色 GLB 同源下发（白名单，与资产注册表
    // registry.mjs 的 glb 路径逐一对应）
    // 20.2C：默认下发 V2 三角色 × 三档 LOD 共九件。
    // rev2：男孩/女孩 V2 内容已换为用户自制低模版（文件名不变）。
    // 20.3A rev3：V1 三件与 v2dec 六件归档文件保留在仓库内，但
    // 不再随 Worker 下发（不进白名单、不 import），以压缩上传包。
    const MODEL_FILES = {
      "/assets3d/char-boy-v2.glb": charBoyV2Glb,
      "/assets3d/char-boy-v2-lod1.glb": charBoyV2Lod1Glb,
      "/assets3d/char-boy-v2-lod2.glb": charBoyV2Lod2Glb,
      "/assets3d/char-girl-v2.glb": charGirlV2Glb,
      "/assets3d/char-girl-v2-lod1.glb": charGirlV2Lod1Glb,
      "/assets3d/char-girl-v2-lod2.glb": charGirlV2Lod2Glb,
      "/assets3d/pet-cat-v2.glb": petCatV2Glb,
      "/assets3d/pet-cat-v2-lod1.glb": petCatV2Lod1Glb,
      "/assets3d/pet-cat-v2-lod2.glb": petCatV2Lod2Glb
    };
    if ((request.method === "GET" || head) && Object.prototype.hasOwnProperty.call(MODEL_FILES, path)) {
      return new Response(head ? null : MODEL_FILES[path], {
        headers: { "Content-Type": "model/gltf-binary", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" }
      });
    }
    const legacyWorld = path.startsWith("/world/") ? path.slice("/world/".length) : "";
    if ((request.method === "GET" || head) && ["home", "memories", "letters", "garden", "dates", "first", "future"].includes(legacyWorld)) {
      return new Response(null, { status: 302, headers: { Location: "/world", "Cache-Control": "no-store" } });
    }
    if ((request.method === "GET" || head) && (path === "/world" || path === "/world.html")) {
      return htmlResponse(renderWorldPage(), HOME_CSP, head);
    }
    if ((request.method === "GET" || head) && path === "/world/inspect") {
      return htmlResponse(renderInspectPage(), HOME_CSP, head);
    }
    if ((request.method === "GET" || head) && path === "/world/engine3d.js") {
      return new Response(head ? null : engineGameBundle, {
        headers: { "Content-Type": "text/javascript; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" }
      });
    }
    if ((request.method === "GET" || head) && path === "/world/engine3d-inspect.js") {
      return new Response(head ? null : engineInspectBundle, {
        headers: { "Content-Type": "text/javascript; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" }
      });
    }
    if (path === "/api/world/live") return handleLive(request, env);
    // 20.4B：实时房间（先鉴权 + 情侣关系，再由服务端推导 worldId，最后升级）
    if (path === "/api/world/ws") return handleWorldRoom(request, env);
    if (path === "/api/world/build") return handleBuild(request, env);
    if (path === "/api/world/farm") return handleFarm(request, env);
    if (path === "/api/world/pet") return handlePet(request, env);
    if (path === "/api/world/coop" || path.startsWith("/api/world/coop/")) return handleCoop(request, env, path);
    if (path === "/api/world/life") return handleLife(request, env);
    if (path === "/api/world" || path === "/api/world/map" || path === "/api/world/upgrade") return handleWorld(request, env, path);
    // 20.4A：3D 体素世界的服务端权威接口（归属校验/幂等/并发/拆除会话，未绑定 D1 时优雅降级 503）
    // 统一分发器覆盖 /api/orbit3/world|/world/map|/world/init|/world/deltas|/world/status
    // | /build | /demolition/{start,complete,cancel} | /operations/<id> | /position
    if (path.startsWith("/api/orbit3/")) {
      return handleOrbit3Request(request, env, { path, method: request.method });
    }
    if ((request.method === "GET" || head) && path === "/admin/legacy") {
      return legacyAdmin(head);
    }
    if ((request.method === "GET" || head) && (path === "/admin" || path === "/admin/index.html")) {
      return htmlResponse(adminPage, HOME_CSP, head);
    }
    if (path.startsWith("/api/orbit-admin")) return handleAdmin(request, env, path);
    if (localAuthEnabled(request, env) && path === "/api/auth/me" && request.method === "GET") {
      return localMe(request, env);
    }
    if (localAuthEnabled(request, env) && path === "/api/auth/logout" && request.method === "POST") {
      return localLogout(request, env);
    }
    if (path === "/api/profile") return handleProfile(request, env);
    if (path.startsWith("/api/couple")) return handleCouple(request, env, path);
    if (request.method !== "POST") return fail("不支持的请求", 405, "METHOD");
    try {
      if (path === "/api/auth/login") return await guardedProxy(request, env, "login");
      if (path === "/api/auth/register") return await guardedProxy(request, env, "register");
      if (path === "/api/auth/password/request") return await requestReset(request, env);
      if (path === "/api/auth/password/confirm") return await confirmReset(request, env);
      return fail("接口不存在", 404, "NOT_FOUND");
    } catch (error) {
      return fail("服务暂时不可用，请稍后重试", 500, "SERVER");
    }
  }
};
