// Build editorial still directives from the existing theater protocol and scenario bank.
// No second character implementation or runtime route is needed.
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { stripTypeScriptTypes } from "node:module";

const teacher = path.resolve("web-spa/src/teacher");
function load(file, exports, imports = {}) {
  const source = stripTypeScriptTypes(fs.readFileSync(path.join(teacher, file), "utf8"), { mode: "strip" })
    .replace(/^import\s+[\s\S]*?from\s+["'][^"']+["'];?\s*$/gm, "")
    .replace(/\bexport\s+(?=(?:const|async|function|let|var)\b)/g, "");
  const api = {};
  vm.runInNewContext(source + "\nObject.assign(api, {" + exports + "});", { api, ...imports });
  return api;
}
const { ENGLISH_SCENARIOS } = load("englishScenarios.ts", "ENGLISH_SCENARIOS");
const { resolveScenarioStageTheme } = load("scenarioTheaterScenes.ts", "resolveScenarioStageTheme");
const assets = load("duckTheaterV2/assets.ts", "DUCK_V2_POSE_MAP, CAT_V2_POSE_MAP, SCENE_BG_URLS, SHEET_URLS, PROP_URLS");
const { buildTheaterDirective } = load("godotStageProtocol.ts", "buildTheaterDirective", {
  ...assets,
  SPRITE_BASE: "/images/picture-english/duck-sprites",
  PROP_BASE: "/images/picture-english/duck-props",
});

// Representative poses and existing prop artwork, authored for each scene.
// The actual set/background comes from resolveScenarioStageTheme, as in the show.
// Rescheduling uses a laptop to illustrate working late: no phone asset exists.
const shots = {
  "cafe-order": ["wave", "happy", "coffee"],
  "airport-check-in": ["point", "think", "passport"],
  "hotel-check-in": ["talk", "happy", "suitcase"],
  "asking-directions": ["shrug", "talk", "pointer"],
  "shopping-clothes": ["celebrate", "happy", "box"],
  "weekend-plans": ["aha", "happy", "coffee"],
  "rescheduling": ["shrug", "think", "laptop"],
  "project-update": ["point", "think", "laptop"],
  "online-meeting": ["think", "talk", "laptop"],
  "job-interview": ["wave", "think", "book"],
  "restaurant-booking": ["point", "happy", "menu_board"],
  "train-tickets": ["wave", "talk", "passport"],
  "lost-suitcase": ["surprised", "shock", "suitcase"],
  "pharmacy-sunscreen": ["think", "talk", "box"],
  "hotel-checkout": ["wave", "happy", "key"],
  "museum-visit": ["aha", "think", "book"],
  "grocery-shopping": ["point", "happy", "apple"],
  "booking-haircut": ["think", "happy", "book"],
  "apartment-maintenance": ["surprised", "think", "key"],
  "fitness-class": ["dance", "happy", "star"],
  "school-open-day": ["point", "talk", "chalkboard"],
  "parcel-delivery": ["wave", "think", "box"],
  "neighbor-noise": ["shrug", "shock", null],
  "library-renewal": ["point", "talk", "book"],
  "meeting-feedback": ["think", "think", "chalkboard"],
  "product-demo": ["aha", "talk", "laptop"],
  "support-followup": ["shrug", "talk", "laptop"],
  "deadline-discussion": ["think", "shock", "laptop"],
  "remote-onboarding": ["wave", "happy", "laptop"],
  "invoice-correction": ["surprised", "talk", "book"],
};

if (Object.keys(shots).length !== ENGLISH_SCENARIOS.length) throw Error("Update the editorial shots for new/removed scenarios.");
const directives = Object.fromEntries(ENGLISH_SCENARIOS.map((scenario) => {
  const shot = shots[scenario.slug];
  if (!shot) throw Error("Missing cover composition: " + scenario.slug);
  const [duck, cat, prop] = shot;
  if (prop && !assets.PROP_URLS[prop]) throw Error("Unknown cover prop: " + prop);
  const beat = {
    id: "cover_" + scenario.slug,
    scene: resolveScenarioStageTheme(scenario).backdrop,
    duckPose: "shared_" + duck, catPose: "shared_" + cat,
    duckX: 0.31, catX: 0.69, catVisible: true,
    durationMs: 1000, camZoom: 1, camX: 0.5, speaker: "none",
    props: prop ? { centerProp: prop, centerPropX: 0.5 } : {},
  };
  return [scenario.slug, buildTheaterDirective({
    episodeId: "scenario-" + scenario.slug, beat, playing: false, restart: true,
    speaking: false, choosing: false, reducedMotion: true, coat: "star", outfit: "star",
  })];
}));
process.stdout.write(JSON.stringify(directives));
