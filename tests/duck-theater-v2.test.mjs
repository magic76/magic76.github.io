import assert from "node:assert/strict";
import fs from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import path from "node:path";
import test from "node:test";
import vm from "node:vm";

const ROOT = process.cwd();
const V2_DIR = path.join(ROOT, "web-spa/src/teacher/duckTheaterV2");

function loadTsModule(relPath, exportNames) {
  const fullPath = path.join(V2_DIR, relPath);
  const raw = fs.readFileSync(fullPath, "utf8");
  const stripped = stripTypeScriptTypes(raw, { mode: "strip" })
    .replace(/^import\s+[\s\S]*?from\s+["'][^"']+["'];?\s*$/gm, "")
    .replace(/\bexport\s+(?=(?:const|function|let|var)\b)/g, "");
  const api = {};
  vm.runInNewContext(`${stripped}\nObject.assign(api, { ${exportNames} });`, { api });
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
  for (const filename of Object.keys(manifest.files)) {
    assert.ok(fs.existsSync(path.join(assetDir, filename)), `Missing asset file: ${filename}`);
  }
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
});
