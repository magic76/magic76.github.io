import assert from "node:assert/strict";
import fs from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import path from "node:path";
import test from "node:test";
import vm from "node:vm";

const ROOT = process.cwd();
const PROTOCOL_PATH = path.join(ROOT, "web-spa/src/teacher/godotStageProtocol.ts");
const V2_ASSETS_PATH = path.join(ROOT, "web-spa/src/teacher/duckTheaterV2/assets.ts");
const STAGE_DIR = path.join(ROOT, "experiments/godot-stage");

function loadV2Assets() {
  const raw = fs.readFileSync(V2_ASSETS_PATH, "utf8");
  const stripped = stripTypeScriptTypes(raw, { mode: "strip" })
    .replace(/^import\s+[\s\S]*?from\s+["'][^"']+["'];?\s*$/gm, "")
    .replace(/\bexport\s+(?=(?:const|async|function|let|var)\b)/g, "");
  const api = {};
  vm.runInNewContext(
    `${stripped}\nObject.assign(api, { DUCK_V2_POSE_MAP, CAT_V2_POSE_MAP, SCENE_BG_URLS, SHEET_URLS, PROP_URLS });`,
    { loadCanvasImage: async () => null, api },
  );
  return api;
}

function loadProtocolModule() {
  const v2 = loadV2Assets();
  const raw = fs.readFileSync(PROTOCOL_PATH, "utf8");
  const stripped = stripTypeScriptTypes(raw, { mode: "strip" })
    .replace(/^import\s+[\s\S]*?from\s+["'][^"']+["'];?\s*$/gm, "")
    .replace(/\bexport\s+(?=(?:const|async|function|let|var)\b)/g, "");
  const api = {};
  vm.runInNewContext(
    `${stripped}\nObject.assign(api, {
      GODOT_STAGE_PROTOCOL_VERSION,
      UNIVERSAL_STAGE_BASE,
      UNIVERSAL_STAGE_MARKER,
      LEGACY_MORNING_BASE,
      LEGACY_MORNING_MARKER,
      isGodotStageEnabled,
      isLoopbackHost,
      resolveGodotStageCoat,
      duckActionSpriteUrl,
      tipsPropUrls,
      tipsPoseLayout,
      buildTipsDirective,
      tipsClassroomFile,
      resolveTheaterSheetRef,
      buildTheaterDirective,
      stageCueKey,
      serializeStageDirective,
      parseStageGuestMessage,
    });`,
    {
      PROP_BASE: "/images/picture-english/duck-props",
      SPRITE_BASE: "/images/picture-english/duck-sprites",
      DUCK_V2_POSE_MAP: v2.DUCK_V2_POSE_MAP,
      CAT_V2_POSE_MAP: v2.CAT_V2_POSE_MAP,
      SCENE_BG_URLS: v2.SCENE_BG_URLS,
      SHEET_URLS: v2.SHEET_URLS,
      PROP_URLS: v2.PROP_URLS,
      URLSearchParams,
      Set,
      JSON,
      api,
    },
  );
  return api;
}

const protocol = loadProtocolModule();

test("isGodotStageEnabled defaults to Godot on all hosts unless canvas opt-out is set", () => {
  assert.equal(protocol.isGodotStageEnabled("", "localhost", true), true);
  assert.equal(protocol.isGodotStageEnabled("", "koolo.app", true), true);
  assert.equal(protocol.isGodotStageEnabled("?duckStage=godot", "koolo.app", true), true);
  assert.equal(protocol.isGodotStageEnabled("", "koolo.app", true, "#/demo/duck-theater"), true);
  assert.equal(protocol.isGodotStageEnabled("?duckStage=canvas", "localhost", true), false);
  assert.equal(protocol.isGodotStageEnabled("?godotStage=0", "koolo.app", true), false);
  assert.equal(protocol.isGodotStageEnabled("", "koolo.app", true, "#/demo/duck-theater?duckStage=canvas"), false);
  assert.equal(protocol.isGodotStageEnabled("", "localhost", false), false);
  assert.equal(protocol.isLoopbackHost("localhost"), true);
  assert.equal(protocol.isLoopbackHost("koolo.app"), false);
});

test("resolveGodotStageCoat defaults to star hood and honors coat=classic in search or hash", () => {
  assert.equal(protocol.resolveGodotStageCoat(""), "star");
  assert.equal(protocol.resolveGodotStageCoat("?duckStage=godot"), "star");
  assert.equal(protocol.resolveGodotStageCoat("?duckStage=godot&coat=classic"), "classic");
  assert.equal(protocol.resolveGodotStageCoat("", "#/demo/duck-theater?duckStage=godot&coat=classic"), "classic");
});

test("buildTipsDirective produces structured JSON directive with sprite URL, props, layout and cue key", () => {
  const directive = protocol.buildTipsDirective({
    lessonId: "in-on-at",
    guided: true,
    beatIndex: 2,
    beat: {
      id: "b2",
      subtitleEn: "The duck is in the box.",
      subtitleZh: "小鴨在箱子裡面。",
      duckAction: "wave",
      prop: "box",
      pose: "in_box",
      cardText: "in the box",
      fx: "star",
    },
    bgUrl: "/images/picture-english/duck/in-on-at.webp",
    playing: true,
    restart: true,
    speaking: true,
    reducedMotion: false,
    coat: "star",
    outfit: "sakura",
    pickedState: "correct",
  });

  assert.equal(directive.version, protocol.GODOT_STAGE_PROTOCOL_VERSION);
  assert.equal(directive.mode, "tips");
  assert.equal(directive.outfit, "sakura");
  assert.equal(directive.guided, true);
  assert.equal(directive.classroomBgUrl, "/images/picture-english/duck-props/bg_classroom.webp");
  assert.equal(directive.catStudentUrl, "/images/picture-english/duck-props/prop_cat_student_f6_220x220.webp");
  assert.equal(directive.duckSpriteUrl, "/images/picture-english/duck-sprites/duck_wave_f6_320x320.webp");
  assert.equal(directive.propUrls.back, "/images/picture-english/duck-props/prop_box_back.webp");
  assert.equal(directive.propUrls.front, "/images/picture-english/duck-props/prop_box_front.webp");
  assert.equal(directive.layout.depth, "inside");
  assert.equal(directive.cardText, "in the box");
  assert.equal(protocol.stageCueKey(directive, 2), "tips:in-on-at:2:b2:2");

  const parsed = JSON.parse(protocol.serializeStageDirective(directive));
  assert.equal(parsed.lessonId, "in-on-at");
  assert.equal(parsed.pickedState, "correct");
});

test("tipsPropUrls and tipsPoseLayout cover all English Tips props and 20 spatial poses", () => {
  for (const prop of ["box", "coffee", "book", "key", "card"]) {
    const urls = protocol.tipsPropUrls(prop);
    assert.match(urls.main, /^\/images\/picture-english\/duck-props\/prop_.*\.webp$/);
  }
  const allPoses = [
    "in_box", "on_box", "at_box", "behind_box", "in_front_box",
    "over_box", "under_box", "between_boxes", "into_box", "out_of_box",
    "hold_prop", "pick_prop", "give_prop", "bring_prop", "take_prop",
    "find_prop", "drop_prop", "card_focus", "card_ok", "card_warn",
  ];
  for (const pose of allPoses) {
    const layout = protocol.tipsPoseLayout(pose);
    assert.ok(layout.duckX >= 0 && layout.duckX <= 1, `${pose} duckX in bounds`);
    assert.ok(layout.duckY >= 0 && layout.duckY <= 1, `${pose} duckY in bounds`);
    assert.ok(layout.duckScale > 0 && layout.propScale > 0, `${pose} positive scales`);
  }
  assert.equal(protocol.tipsPoseLayout("in_box").depth, "inside");
  assert.equal(protocol.tipsPoseLayout("behind_box").depth, "behind");
  assert.equal(protocol.tipsPoseLayout("between_boxes").depth, "between");
  assert.equal(protocol.tipsPoseLayout("on_box").depth, "over");
  assert.equal(protocol.tipsPoseLayout("under_box").depth, "under");
});

test("buildTheaterDirective resolves scene bg, character sheets, cueSheets, and active props", () => {
  const directive = protocol.buildTheaterDirective({
    episodeId: "whos-paying",
    beat: {
      id: "cafe-bill-1",
      scene: "cafe",
      duckPose: "wallet_shock",
      catPose: "present_bill",
      duckLoopPoses: ["pocket_left", "pocket_right"],
      duckLoopFps: 5,
      duckX: 0.34,
      catX: 0.72,
      camZoom: 1.15,
      camX: 0.45,
      camShake: 4,
      durationMs: 3200,
      speaker: "duck",
      fx: "sweat",
      props: {
        billOnTable: true,
        longBillLength: 0.8,
        cakeCount: 3,
      },
      cues: [
        { ms: 900, duck: "grateful_handshake", cat: "smirk", zoom: 1.22 },
      ],
    },
    playing: true,
    restart: true,
    speaking: true,
    choosing: false,
    reducedMotion: false,
    coat: "star",
    outfit: "matcha",
  });

  assert.equal(directive.mode, "theater");
  assert.equal(directive.outfit, "matcha");
  assert.equal(directive.bgUrl, "/images/picture-english/duck-props/bg_cafe.webp");
  assert.match(directive.duckSheet.url, /duck_acting\.webp$/);
  assert.match(directive.catSheet.url, /cat_waiter_f6_220x220\.webp$/);
  assert.match(directive.propUrls.bill, /prop_bill\.webp$/);
  assert.match(directive.propUrls.long_bill, /prop_long_bill\.webp$/);
  assert.match(directive.propUrls.cake, /prop_cake\.webp$/);
  assert.match(directive.propUrls.coffee, /prop_coffee\.webp$/);
  assert.match(directive.cueSheets["duck:grateful_handshake"].url, /handshake\.webp$/);
  assert.match(directive.cueSheets["duck:pocket_left"].url, /duck_pockets_wallet_f6_320x320\.webp$/);
  assert.match(directive.cueSheets["cat:smirk"].url, /waiter_acting\.webp$/);
  assert.equal(protocol.stageCueKey(directive, 1), "theater:whos-paying:cafe-bill-1:1");
});

test("parseStageGuestMessage handles both universal and legacy morning handshakes", () => {
  const norm = (v) => (v === null ? null : JSON.parse(JSON.stringify(v)));
  assert.deepEqual(norm(protocol.parseStageGuestMessage("koolo-morning-ready")), {
    type: "ready",
    legacy: true,
    protocolVersion: 0,
  });
  assert.deepEqual(norm(protocol.parseStageGuestMessage("koolo-morning-failed")), {
    type: "failed",
    legacy: true,
  });
  assert.deepEqual(
    norm(protocol.parseStageGuestMessage({ type: "koolo-stage-ready", version: 1 })),
    { type: "ready", protocolVersion: 1 },
  );
  assert.deepEqual(
    norm(protocol.parseStageGuestMessage({ type: "koolo-stage-failed", reason: "webglcontextlost" })),
    { type: "failed", reason: "webglcontextlost" },
  );
  assert.deepEqual(
    norm(protocol.parseStageGuestMessage({ type: "koolo-stage-telemetry", fps: 58, bootMs: 420 })),
    { type: "telemetry", fps: 58, bootMs: 420 },
  );
  assert.equal(protocol.parseStageGuestMessage("unrelated"), null);
  assert.equal(protocol.parseStageGuestMessage(null), null);
});

test("experiments/godot-stage skeleton defines dynamic WebP cache, dual-mode controller, and bridge HTML", () => {
  const required = [
    "README.md",
    "build.sh",
    "package.py",
    "stage.html",
    "project/project.godot",
    "project/export_presets.cfg",
    "project/Stage.tscn",
    "project/Hood.gdshader",
    "project/AssetCache.gd",
    "project/DuckRig.gd",
    "project/CatRig.gd",
    "project/StageController.gd",
  ];
  for (const rel of required) {
    assert.equal(fs.existsSync(path.join(STAGE_DIR, rel)), true, `missing ${rel}`);
  }
  const rigDir = path.join(ROOT, "web-spa/public/images/duck-rig");
  for (const part of ["head", "body", "scarf", "star", "wing_l", "wing_r", "foot_l", "foot_r", "charm_berry", "charm_leaf", "charm_crown", "charm_sakura"]) {
    assert.equal(fs.existsSync(path.join(rigDir, `${part}.webp`)), true, `missing duck-rig/${part}.webp`);
  }
  const catRigDir = path.join(ROOT, "web-spa/public/images/cat-rig");
  for (const part of ["head", "body", "tail", "paw_l", "paw_r", "foot_l", "foot_r"]) {
    assert.equal(fs.existsSync(path.join(catRigDir, `${part}.webp`)), true, `missing cat-rig/${part}.webp`);
  }

  const cacheGd = fs.readFileSync(path.join(STAGE_DIR, "project/AssetCache.gd"), "utf8");
  assert.match(cacheGd, /load_webp_from_buffer/);
  assert.match(cacheGd, /HTTPRequest/);

  const controllerGd = fs.readFileSync(path.join(STAGE_DIR, "project/StageController.gd"), "utf8");
  assert.match(controllerGd, /applyStageDirective/);
  assert.match(controllerGd, /kooloStageReady/);
  assert.match(controllerGd, /_mode == "tips"/);
  assert.match(controllerGd, /_draw_tips_stage/);
  assert.match(controllerGd, /_draw_theater_stage/);
  assert.match(controllerGd, /_sample_theater_shot/);
  assert.match(controllerGd, /_draw_theater_fx/);
  assert.match(controllerGd, /_prop_depth == "inside"/);
  assert.match(controllerGd, /_spawn_confetti/);

  const stageHtml = fs.readFileSync(path.join(STAGE_DIR, "stage.html"), "utf8");
  assert.match(stageHtml, /koolo-stage-ready/);
  assert.match(stageHtml, /koolo-stage-failed/);
  assert.match(stageHtml, /koolo-stage-telemetry/);
});


test("stage bridge readiness and visual preparation are separate events", () => {
  const norm = (v) => JSON.parse(JSON.stringify(v));
  assert.deepEqual(norm(protocol.parseStageGuestMessage({ type: "koolo-stage-ready", version: 1 })), { type: "ready", protocolVersion: 1 });
  assert.deepEqual(norm(protocol.parseStageGuestMessage({ type: "koolo-stage-ready", version: 2 })), { type: "ready", protocolVersion: 2 });
  assert.deepEqual(norm(protocol.parseStageGuestMessage({ type: "koolo-stage-prepared" })), { type: "prepared" });
  const hook = fs.readFileSync(path.join(ROOT, "web-spa/src/teacher/useGodotStage.ts"), "utf8");
  const lesson = fs.readFileSync(path.join(ROOT, "web-spa/src/teacher/PictureEnglishDuckShow.tsx"), "utf8");
  const theater = fs.readFileSync(path.join(ROOT, "web-spa/src/teacher/duckTheaterV2/DuckTheaterV2Page.tsx"), "utf8");
  assert.match(hook, /setPhase\("preparing"\)/);
  assert.match(hook, /playing:ready&&directive.playing/);
  assert.match(hook, /msg.type==="prepared"/);
  assert.match(lesson, /godotStage.ready\|\|\(!godotStage.active&&fallbackReady\)/);
  assert.match(lesson, /if\(!playing\|\|!playbackReady\)/);
  assert.doesNotMatch(theater, /setReadyEpisode\(episode.id\), 4000/);
});

test("quiz reaction stays animated, and wrong answers cannot use the continue control", () => {
  const lesson = fs.readFileSync(path.join(ROOT, "web-spa/src/teacher/PictureEnglishDuckShow.tsx"), "utf8");
  assert.match(lesson, /stagePlaying=playing&&!finished/);
  assert.match(lesson, /choosing:responding/);
  assert.match(lesson, /!beat.answerChoices\|\|pickedState==="correct"/);
  const controller = fs.readFileSync(path.join(STAGE_DIR, "project/StageController.gd"), "utf8");
  assert.match(controller, /if not _choosing:\s+_beat_age \+= delta/);
  assert.match(controller, /var shot := _sample_theater_shot\(\)/);
  assert.match(controller, /duck_pose = str\(shot\["duck"\]\)/);
  assert.match(controller, /cat_pose = str\(shot\["cat"\]\)/);
  assert.match(controller, /_draw_pizza_handoff/);
  assert.match(controller, /_theater_scene == "dishwash"/);
});

test("wake-up stage is double-gated by lessonId and full-lesson beatIndex with quiz pose hold", () => {
  const controller = fs.readFileSync(path.join(STAGE_DIR, "project/StageController.gd"), "utf8");
  const scripts = fs.readFileSync(path.join(ROOT, "web-spa/src/teacher/duckClassScripts.ts"), "utf8");
  const lesson = fs.readFileSync(path.join(ROOT, "web-spa/src/teacher/PictureEnglishDuckShow.tsx"), "utf8");
  assert.match(scripts, /"wake-up":\[0,7,14,20\]/);
  assert.match(scripts, /id==="wake-up"&&\[2,8,18\]\.includes\(index\)/);
  assert.match(lesson, /beatIndex:partStart\+beatIdx/);
  assert.match(controller, /_tips_lesson == "wake-up" and _coat != "classic" and _tips_beat >= 0 and _tips_beat < 20/);
  assert.match(controller, /_draw_wakeup_stage/);
  assert.match(controller, /_tips_beat in \[2, 8, 18\] or _choosing/);
});

test("tips pauses the current beat on autoplay denial and retries it only on a user action", () => {
  const lesson = fs.readFileSync(path.join(ROOT, "web-spa/src/teacher/PictureEnglishDuckShow.tsx"), "utf8");
  assert.match(lesson, /stopOnAutoplayBlock:true/);
  assert.match(lesson, /if\(current\(\)&&isLearningSpeechAutoplayBlocked\(error\)\)\{\s*setSpeechBlocked\(true\);\s*setPlaying\(false\);\s*return;/);
  assert.match(lesson, /if\(current\(\)&&!playbackStarted&&!hasUnlockedLearningMedia\(\)&&navigator\.userActivation\?\.hasBeenActive===false\)\{\s*setSpeechBlocked\(true\);\s*setPlaying\(false\);\s*return;/);
  assert.match(lesson, /speechBlocked&&<button[^>]*onClick=\{\(\)=>playLine\(beatIdx\)\}/);
  assert.match(lesson, /function playLine\(index:number\)\{\s*if\(!muted\)primeLearningMedia\(\);\s*setSpeechBlocked\(false\);\s*setPosition\(\{id:lesson.id,index\}\);/);
  assert.match(lesson, /const togglePlayback=\(\)=>\{if\(speechBlocked\)playLine\(beatIdx\)/);
});

test("authored quiz visual is optional, transported unchanged and gated on capable stage",()=>{
 const protocol=loadProtocolModule();
 const raw=fs.readFileSync(path.join(ROOT,"web-spa/src/teacher/godotStageProtocol.ts"),"utf8");
 const host=fs.readFileSync(path.join(ROOT,"web-spa/src/teacher/useGodotStage.ts"),"utf8");
 const stage=fs.readFileSync(path.join(STAGE_DIR,"stage.html"),"utf8");
 assert.match(raw,/input\.beat\.quizOutcome\?\{quizOutcome:input\.beat\.quizOutcome\}/);
 assert.match(host,/msg\.protocolVersion>=3/);
 assert.match(stage,/koolo-stage-ready', version: 3/);
 assert.equal(protocol.parseStageGuestMessage({type:"koolo-stage-ready",version:3}).protocolVersion,3);
});

test("tips uses its story set in guided mode and keeps the classroom default",()=>{
  const files={get:"bg_cafe.webp","hard-vs-hardly":"bg_office.webp",put:"bg_daily.webp","turn-on":"bg_daily.webp","wake-up":"bg_daily.webp"};
  for (const [id,file] of Object.entries(files)){
    assert.equal(protocol.tipsClassroomFile(id),file);
    assert.ok(fs.existsSync(path.join(ROOT,"web-spa/public/images/picture-english/duck-props",file)));
  }
  const props=JSON.parse(fs.readFileSync(path.join(ROOT,"web-spa/public/images/picture-english/duck-props/manifest.json"),"utf8")).props;
  for(const name of ["bed","sofa","tv","grocery_basket"]){
    const stat=fs.statSync(path.join(ROOT,"web-spa/public/images/picture-english/duck-props",props[name].file));
    assert.equal(stat.size,props[name].bytes);
    assert.ok(stat.size<50000);
  }
});
