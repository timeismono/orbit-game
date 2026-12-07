import playwright from "file:///d:/ai/grok/winter-qa/node_modules/playwright/index.js";

const { chromium } = playwright;
const base = process.env.ORBIT_BASE || "http://127.0.0.1:8787";
let failed = 0;

function check(name, cond, extra) {
  if (!cond) {
    failed += 1;
    console.error("FAIL", name, extra || "");
  } else console.log("PASS", name);
}

async function measure(page) {
  await page.waitForFunction(() => window.__orbitMap && window.__orbitMap.lookState && window.__orbitMap.actorState);
  return page.evaluate(() => {
    const map = document.getElementById("map").getBoundingClientRect();
    const label = (node) => ((node.querySelector(".btn-label") || node).textContent || "").trim();
    const nav = [...document.querySelectorAll(".rail-left .rail-btn")].map(label);
    const navRight = [...document.querySelectorAll(".rail-right .rail-btn")].map(label);
    const farm = document.getElementById("farmToggle").getBoundingClientRect();
    const pet = document.getElementById("petToggle").getBoundingClientRect();
    const farmPanel = document.getElementById("farmbox").getBoundingClientRect();
    const petPanel = document.getElementById("petbox").getBoundingClientRect();
    const bar = getComputedStyle(document.getElementById("statusBar"));
    const look = window.__orbitMap.lookState();
    return {
      mapH: map.height,
      mapW: map.width,
      nav,
      navRight,
      farmH: farm.height,
      petH: pet.height,
      farmPanelH: farmPanel.height,
      petPanelH: petPanel.height,
      blur: bar.backdropFilter || bar.webkitBackdropFilter || "",
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      look
    };
  });
}

async function main() {
  const browser = await chromium.launch({ headless: true, channel: "msedge" });
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on("pageerror", (error) => errors.push(String(error && error.message || error)));
    const sizes = [
      { width: 320, height: 700, name: "320" },
      { width: 390, height: 844, name: "390" },
      { width: 430, height: 900, name: "430" },
      { width: 844, height: 390, name: "landscape" }
    ];
    for (const size of sizes) {
      await page.setViewportSize({ width: size.width, height: size.height });
      await page.goto(base + "/world", { waitUntil: "domcontentloaded" });
      const box = await measure(page);
      const floor = size.height > size.width ? size.height * 0.68 : size.height * 0.62;
      check(size.name + " map is tall", box.mapH > floor && box.mapW > size.width * 0.9, JSON.stringify({ mapH: box.mapH, floor, mapW: box.mapW }));
      check(size.name + " left rail holds the entries", box.nav.join(",") === "建造,田地,猫咪,记录", box.nav.join(","));
      check(size.name + " right rail holds view and play", box.navRight.length === 4 && box.navRight.includes("互动") && box.navRight.includes("相机"), box.navRight.join(","));
      check(size.name + " farm and pet panels stay shut", box.farmPanelH < 2 && box.petPanelH < 2 && box.farmH >= 44 && box.petH >= 44, String(box.farmH));
      check(size.name + " glass status", box.blur.includes("blur"));
      check(size.name + " no sideways scroll", box.overflow <= 2, String(box.overflow));
      check(size.name + " look is visual", box.look && box.look.path == null && box.look.blocked == null && box.look.garland === false);
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(base + "/world", { waitUntil: "domcontentloaded" });
    await measure(page);
    const html = await page.content();
    check("quiet line stays", html.includes("同一张地图上的地点") && html.includes("尚未开放") && html.includes("节日装饰不改变走路和记录") && !html.includes("寻路"));
    check("safe areas stay", html.includes("safe-area-inset-top") && html.includes("safe-area-inset-bottom"));
    const idle = await page.evaluate(() => window.__orbitMap.actorState());
    const pinch = await page.evaluate(() => {
      const before = window.__orbitMap.actorState();
      const zoom = before.camera.zoom;
      const canvas = document.getElementById("map");
      const rect = canvas.getBoundingClientRect();
      const fire = (type, id, x, y) => canvas.dispatchEvent(new PointerEvent(type, {
        bubbles: true,
        pointerId: id,
        pointerType: "touch",
        clientX: x,
        clientY: y,
        isPrimary: id === 1
      }));
      fire("pointerdown", 1, rect.left + 90, rect.top + 140);
      fire("pointerdown", 2, rect.left + 150, rect.top + 180);
      fire("pointermove", 2, rect.left + 230, rect.top + 250);
      fire("pointerup", 1, rect.left + 90, rect.top + 140);
      fire("pointerup", 2, rect.left + 230, rect.top + 250);
      const after = window.__orbitMap.actorState();
      return { zoom, next: after.camera.zoom, state: after.pose.state };
    });
    check("pinch does not start a walk", pinch.state === "idle" && Math.abs(pinch.next - pinch.zoom) > 0.01, JSON.stringify(pinch));
    const walked = await page.evaluate(() => {
      const spots = [[8, 5], [4, 8], [12, 8], [3, 6], [14, 4]];
      for (const spot of spots) {
        const result = window.__orbitMap.moveTo(spot[0], spot[1]);
        const now = window.__orbitMap.actorState();
        if (result && result.ok && now && now.pose && now.pose.state !== "idle") return now.pose.state;
      }
      return "";
    });
    check("a ground command still walks", walked === "walk" || walked === "run", walked);
    await page.evaluate(() => window.__orbitMap.setLook({ quality: "low", motion: "reduce" }));
    const saved = await page.evaluate(() => {
      const look = window.__orbitMap.lookState();
      return { look, stored: localStorage.getItem("orbit-world-look-v1") || "" };
    });
    check("low quality is quiet", saved.look.simple === true && saved.look.still === true && saved.stored.includes("low") && saved.stored.includes("reduce"));
    await page.reload({ waitUntil: "domcontentloaded" });
    await measure(page);
    const kept = await page.evaluate(() => window.__orbitMap.lookState());
    check("device look survives reload", kept.quality === "low" && kept.motion === "reduce" && kept.simple === true);
    await page.evaluate(() => window.__orbitMap.setLook({ quality: "mid", motion: "full" }));
    const mid = await page.evaluate(() => window.__orbitMap.lookState());
    check("mid quality halves particles", mid.quality === "mid" && mid.particle === 0.5 && mid.simple === false, JSON.stringify({ q: mid.quality, p: mid.particle }));
    await page.evaluate(() => window.__orbitMap.setLook({ quality: "full" }));
    const full = await page.evaluate(() => window.__orbitMap.lookState());
    check("high quality opens all particles", full.quality === "full" && full.particle === 1);
    await page.locator("#playToggle").click();
    const field = await page.locator("#farmToggle").boundingBox();
    check("field entry is tappable in the rail", !!field && field.height >= 44);
    const engine = await page.evaluate(async () => (await fetch("/world/engine.js")).text());
    check("drawing pauses offscreen and in the background", engine.includes("cullObjects") && engine.includes("document.hidden") && engine.includes("/world/pet-atlas.png") && !engine.includes("three"));
    check("no page errors", errors.length === 0, errors.join(" | "));
    check("actor was present", !!idle);
  } finally {
    await browser.close();
  }
  if (failed) {
    console.error("VISUAL PROBLEMS", failed);
    process.exitCode = 1;
  } else console.log("ALL VISUAL UI PASSED");
}

main().catch(async (error) => {
  console.error("FAIL visual", error && error.message || error);
  process.exitCode = 1;
});
