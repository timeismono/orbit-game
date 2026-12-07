import { readFileSync } from "node:fs";
import { airCount, dayLight, festivalOf, readLook, seasonOf, weatherOf } from "../src/map-engine.mjs";

let failed = 0;
function check(name, cond, extra) {
  if (!cond) {
    failed += 1;
    console.error("FAIL", name, extra || "");
  } else console.log("PASS", name);
}

const noon = Date.parse("2026-06-15T12:00:00+08:00");
const night = Date.parse("2026-06-15T22:00:00+08:00");
const winter = Date.parse("2026-12-07T12:00:00+08:00");
const spring = Date.parse("2026-04-04T10:00:00+08:00");
const autumn = Date.parse("2026-10-02T15:00:00+08:00");
const valentine = Date.parse("2026-02-14T12:00:00+08:00");
const bright = dayLight(noon);
const dark = dayLight(night);
check("noon stays bright", bright.night === false && bright.light > 0.9);
check("night falls", dark.night === true && dark.light < 0.4);
check("seasons follow the month", seasonOf(spring).id === "spring" && seasonOf(noon).id === "summer" && seasonOf(autumn).id === "autumn" && seasonOf(winter).id === "winter");
const sky = weatherOf(winter);
check("weather does not change the walk", sky.id === "rain" && sky.path == null && sky.blocked == null && sky.speed == null);
check("festival is off unless the date matches", festivalOf(winter) == null && festivalOf(valentine) && festivalOf(valentine).name === "情人节");
check("low quality draws no particles", airCount({ simple: true, still: false, weather: "rain" }) === 0);
check("reduced motion draws no particles", airCount({ simple: false, still: true, weather: "snow" }) === 0);
check("rain keeps a small reused pool", airCount({ simple: false, still: false, weather: "rain" }) === 24);
const memory = {
  store: JSON.stringify({ quality: "low", motion: "reduce" }),
  getItem() { return this.store; }
};
const saved = readLook(memory);
check("look stays on the device", saved.quality === "low" && saved.motion === "reduce" && readLook(null).quality === "full");
const engine = readFileSync(new URL("../src/map-engine.mjs", import.meta.url), "utf8");
check("engine stays one flat drawing", engine.includes("createMap") && engine.includes("cullObjects") && engine.includes("document.hidden") && !engine.includes("three"));

if (failed) {
  console.error("AMBIENCE PROBLEMS", failed);
  process.exitCode = 1;
} else console.log("ALL AMBIENCE PASSED");
