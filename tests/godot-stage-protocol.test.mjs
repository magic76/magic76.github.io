import assert from "node:assert/strict";
import fs from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import path from "node:path";
import test from "node:test";
import vm from "node:vm";

const ROOT = process.cwd();
const PROTOCOL_PATH = path.join(ROOT, "web-spa/src/teacher/godotStageProtocol.ts");
const STAGE_DIR = path.join(ROOT, "experiments/godot-stage");

function loadProtocolModule() {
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
      resolveGodotStageCoat,
      duckActionSpriteUrl,
      buildTipsDirective,
      stageCueKey,
      serializeStageDirective,
      parseStageGuestMessage,
    });`,
    {
      SPRITE_BASE: "/images/picture-english/duck-sprites",
      URLSearchParams,
      Set,
      JSON,
      api,
    },
  );
  return api;
}

const protocol = loadProtocolModule();

test("isGodotStageEnabled restricts preview to loopback hosts and explicit query flags", () => {
  assert.equal(protocol.isGodotStageEnabled("?duckStage=godot", "localhost", true), true);
  assert.equal(protocol.isGodotStageEnabled("?godotStage=1", "127.0.0.1", true), true);
  assert.equal(protocol.isGodotStageEnabled("?duckStage=godot", "[::1]", true), true);
  assert.equal(protocol.isGodotStageEnabled("?duckStage=godot", "koolo.app", true), false);
  assert.equal(protocol.isGodotStageEnabled("?duckStage=canvas", "localhost", true), false);
  assert.equal(protocol.isGodotStageEnabled("?duckStage=godot", "localhost", false), false);
});

test("resolveGodotStageCoat defaults to star hood and honors coat=classic", () => {
  assert.equal(protocol.resolveGodotStageCoat(""), "star");
  assert.equal(protocol.resolveGodotStageCoat("?duckStage=godot"), "star");
  assert.equal(protocol.resolveGodotStageCoat("?duckStage=godot&coat=classic"), "classic");
});

test("buildTipsDirective produces structured JSON directive with sprite URL and cue key", () => {
  const directive = protocol.buildTipsDirective({
    lessonId: "wake-up",
    beatIndex: 5,
    beat: {
      id: "b5",
      subtitleEn: "I get up at seven ten.",
      subtitleZh: "我七點十分起床。",
      duckAction: "wave",
      prop: "none",
      pose: "center",
      fx: "star",
    },
    bgUrl: "/images/picture-english/duck/wake-up.webp",
    playing: true,
    restart: true,
    speaking: true,
    reducedMotion: false,
    coat: "star",
    pickedState: "correct",
    customPlugin: "morning-wake-up",
  });

  assert.equal(directive.version, protocol.GODOT_STAGE_PROTOCOL_VERSION);
  assert.equal(directive.mode, "tips");
  assert.equal(directive.duckSpriteUrl, "/images/picture-english/duck-sprites/duck_wave_f6_320x320.webp");
  assert.equal(directive.customPlugin, "morning-wake-up");
  assert.equal(protocol.stageCueKey(directive, 2), "tips:wake-up:5:b5:2");

  const parsed = JSON.parse(protocol.serializeStageDirective(directive));
  assert.equal(parsed.lessonId, "wake-up");
  assert.equal(parsed.pickedState, "correct");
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
    "project/StageController.gd",
  ];
  for (const rel of required) {
    assert.equal(fs.existsSync(path.join(STAGE_DIR, rel)), true, `missing ${rel}`);
  }

  const cacheGd = fs.readFileSync(path.join(STAGE_DIR, "project/AssetCache.gd"), "utf8");
  assert.match(cacheGd, /load_webp_from_buffer/);
  assert.match(cacheGd, /HTTPRequest/);

  const controllerGd = fs.readFileSync(path.join(STAGE_DIR, "project/StageController.gd"), "utf8");
  assert.match(controllerGd, /applyStageDirective/);
  assert.match(controllerGd, /kooloStageReady/);
  assert.match(controllerGd, /_mode == "tips"/);
  assert.match(controllerGd, /_mode == "theater"/);

  const stageHtml = fs.readFileSync(path.join(STAGE_DIR, "stage.html"), "utf8");
  assert.match(stageHtml, /koolo-stage-ready/);
  assert.match(stageHtml, /koolo-stage-failed/);
  assert.match(stageHtml, /koolo-stage-telemetry/);
});
