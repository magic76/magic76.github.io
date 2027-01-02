import assert from "node:assert/strict";
import fs from "node:fs";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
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
  assert.match(pageSrc, /duckSpeechDelivery\(\{ id: beat.id, speaker: cat \? "cat" : "duck" \}/);
  assert.match(pageSrc, /const syncVoiceTimeline = Boolean\(beat.lineEn\)/);
  assert.match(pageSrc, /preparePiperSpeech\(next.lineEn, "normal", direction.rateScale, direction.piperPitchScale, direction.piperVoiceId\)/);
  assert.match(pageSrc, /<DuckChalkText key=\{beatKey\} text=\{beat.lineEn\} phrases=\{episode.phraseComparisons.map\(\(item\) => item.en\)\} quiz=\{state.phase === "choosing"\}/);
  assert.match(pageSrc, /voiceIndex: cat \? 1 : 0/);
  assert.match(pageSrc, /piperVoiceId: cat \? PIPER_CAT_VOICE_ID : undefined/);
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

test("TheaterShelf and EnglishScenariosPage focus on the 30 V2 scenario theaters (Who's Paying entry retired)", () => {
  const shelfSrc = fs.readFileSync(path.join(ROOT, "web-spa/src/teacher/TheaterShelf.tsx"), "utf8");
  const scenariosSrc = fs.readFileSync(path.join(ROOT, "web-spa/src/teacher/EnglishScenariosPage.tsx"), "utf8");
  const pageSrc = fs.readFileSync(path.join(V2_DIR, "DuckTheaterV2Page.tsx"), "utf8");

  assert.doesNotMatch(shelfSrc, /to="\/demo\/duck-theater"/);
  assert.doesNotMatch(scenariosSrc, /to="\/demo\/duck-theater"/);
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
const { loadTheaterV2Assets, DUCK_V2_POSE_MAP, CAT_V2_POSE_MAP, SCENE_BG_URLS } = loadTsModule(
  "assets.ts", "loadTheaterV2Assets, DUCK_V2_POSE_MAP, CAT_V2_POSE_MAP, SCENE_BG_URLS", { loadCanvasImage: async (src) => ({ src }) },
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

test("rescheduling and new everyday scenes expand dialogue, preserve the quiz and anchor replay by authored ID", () => {
  const scenario = ENGLISH_SCENARIOS.find(s => s.slug === "rescheduling");
  assert.equal(scenario.lines.length, 12);
  const newScenes={"cafe-order":"small-latte","weekend-plans":"after-lunch","restaurant-booking":"table-two","airport-check-in":"london","hotel-check-in":"two-nights","asking-directions":"turn-left","shopping-clothes":"medium","train-tickets":"return-ticket","lost-suitcase":"carousel","pharmacy-sunscreen":"sunscreen","hotel-checkout":"room-305","museum-visit":"ten-am","project-update":"design-done","online-meeting":"screen","job-interview":"three-years","meeting-feedback":"clear-agenda","product-demo":"dashboard","support-followup":"ticket-248","deadline-discussion":"review","remote-onboarding":"start-monday","invoice-correction":"wrong-address","grocery-shopping":"aisle-three","booking-haircut":"tuesday","apartment-maintenance":"kitchen-tap","fitness-class":"beginner-yoga","school-open-day":"saturday","parcel-delivery":"tomorrow","neighbor-noise":"loud-music","library-renewal":"renew"};
  assert.ok(ENGLISH_SCENARIOS.filter(s => s !== scenario && !newScenes[s.slug]).every(s => s.lines.length === 6 && s.lines.every(l => l.length === 3)));
  for(const [slug,evidenceId] of Object.entries(newScenes)){
    const authored=ENGLISH_SCENARIOS.find(s=>s.slug===slug);
    assert.equal(authored.lines.length,10,slug);
    assert.equal(new Set(authored.lines.map(l=>l[3])).size,10,slug);
    assert.ok(authored.lines.every((l,i)=>l[0]===i%2&&l[1].trim()&&l[2].trim()),slug);
    if((authored.track==="travel"&&!["cafe-order","restaurant-booking"].includes(slug))||authored.track==="business"){
      assert.ok(authored.lines.every(l=>Number.isInteger(l[4])&&l[4]>=0&&l[4]<=5),slug);
      assert.ok(authored.lines.slice(0,-1).every(l=>l[4]<5),slug);
    }
    const expanded=scenarioToTheaterEpisode(authored);
    const evidence=expanded.nodes.scene_act.beats.find(b=>b.id===slug+"_line_"+evidenceId);
    assert.equal(expanded.nodes.ending_oops.beats.at(-1).lineEn,evidence.lineEn,slug);
    assert.equal(expanded.nodes.ending_oops.ending.closingLineEn,evidence.lineEn,slug);
    assert.equal(expanded.nodes.ending_smooth.beats.filter(b=>b.lineEn).length,3,slug);
    assert.equal(expanded.nodes.ending_oops.beats.filter(b=>b.lineEn).length,3,slug);
    const reorder={...authored,lines:[authored.lines.at(-1),...authored.lines.slice(0,-1)]};
    assert.equal(scenarioToTheaterEpisode(reorder).nodes.ending_oops.beats.at(-1).lineEn,evidence.lineEn,slug);
    for(const choice of ["opt_natural","opt_funny"]){
      let st=playCurrentNodeToStop(expanded,createInitialPlayerState(expanded,[]));
      assert.equal(st.phase,"choosing",slug);
      st=playCurrentNodeToStop(expanded,selectChoice(expanded,st,choice));
      assert.equal(st.phase,"ending",slug);
      assert.equal(getCurrentNode(expanded,st).ending.chosenPath[0].en,expanded.nodes.scene_act.choices.find(c=>c.id===choice).labelEn,slug);
    }
  }
  assert.equal(new Set(scenario.lines.map(l => l[3])).size, 12);
  assert.ok(scenario.lines.every((line, i) => line[0] === i % 2 && line[1].trim() && line[2].trim()));
  const ep = scenarioToTheaterEpisode(scenario);
  const {scene_act, ending_smooth, ending_oops} = ep.nodes;
  const evidence = scene_act.beats.find(b => b.id === "rescheduling_line_work_late");
  assert.equal(evidence.lineEn, "Yes, I have to work late.");
  assert.equal(scene_act.beats.find(b => b.id === "rescheduling_line_suggest_six").lineEn, "Friday works for me. Shall we meet at six?");
  assert.equal(ending_oops.beats.at(-1).lineEn, evidence.lineEn);
  assert.equal(ending_oops.ending.closingLineEn, evidence.lineEn);
  const reordered = {...scenario, lines: [scenario.lines[4], ...scenario.lines.slice(0,4), ...scenario.lines.slice(5)]};
  assert.equal(scenarioToTheaterEpisode(reordered).nodes.ending_oops.beats.at(-1).lineEn, evidence.lineEn);
  for (const [choiceId, expected] of [["opt_natural", ending_smooth], ["opt_funny", ending_oops]]) {
    let state = playCurrentNodeToStop(ep, createInitialPlayerState(ep, []));
    state = selectChoice(ep, state, choiceId);
    state = playCurrentNodeToStop(ep, state);
    assert.equal(state.phase, "ending");
    assert.equal(getCurrentNode(ep, state), expected);
    const spoken = expected.beats.filter(b => b.lineEn);
    assert.deepEqual(Array.from(spoken, b => b.speaker), ["duck", "cat", "duck"]);
    assert.equal(scene_act.choices.find(c => c.id === choiceId).labelEn, expected.ending.chosenPath[0].en);
  }
  assert.match(ending_oops.beats[1].lineEn, /Traveling/);
  assert.match(ending_smooth.beats[2].lineEn, /Friday at six/);
});

test("theater waits for actual audio progress, recovers blocked or stalled audio and cancels old requests", async () => {
  let now = 0, nextId = 0;
  const timers = new Map();
  const clock = {
    setTimeout: (fn, delay) => { timers.set(++nextId, {fn, time: now + delay}); return nextId; },
    clearTimeout: id => timers.delete(id),
    Date: {now: () => now},
  };
  const tick = ms => {
    const end = now + ms;
    for (;;) {
      const upcoming = [...timers].sort((a,b) => a[1].time-b[1].time)[0];
      if (!upcoming || upcoming[1].time > end) break;
      now = upcoming[1].time;
      timers.delete(upcoming[0]);
      upcoming[1].fn();
    }
    now = end;
  };
  const { startTheaterSpeech } = loadTsModule("playback.ts", "startTheaterSpeech", clock);
  let stops = 0, speaking = 0;
  const stop = () => { stops++; };
  const audio = {currentTime: 0, ended: false};
  let endAudio;
  const speech = startTheaterSpeech("A substantially longer sentence", onPlayback => {
    onPlayback(audio); return new Promise(resolve => { endAudio = resolve; });
  }, stop, () => speaking++);
  let finished = false;
  void speech.done.then(() => { finished = true; });
  for (let i=0; i<20; i++) { audio.currentTime++; tick(1000); }
  await Promise.resolve();
  assert.equal(finished, false);
  assert.equal(stops, 0);
  audio.ended = true;
  endAudio();
  await speech.done;
  assert.equal(speaking, 1);
  // No playback callback (a blocked browser or a stalled worker).
  let late;
  const blocked = startTheaterSpeech("Blocked", onPlayback => {
    late = onPlayback; return new Promise(() => {});
  }, stop, () => speaking++);
  tick(12000); await blocked.done;
  late(); assert.equal(speaking, 1); assert.equal(stops, 1);
  const stalled = startTheaterSpeech("Stalled", onPlayback => {
    onPlayback({currentTime: 0, ended: false}); return new Promise(() => {});
  }, stop);
  tick(8000); await stalled.done; assert.equal(stops, 2);
  const cancelled = startTheaterSpeech("Paused or muted", () => new Promise(() => {}), stop);
  cancelled.cancel(); await cancelled.done;
  tick(60000); assert.equal(stops, 3); assert.equal(timers.size, 0);
});


test("all 30 theater covers are distinct optimized 16:10 WebPs rendered with current Godot rigs", () => {
  const folder = path.join(ROOT, "web-spa/public/images/theater-covers");
  const slugs = ENGLISH_SCENARIOS.map(s => s.slug);
  const expected = Array.from(slugs, slug => slug + ".webp").sort();
  assert.deepEqual(fs.readdirSync(folder).sort(), expected);
  const directives = JSON.parse(execFileSync(process.execPath, ["scripts/theater-cover-directives.mjs"], {
    cwd: ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"],
  }));
  assert.deepEqual(Object.keys(directives), Array.from(slugs));
  const digests = new Set();
  let total = 0;
  for (const scenario of ENGLISH_SCENARIOS) {
    const bytes = fs.readFileSync(path.join(folder, scenario.slug + ".webp"));
    assert.equal(bytes.toString("ascii", 0, 4), "RIFF");
    assert.equal(bytes.toString("ascii", 8, 16), "WEBPVP8 ");
    assert.equal(bytes.readUInt16LE(26) & 0x3fff, 480);
    assert.equal(bytes.readUInt16LE(28) & 0x3fff, 300);
    assert.ok(bytes.length <= 40 * 1024, scenario.slug);
    total += bytes.length;
    digests.add(createHash("sha256").update(bytes).digest("hex"));
    const shot = directives[scenario.slug];
    assert.equal(shot.coat, "star");
    assert.equal(shot.outfit, "star");
    assert.equal(shot.scene, sceneActions.resolveScenarioStageTheme(scenario).backdrop);
    assert.equal(shot.reducedMotion, true);
    assert.equal(shot.playing, false);
    for (const url of [shot.bgUrl, ...Object.values(shot.propUrls)]) {
      assert.ok(fs.existsSync(path.join(ROOT, "web-spa/public", url)), url);
    }
  }
  assert.equal(digests.size, ENGLISH_SCENARIOS.length);
  assert.ok(total <= 800 * 1024, `Cover budget: ${total} bytes`);
  assert.equal(directives["online-meeting"].props.centerProp, "laptop");
  assert.equal(directives.rescheduling.props.centerProp, "laptop");
});

test("theater sets match their locations and the grocery basket is revealed only on the correct payoff", async () => {
  const cases = { "hotel-check-in": "hotel", "hotel-checkout": "hotel", "shopping-clothes": "clothes",
    "grocery-shopping": "grocery", "library-renewal": "library" };
  for (const [slug,scene] of Object.entries(cases)) {
    const episode = scenarioToTheaterEpisode(ENGLISH_SCENARIOS.find(s=>s.slug===slug));
    assert.ok(beatsFor(episode).every(beat=>beat.scene===scene), slug);
    const assets=await loadTheaterV2Assets(()=>true,episode);
    assert.deepEqual(Object.keys(assets.scenes),[scene]);
    assert.ok(fs.existsSync(path.join(ROOT,"web-spa/public",SCENE_BG_URLS[scene])));
    if (scene==="grocery") {
      assert.ok(assets.props.grocery_basket);
      assert.ok(episode.nodes.ending_smooth.beats.some(b=>b.props?.centerProp==="grocery_basket"));
      assert.ok(episode.nodes.scene_act.beats.every(b=>!b.props?.centerProp));
      assert.ok(episode.nodes.ending_oops.beats.every(b=>b.props?.centerProp!=="grocery_basket"));
    }
    if (scene==="clothes") assert.ok(beatsFor(episode).every(b=>b.props?.centerProp!=="box"));
  }
});
