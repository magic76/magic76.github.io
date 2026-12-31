import assert from "node:assert/strict";
import fs from "node:fs";
import { createHash } from "node:crypto";
import { stripTypeScriptTypes } from "node:module";
import path from "node:path";
import test from "node:test";
import vm from "node:vm";

const ROOT = process.cwd();
const V2_DIR = path.join(ROOT, "web-spa/src/teacher/duckTheaterV2");

function loadTsModule(relPath, exportNames, imports = {}) {
  const fullPath = path.join(V2_DIR, relPath);
  const raw = fs.readFileSync(fullPath, "utf8");
  const stripped = stripTypeScriptTypes(raw, { mode: "strip" })
    .replace(/^import\s+[\s\S]*?from\s+["'][^"']+["'];?\s*$/gm, "")
    .replace(/\bexport\s+(?=(?:const|async|function|let|var)\b)/g, "");
  const api = {};
  vm.runInNewContext(`${stripped}\nObject.assign(api, { ${exportNames} });`, { ...imports, api });
  return api;
}

const { EPISODE_WHOS_PAYING } = loadTsModule("episodeWhosPaying.ts", "EPISODE_WHOS_PAYING");
const {
  createInitialPlayerState,
  advanceBeat,
  selectChoice,
  goBackToPreviousChoice,
  exploreOtherEndings,
  restartEpisode,
  togglePause,
  getCurrentNode,
  getCurrentBeat,
  validateEpisodeGraph,
} = loadTsModule(
  "engine.ts",
  "createInitialPlayerState, advanceBeat, selectChoice, goBackToPreviousChoice, exploreOtherEndings, restartEpisode, togglePause, getCurrentNode, getCurrentBeat, validateEpisodeGraph",
);
const {
  loadDiscoveredEndings,
  recordDiscoveredEnding,
  resetMemoryFallbackForTests,
} = loadTsModule(
  "storage.ts",
  "loadDiscoveredEndings, recordDiscoveredEnding, resetMemoryFallbackForTests",
);

function playCurrentNodeToStop(episode, state) {
  let cur = state;
  let guard = 0;
  while (cur.phase === "playing" && guard < 40) {
    cur = advanceBeat(episode, cur);
    guard += 1;
  }
  return cur;
}

function createFakeStorage(initial = {}, throwOnAccess = false) {
  const map = new Map(Object.entries(initial));
  return {
    getItem(k) {
      if (throwOnAccess) throw new Error("Storage blocked");
      return map.has(k) ? map.get(k) : null;
    },
    setItem(k, v) {
      if (throwOnAccess) throw new Error("Quota exceeded");
      map.set(k, String(v));
    },
    removeItem(k) {
      map.delete(k);
    },
    clear() {
      map.clear();
    },
    key(i) {
      return Array.from(map.keys())[i] ?? null;
    },
    get length() {
      return map.size;
    },
  };
}

test("episode graph is valid and all 4 endings (A1, A2, B1, B2) are reachable", () => {
  const report = validateEpisodeGraph(EPISODE_WHOS_PAYING);
  assert.equal(report.valid, true, `Graph errors: ${report.errors.join("; ")}`);
  assert.equal(report.reachableEndings.length, 4);
  for (const id of EPISODE_WHOS_PAYING.endingIds) {
    assert.ok(report.reachableEndings.includes(id), `Missing reachable ending: ${id}`);
  }
});

test("full acceptance walkthrough: A1 -> Back -> A2 -> Explore -> B1 -> Back -> B2 reaches 4/4 and deduplicates", () => {
  resetMemoryFallbackForTests();
  const storage = createFakeStorage();
  const ep = EPISODE_WHOS_PAYING;

  let st = createInitialPlayerState(ep, loadDiscoveredEndings(ep.id, ep.endingIds, storage));
  assert.equal(st.discoveredEndings.length, 0);

  // Intro -> Choice 1 -> It's on me -> Choice 2 -> Go ahead -> A1
  st = playCurrentNodeToStop(ep, st);
  assert.equal(st.phase, "choosing");
  st = selectChoice(ep, st, "opt_on_me");
  st = playCurrentNodeToStop(ep, st);
  assert.equal(st.phase, "choosing");
  assert.equal(getCurrentBeat(ep, st).props.cakeCount, 2);

  st = selectChoice(ep, st, "opt_go_ahead");
  st = playCurrentNodeToStop(ep, st);
  assert.equal(st.phase, "ending");
  assert.equal(getCurrentNode(ep, st).ending.code, "A1");
  let saved = recordDiscoveredEnding(ep.id, getCurrentNode(ep, st).ending.id, ep.endingIds, storage);
  assert.equal(saved.length, 1);

  // Back to previous choice -> restores branch_A_on_me with 2 cakes -> pick A2
  st = goBackToPreviousChoice(ep, st);
  assert.equal(st.nodeId, "branch_A_on_me");
  assert.equal(st.phase, "choosing");
  assert.equal(getCurrentBeat(ep, st).props.cakeCount, 2);

  st = selectChoice(ep, st, "opt_just_bill");
  st = playCurrentNodeToStop(ep, st);
  assert.equal(st.phase, "ending");
  assert.equal(getCurrentNode(ep, st).ending.code, "A2");
  saved = recordDiscoveredEnding(ep.id, getCurrentNode(ep, st).ending.id, ep.endingIds, storage);
  assert.equal(saved.length, 2);

  // Explore other endings -> jumps straight to first choice without replaying intro
  st = exploreOtherEndings(ep, st);
  assert.equal(st.nodeId, ep.firstChoiceNodeId);
  assert.equal(st.phase, "choosing");

  // Pick Let's split it -> B1
  st = selectChoice(ep, st, "opt_split");
  st = playCurrentNodeToStop(ep, st);
  assert.equal(st.phase, "choosing");
  st = selectChoice(ep, st, "opt_cover_you");
  st = playCurrentNodeToStop(ep, st);
  assert.equal(st.phase, "ending");
  assert.equal(getCurrentNode(ep, st).ending.code, "B1");
  saved = recordDiscoveredEnding(ep.id, getCurrentNode(ep, st).ending.id, ep.endingIds, storage);
  assert.equal(saved.length, 3);

  // Back to previous choice -> B2
  st = goBackToPreviousChoice(ep, st);
  assert.equal(st.nodeId, "branch_B_split");
  assert.equal(st.phase, "choosing");
  st = selectChoice(ep, st, "opt_wash_dishes");
  st = playCurrentNodeToStop(ep, st);
  assert.equal(st.phase, "ending");
  assert.equal(getCurrentNode(ep, st).ending.code, "B2");
  saved = recordDiscoveredEnding(ep.id, getCurrentNode(ep, st).ending.id, ep.endingIds, storage);
  assert.equal(saved.length, 4);

  // Replaying B2 does not inflate count beyond 4/4, and reload preserves 4/4
  saved = recordDiscoveredEnding(ep.id, "B2_wash_dishes", ep.endingIds, storage);
  assert.equal(saved.length, 4);
  const reloaded = loadDiscoveredEndings(ep.id, ep.endingIds, storage);
  assert.equal(reloaded.length, 4);

  // Restart preserves discovered endings and increments runToken
  const prevToken = st.runToken;
  const restarted = restartEpisode(ep, st);
  assert.equal(restarted.nodeId, ep.startNodeId);
  assert.equal(restarted.beatIndex, 0);
  assert.equal(restarted.phase, "playing");
  assert.equal(restarted.discoveredEndings.length, 4);
  assert.ok(restarted.runToken > prevToken);
});

test("rapid double-tap choice lock and pause/resume guards work", () => {
  const ep = EPISODE_WHOS_PAYING;
  let st = createInitialPlayerState(ep, []);

  // Pause blocks advanceBeat
  const paused = togglePause(st);
  assert.equal(paused.paused, true);
  assert.equal(advanceBeat(ep, paused).beatIndex, paused.beatIndex);
  st = togglePause(paused);
  assert.equal(st.paused, false);

  // Reach choice 1 and attempt rapid double-tap
  st = playCurrentNodeToStop(ep, st);
  const firstPick = selectChoice(ep, st, "opt_on_me");
  assert.equal(firstPick.nodeId, "branch_A_on_me");
  assert.equal(firstPick.choiceLocked, true);
  const secondPick = selectChoice(ep, firstPick, "opt_split");
  assert.equal(secondPick.nodeId, "branch_A_on_me");
});

test("storage handles corrupted JSON and blocked localStorage via in-memory fallback", () => {
  resetMemoryFallbackForTests();
  const ep = EPISODE_WHOS_PAYING;
  const corrupt = createFakeStorage({ "koolo:duck-theater-v2:endings:v1": "{not-valid-json" });
  assert.deepEqual(Array.from(loadDiscoveredEndings(ep.id, ep.endingIds, corrupt)), []);

  const blocked = createFakeStorage({}, true);
  const afterBlocked = recordDiscoveredEnding(ep.id, "A1_bankrupt_friendship", ep.endingIds, blocked);
  assert.deepEqual(Array.from(afterBlocked), ["A1_bankrupt_friendship"]);
  assert.deepEqual(Array.from(loadDiscoveredEndings(ep.id, ep.endingIds, blocked)), ["A1_bankrupt_friendship"]);
});

test("standalone /demo/duck-theater route is lazy-loaded in App.tsx and cleans up speech on unmount", () => {
  const appSrc = fs.readFileSync(path.join(ROOT, "web-spa/src/App.tsx"), "utf8");
  assert.match(appSrc, /lazy\(\(\)=>import\("\.\/teacher\/duckTheaterV2\/DuckTheaterV2Page"\)\)/);
  assert.match(appSrc, /path="\/demo\/duck-theater"/);
  assert.match(appSrc, /!pathname\.startsWith\("\/demo\/"\)/);

  const pageSrc = fs.readFileSync(path.join(V2_DIR, "DuckTheaterV2Page.tsx"), "utf8");
  assert.match(pageSrc, /stopLearningSpeech\(\)/);
  assert.match(pageSrc, /prefers-reduced-motion:\s*reduce/);
  assert.match(pageSrc, /PIPER_CAT_VOICE_ID/);
  assert.match(pageSrc, /piperPitchScale:\s*0\.9/);
  assert.match(pageSrc, /pitch:\s*0\.72/);
  assert.match(pageSrc, /pitch:\s*1\.35/);
});

test("processed V2 WebP assets and manifest exist on disk", () => {
  const assetDir = path.join(ROOT, "web-spa/public/images/duck-theater-v2");
  const manifestPath = path.join(assetDir, "manifest.json");
  assert.ok(fs.existsSync(manifestPath), "Missing duck-theater-v2 manifest.json");
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  assert.ok(manifest.totalBytes > 0 && manifest.totalBytes < 1024 * 1024, `Unexpected V2 totalBytes: ${manifest.totalBytes}`);
  let total = 0;
  for (const [filename, meta] of Object.entries(manifest.files)) {
    assert.ok(fs.existsSync(path.join(assetDir, filename)), `Missing asset file: ${filename}`);
    const data = fs.readFileSync(path.join(assetDir, filename));
    assert.equal(data.length, meta.bytes, filename);
    assert.equal(createHash("sha256").update(data).digest("hex"), meta.sha256, filename);
    total += data.length;
  }
  assert.equal(total, manifest.totalBytes);
});

test("Route A integrates V2 interactive short into TheaterShelf, EnglishScenariosPage, and bridges back to café practice", () => {
  const shelfSrc = fs.readFileSync(path.join(ROOT, "web-spa/src/teacher/TheaterShelf.tsx"), "utf8");
  const scenariosSrc = fs.readFileSync(path.join(ROOT, "web-spa/src/teacher/EnglishScenariosPage.tsx"), "utf8");
  const pageSrc = fs.readFileSync(path.join(V2_DIR, "DuckTheaterV2Page.tsx"), "utf8");

  assert.match(shelfSrc, /to="\/demo\/duck-theater"/);
  assert.match(shelfSrc, /loadDiscoveredEndings/);
  assert.match(scenariosSrc, /to="\/demo\/duck-theater"/);
  assert.match(scenariosSrc, /loadDiscoveredEndings/);
  assert.match(pageSrc, /backTo\s*=\s*"\/teacher\/scenarios"/);
  assert.match(pageSrc, /to="\/teacher\/scenarios\/cafe-order"/);

  const scenarioShowSrc = fs.readFileSync(path.join(ROOT, "web-spa/src/teacher/ScenarioDuckCatShow.tsx"), "utf8");
  assert.match(scenarioShowSrc, /DuckTheaterV2Player/);
  assert.match(scenarioShowSrc, /scenarioToTheaterEpisode/);

  const cssSrc = fs.readFileSync(path.join(V2_DIR, "duckTheaterV2.css"), "utf8");
  assert.match(pageSrc, /createPortal\(content,\s*document\.body\)/);
  assert.match(pageSrc, /node\.choicePrompt/);
  assert.match(cssSrc, /z-index:\s*200/);

  const assetsSrc = fs.readFileSync(path.join(V2_DIR, "assets.ts"), "utf8");
  assert.match(assetsSrc, /shared_wave:.*loop:\s*false/);
  assert.match(assetsSrc, /shared_point:.*loop:\s*false/);
  assert.match(assetsSrc, /shared_shrug:.*loop:\s*false/);
  assert.match(assetsSrc, /shared_dance:.*loop:\s*true/);
});

const movement = loadTsModule("acting.ts", "actingAt, handshakeFrame, plateTop, progress");
const { actingAt, handshakeFrame, plateTop } = movement;
const { ENGLISH_SCENARIOS } = loadTsModule("../englishScenarios.ts", "ENGLISH_SCENARIOS");
const sceneActions = loadTsModule(
  "../scenarioTheaterScenes.ts", "resolveLineChoreography, resolveLineReactions, resolveScenarioStageTheme",
);
const { scenarioToTheaterEpisode } = loadTsModule("scenarioToEpisode.ts", "scenarioToTheaterEpisode", sceneActions);
const { loadTheaterV2Assets, DUCK_V2_POSE_MAP, CAT_V2_POSE_MAP } = loadTsModule(
  "assets.ts", "loadTheaterV2Assets, DUCK_V2_POSE_MAP, CAT_V2_POSE_MAP", { loadCanvasImage: async (src) => ({ src }) },
);

function beatsFor(episode) {
  return Object.values(episode.nodes).flatMap((node) => node.beats);
}

test("all cues are in time, load their art and keep still key poses under reduced motion", async () => {
  for (const ep of [EPISODE_WHOS_PAYING, ...ENGLISH_SCENARIOS.map((s) => scenarioToTheaterEpisode(s))]) {
    const loaded = await loadTheaterV2Assets(() => true, ep);
    const special = ep === EPISODE_WHOS_PAYING;
    for (const key of ["duck_acting", "waiter_acting", "handshake"]) {
      assert.equal(Boolean(loaded.sheets[key]), special, ep.id);
    }
    assert.equal(Boolean(loaded.props.wallet || loaded.props.player_hand || loaded.props.dishes_stack), false);
    for (const b of beatsFor(ep)) {
      let last = -1;
      assert.ok(loaded.scenes[b.scene], b.id);
      if (b.props?.centerProp) assert.ok(loaded.props[b.props.centerProp], b.id);
      for (const cue of b.cues ?? []) {
        assert.ok(last < cue.ms && cue.ms < b.durationMs, b.id);
        last = cue.ms;
        const shot = actingAt(b, cue.ms, false);
        if (cue.duck) assert.equal(shot.duck, cue.duck, b.id);
        if (cue.cat) assert.equal(shot.cat, cue.cat, b.id);
      }
      for (const ms of [0, ...(b.cues ?? []).map(c => c.ms), b.durationMs + 1000]) {
        const shot = actingAt(b, ms, false);
        assert.ok(loaded.sheets[DUCK_V2_POSE_MAP[shot.duck].sheet], b.id);
        assert.ok(loaded.sheets[CAT_V2_POSE_MAP[shot.cat].sheet], b.id);
        if (b.speaker === "cat") assert.notEqual(shot.duck, "shared_talk", b.id);
        if (b.speaker === "duck") assert.notEqual(shot.cat, "shared_talk", b.id);
        const still = actingAt(b, ms, true);
        assert.equal(still.duck, b.duckPose);
        assert.equal(still.cat, b.catPose);
        assert.equal(still.zoom, 1);
      }
    }
  }
});

test("cake order, missed grab, shared handshake, delayed discovery and individual dish landings", () => {
  const nodes = EPISODE_WHOS_PAYING.nodes;
  const byID = Object.fromEntries(beatsFor(EPISODE_WHOS_PAYING).map((b) => [b.id, b]));
  const at = (id, ms) => actingAt(byID[id], ms, false);
  assert.equal(at("a_two_cakes", 550).duck, "point_menu");
  assert.equal(at("a_two_cakes", 1200).duck, "two_please");
  assert.equal(at("a_cat_tease", 2250).duck, "hungry");
  assert.equal(nodes.ending_A1.beats.at(-1).props.cakeCount, 8);
  assert.deepEqual([0, 190, 400, 1130].map(ms => at("a2_duck_reach", ms).duck),
    ["ready_reach", "reach_cake", "lunge", "sulk"]);
  assert.deepEqual([0, 450, 630, 820, 1060, 2100, 5500].map(handshakeFrame), [0, 2, 3, 4, 5, 6, 7]);
  assert.equal(at("b1_sneaky_wallet", 580).duck, "peek_wallet");
  assert.equal(at("b1_sneaky_wallet", 1450).cat, "notice");
  assert.equal(at("b1_sneaky_wallet", 1450).duck, "sneaky_wallet");
  assert.equal(at("b1_sneaky_wallet", 1700).duck, "wallet_shock");
  assert.equal(at("b1_caught_hide", 275).duck, "hide_wallet");
  assert.equal(at("b1_caught_hide", 5000).duck, "guilty_grin");
  assert.deepEqual(Array.from(nodes.ending_B2.beats, b => b.props.dirtyDishesCount), [2, 1, 7, 7]);
  assert.equal(plateTop(0, 7, 0, false), plateTop(0, 1, 0, false));
  assert.ok(plateTop(4, 7, 300, false) < plateTop(4, 7, 1000, false));
  assert.equal(plateTop(6, 7, 0, true), plateTop(6, 7, 1000, false));
});

test("every lesson keeps its original question and answers, with distinct reactions and a spoken evidence replay", () => {
  const positions = new Set();
  const reactions = new Set();
  let catLines = 0;
  for (const scenario of ENGLISH_SCENARIOS) {
    const ep = scenarioToTheaterEpisode(scenario);
    assert.equal(validateEpisodeGraph(ep).valid, true, scenario.slug);
    const { scene_act: scene, ending_oops: oops, ending_smooth: smooth } = ep.nodes;
    const question = scenario.questions[0];
    assert.equal(scene.choicePrompt, question.prompt);
    const correct = scene.choices.findIndex(c => c.nextNodeId === "ending_smooth");
    assert.equal(scene.choices[correct].labelEn, question.options[question.correctIndex]);
    positions.add(correct);
    const act = scene.beats.slice(1);
    for (const [i, b] of act.entries()) {
      assert.equal(b.lineEn, scenario.lines[i][1]);
      if (b.speaker === "cat") catLines++;
      else assert.equal(actingAt(b, b.durationMs - 1, false).duck, "shared_talk", b.id);
    }
    for (const ending of [smooth, oops]) {
      const spoken = ending.beats.find(b => b.lineEn);
      assert.ok(spoken.lineEn && spoken.lineZh);
      reactions.add(spoken.lineEn);
    }
    const quote = oops.beats.at(-1);
    assert.ok(act.some(b => b.speaker === quote.speaker && b.lineEn === quote.lineEn && b.lineZh === quote.lineZh));
    assert.equal(oops.ending.chosenPath.at(-1).en, question.options[question.correctIndex]);
  }
  assert.equal(positions.size, 2);
  assert.ok(catLines >= 90);
  assert.equal(reactions.size, ENGLISH_SCENARIOS.length * 2);
});
