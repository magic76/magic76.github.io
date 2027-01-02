const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { stripTypeScriptTypes } = require("node:module");
const path = require("node:path");
const vm = require("node:vm");

const source = stripTypeScriptTypes(readFileSync(path.join(__dirname, "../web-spa/src/live/useLiveSession.ts"), "utf8"))
  .replace(/\bimport\s*(\{[^}]*\})\s*from\s*("[^"]+");/g, "const $1 = require($2);")
  .replace('import("./adminLiveModel")', 'Promise.resolve(require("./adminLiveModel"))')
  .replace("export function useLiveSession", "exports.useLiveSession = function useLiveSession");

const captionLanguages = vm.runInNewContext(
  ["teacher/targetLanguages.ts", "live/inputTranscriptionLanguageCodes.ts"].map(file =>
    stripTypeScriptTypes(readFileSync(path.join(__dirname, "../web-spa/src", file), "utf8"))
      .replace(/^import .*$/gm, "").replace(/^export /gm, "")
  ).join("\n") + "\n({inputTranscriptionLanguageCodes})"
);

function deferred() {
  let resolve, reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}

function harness({
  ensureLive = async () => {},
  startSession = async () => {},
  stopSession = async () => {},
  teacherReport,
  storage = new Map(),
  key = "test-key",
  requestPaidVoiceGrant = async () => null,
  reconnectMemberVoice = async () => null,
  memoryEnabled = false, speakingPace,
  checkpointStorage = new Map(), memberId = null, realQuotaRefresh = false,
} = {}) {
  const sessions = [], saved = [], slots = [], cleanups = [], sockets = [], usage = [], memoryWrites = [];
  let cursor = 0, effects = 0, callsToEnsureLive = 0;
  let config = { pageKey: "friend-zoe", title: "Zoe", system: "", openingPrompt: "", voice: "Zoe" };
  const exports = {};
  const react = {
    useRef(value) { return slots[cursor++] ??= { current: value }; },
    useState(initial) {
      const index = cursor++;
      if (!(index in slots)) slots[index] = typeof initial === "function" ? initial() : initial;
      return [slots[index], value => { slots[index] = typeof value === "function" ? value(slots[index]) : value; }];
    },
    useCallback(fn, deps) {
      const index = cursor++;
      const previous = slots[index];
      if (deps && previous && previous.deps && deps.length === previous.deps.length &&
          deps.every((value, i) => Object.is(value, previous.deps[i]))) return previous.fn;
      slots[index] = { fn, deps };
      return fn;
    },
    useMemo(fn) { return fn(); },
    useSyncExternalStore(_subscribe,getSnapshot) { return getSnapshot(); },
    useEffect(fn) {
      const index = effects++;
      if (!(index in cleanups)) cleanups[index] = fn();
    },
  };
  class Session {
    constructor(options) { this.options = options; this.stops = []; sessions.push(this); }
    async start() {
      if(this.options.deps?.WebSocket){
        this.socket=new this.options.deps.WebSocket();
        if(realQuotaRefresh)this.socket.addEventListener("close",()=>this.options.onTerminal({state:"stopped"}));
      }
      if(this.options.onMicMuted)this.options.onMicMuted();
      await startSession(this);
      this.running = this.ready = true;
      this.options.onState("ready");
    }
    async stop(options) {
      this.stops.push(options.reason);
      await stopSession(this);
      this.running = this.ready = false;
    }
    interrupt() { return this.interruptAccepted !== false; }
    toggleMic(){this.micMuted=!this.micMuted;this.options.onMicMuted?.();}
    setVolume(value) { this.volume = value; }
    getDurationMs() { return 1000; }
  }
  class Socket extends EventTarget{
    readyState=0;bufferedAmount=0;
    constructor(endpoint,protocols){super();this.endpoint=endpoint;this.protocols=protocols;sockets.push(this)}
    send(){}
    close(){this.readyState=3;const event=new Event("close");Object.defineProperty(event,"code",{value:1000});this.dispatchEvent(event)}
    receive(value){this.dispatchEvent(new MessageEvent("message",{data:JSON.stringify(value)}))}
  }
  const handoffs=[];
  const events = new EventTarget(), timeouts = new Map();
  let nextTimeout = 0;
  const window = {
    addEventListener: events.addEventListener.bind(events), removeEventListener: events.removeEventListener.bind(events), dispatchEvent:events.dispatchEvent.bind(events),
    CrewLive: { Session,logVoiceHandoff:(stage,ms)=>handoffs.push([stage,ms]) }, CrewTeacherReport: teacherReport, WebSocket:Socket,location:{host:"koolo.app",origin:"https://koolo.app",search:""},
    sessionStorage:{getItem:key=>checkpointStorage.get(key)??null,setItem:(key,value)=>checkpointStorage.set(key,value),removeItem:key=>checkpointStorage.delete(key)},
    localStorage: { getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value) },
    setInterval: () => 0,
    setTimeout(fn, wait) { const id = ++nextTimeout; timeouts.set(id, {fn, wait}); return id; },
    clearTimeout(id) { timeouts.delete(id); },
  };
  let account = {fetchAccountSession:async()=>({enabled:true,user:memberId?{id:memberId}:null}),getAssessmentMemberId:()=>memberId,subscribeAssessmentMember:()=>()=>{}};
  let guestTrial = {GUEST_TOKEN_ENDPOINT:"https://p.koolo.app/api/guest/token",invalidateGuestTrialConfig(){}};
  if(realQuotaRefresh){
    const loadModule=(file, dependencies={})=>{
      const output={};
      const compiled=stripTypeScriptTypes(readFileSync(path.join(__dirname,"../web-spa/src/lib",file),"utf8"))
        .replace(/\bimport\s*(\{[^}]*\})\s*from\s*("[^"]+");/g,"const $1 = require($2);")
        .replace(/\bexport (async function|function|const) (\w+)/g,(_,kind,name)=>kind==="const"?`const ${name} = exports.${name}`:`const ${name} = exports.${name} = ${kind} ${name}`);
      vm.runInNewContext(compiled,{exports:output,window,fetch:async()=>({ok:true,json:async()=>({enabled:true,user:memberId?{id:memberId}:null})}),require:name=>{assert.ok(Object.hasOwn(dependencies,name),name);return dependencies[name]}});
      return output;
    };
    account=loadModule("accountSession.ts");
    guestTrial=loadModule("guestTrial.ts",{"./accountSession":account,"./platform":{isCrewAndroidShell:()=>false}});
    // A mounted quota subscriber may independently invalidate on this event.
    window.addEventListener("crew:guest-trial-used",guestTrial.invalidateGuestTrialConfig);
  }
  const relayAdapter = {};
  const relaySource = stripTypeScriptTypes(readFileSync(path.join(__dirname, "../web-spa/src/lib/meteredGuestVoice.ts"), "utf8"))
  .replace(/\bimport\s*(\{[^}]*\})\s*from\s*("[^"]+");/g, "const $1 = require($2);")
    .replace("export {isMeteredVoiceToken};", "exports.isMeteredVoiceToken=isMeteredVoiceToken;")
    .replace("export function openMeteredGuestSocket(", "const openMeteredGuestSocket = exports.openMeteredGuestSocket = function openMeteredGuestSocket(")
    .replace("export function meteredGuestOptions(", "exports.meteredGuestOptions = function meteredGuestOptions(");
  const relayDeps = {
    "./meteredGuestSocket.mjs": require("../web-spa/src/lib/meteredGuestSocket.mjs"),
    "./guestTrial": guestTrial,
  };
  vm.runInNewContext(relaySource,{exports:relayAdapter,window,Event,require:name=>{assert.ok(Object.hasOwn(relayDeps,name),name);return relayDeps[name]}});
  const deps = {
    react,
    "../store/teacherStore": { useTeacherStore: { getState: () => ({speakingPace}) } },
    "../analytics/usage": { trackUsageEvent: (name,detail) => usage.push({name,detail}) },
    "../teacher/studentMemory": {
      getPersonalMemoryEpoch: () => 0, reportMemoryContext: () => [],
      ingestStudentReport: () => memoryWrites.push("report"), personalMemoryEnabled: () => memoryEnabled,
    },
    "../lib/accountSession": account,
    "../teacher/speakingLevelMemory": { effectiveSpeakingLevel: () => "beginner", recordSpeakingLevel: () => memoryWrites.push("level") },
    "./promptInspection": { promptSetupObserver: () => undefined },
    "./callCheckpoint.mjs": require("../web-spa/src/live/callCheckpoint.mjs"),
    "./adminLiveModel": { resolveAdminLiveModel: async () => null },
    "./characterVoices": { resolveCharacterVoice: async (_role,voice) => voice },
    "./turnTiming": { turnTimingForLevel: () => undefined },
    "../lib/runtime": {
      geminiKey: () => key,
      ensureLive: () => { callsToEnsureLive++; return ensureLive(); },
      ensureTeacherServices: async () => {},
      saveLive: (key, item) => saved.push({ key, item }),
    },
    // Execute the actual relay adapter below; mock only its guest-config I/O.
    "../lib/guestTrial":guestTrial,
    "../lib/meteredGuestVoice": relayAdapter,
    "../lib/paidVoice": {requestPaidVoiceGrant},
    "./reconnectMemberVoice": {reconnectMemberVoice},
    "./paidVoiceContinuation.mjs": require("../web-spa/src/live/paidVoiceContinuation.mjs"),
    "./callConnectionQuality.mjs":require("../web-spa/src/live/callConnectionQuality.mjs"),
    "./conversationFlow": { ConversationFlowState: class { observe() {} } },
    "./grounding": {},
    "./sessionRecall.mjs": require("../web-spa/src/live/sessionRecall.mjs"),
    "./learningFeedback.mjs": require("../web-spa/src/live/learningFeedback.mjs"),
    "./inputTranscriptionLanguageCodes": captionLanguages,
    "./secondLiveProvider": {correctWithProvider:async()=>[]},
    "./englishAssessment.mjs": require("../web-spa/src/live/englishAssessment.mjs"),
    "./assessmentMeta.mjs": require("../web-spa/src/live/assessmentMeta.mjs"),
    // Outside the embedded LG TV route, the optional remote microphone is absent.
    // Keep the VM lifecycle harness loading the actual hook with the same opt-in default.
    "../tv/remoteMic": { getLgRemoteMic: () => undefined },
  };
  const checkpointHook=stripTypeScriptTypes(readFileSync(path.join(__dirname,"../web-spa/src/live/useCallCheckpoint.ts"),"utf8"))
    .replace(/\bimport\s*(\{[^}]*\})\s*from\s*("[^"]+");/g,"const $1 = require($2);")
    .replace("export function useCallCheckpoint","exports.useCallCheckpoint = function useCallCheckpoint");
  const checkpointExports={};
  vm.runInNewContext(checkpointHook,{exports:checkpointExports,window,require:name=>{assert.ok(Object.hasOwn(deps,name),name);return deps[name]}});
  deps["./useCallCheckpoint"]=checkpointExports;
  const helperCode=stripTypeScriptTypes(readFileSync(path.join(__dirname,"../web-spa/src/live/liveSessionHelpers.ts"),"utf8"))
    .replace(/^import\s+type\s+.*$/gm,"")
    .replace(/\bexport\s+(const|function)\s+(\w+)/g,"$1 $2")
    +"\nObject.assign(exports,{CALL_VOLUME_KEY,DEFAULT_CALL_VOLUME,readCallVolume,saveCallVolume,resumeReply,uiMessage,classifyError});";
  const helperExports={};
  vm.runInNewContext(helperCode,{exports:helperExports,window});
  deps["./liveSessionHelpers"]=helperExports;
  vm.runInNewContext(source, {
    exports, window, performance, AbortSignal, Event, require: name => {assert.ok(Object.hasOwn(deps,name),name);return deps[name]}, clearInterval: () => {},
  });
  return {
    handoffs, sessions, saved, sockets, usage, memoryWrites, account, callsToEnsureLive: () => callsToEnsureLive,
    render(changes) { Object.assign(config, changes); cursor = effects = 0; return exports.useLiveSession({ ...config }); },
    runTimeouts(wait) {
      for (const [id, item] of [...timeouts]) if (item.wait === wait && timeouts.delete(id)) item.fn();
    },
    pageEvent(type, persisted = true) {
      const event = Object.assign(new Event(type), { persisted });
      events.dispatchEvent(event);
    },
    unmount() { for (const cleanup of cleanups) cleanup?.(); },
  };
}


test("teacher roleplay passes native and study languages to caption setup", async () => {
  const app = harness();
  await app.render({pageKey:"teacher", roleplay:true, language:"英文", nativeLanguage:"zh-TW"}).start();
  assert.deepEqual(Array.from(app.sessions[0].options.teacherCaptionLanguages), ["zh-TW", "en-US"]);
  await app.render().stop();
});

test("teacher voice with no transcript shows retry without closing or repeating the turn", async () => {
  const app = harness();
  await app.render({pageKey:"teacher", courseTeaching:true, manualSpeaking:true, automaticSpeaking:true}).start();
  const session = app.sessions[0], options = session.options;
  assert.equal(options.retryUnheardSpeech,true);
  options.onReadingPhase("reading");
  options.onVoiceActivityEnd();
  options.onReadingPhase("reviewing");
  assert.equal(app.render().captionMedia.recognizingPending, true);
  assert.equal(app.render().voicePhase, "processing");
  assert.equal(options.canRetrySpeech(), false);
  app.runTimeouts(8000);
  assert.equal(options.canRetrySpeech(), true);
  assert.equal(app.render().captionMedia.recognizingPending, false);
  assert.equal(app.render().voicePhase, "no-transcript");
  assert.equal(app.render().state, "listening");
  assert.deepEqual(session.stops, []);
  assert.equal(app.render().interrupt(), true);
  assert.equal(app.render().voicePhase, "idle");
  await app.render().stop();
});

test("teacher voice retry hint is canceled by real response or a new turn", async () => {
  for (const progress of [
    options => options.onInputTranscript("I play tennis"),
    options => options.onOutputTranscript("Good example"),
    options => options.onSpeaking(true),
    options => options.onReadingPhase("reading"),
  ]) {
    const app = harness();
    await app.render({pageKey:"teacher", manualSpeaking:true, automaticSpeaking:false}).start();
    const {options} = app.sessions[0];
    options.onReadingPhase("reading");
    options.onVoiceActivityEnd();
    options.onReadingPhase("reviewing");
    progress(options);
    app.runTimeouts(8000);
    assert.notEqual(app.render().voicePhase, "no-transcript");
    assert.equal(app.render().captionMedia.recognizingPending, false);
    await app.render().stop();
  }
});

test("two starts during the first runtime load open a single Live session", async () => {
  const runtime = deferred(), app = harness({ ensureLive: () => runtime.promise });
  const live = app.render();
  const first = live.start(), second = live.start();
  assert.equal(app.render().state, "requesting-mic");
  assert.equal(app.callsToEnsureLive(), 1);
  runtime.resolve();
  await Promise.all([first, second]);
  assert.equal(app.sessions.length, 1);
  await live.stop();
});

test("unmount during runtime loading prevents a late start", async () => {
  const runtime = deferred(), app = harness({ ensureLive: () => runtime.promise });
  const live = app.render();
  const start = live.start();
  app.unmount();
  runtime.resolve();
  await start;
  assert.equal(app.sessions.length, 0);
});

test("explicit stop during runtime loading cancels the first attempt and permits retry", async () => {
  const firstRuntime = deferred(), secondRuntime = deferred();
  const pending = [firstRuntime, secondRuntime];
  const app = harness({ ensureLive: () => pending.shift().promise });
  const live = app.render();
  const first = live.start();
  assert.equal(await live.stop(), null);
  const retry = live.start();
  secondRuntime.resolve();
  await retry;
  firstRuntime.reject(new Error("stale runtime failure"));
  await first;
  assert.equal(app.sessions.length, 1);
  assert.equal(app.render().state, "listening");
  await live.stop();
  assert.deepEqual(app.sessions[0].stops, ["user-stop"]);
});

test("a call cannot start during explicit cleanup and retired callbacks cannot alter the next call", async () => {
  const cleanup = deferred();
  const app = harness({ stopSession: session => session === app.sessions[0] ? cleanup.promise : Promise.resolve() });
  const live = app.render();
  await live.start();
  const stopped = live.stop();
  const repeatStop = live.stop();
  await live.start();
  assert.equal(app.sessions.length, 1);
  cleanup.resolve();
  await Promise.all([stopped, repeatStop]);
  await live.start();
  app.sessions[0].options.onError(new Error("stale"));
  app.sessions[0].options.onTerminal({ state: "error" });
  app.sessions[0].options.onInputTranscript("stale");
  assert.equal(app.render().state, "listening");
  assert.equal(app.render().input, "");
  await live.stop();
  assert.deepEqual(app.sessions.map(session => session.stops), [["user-stop"], ["user-stop"]]);
});

test("unmount during session startup closes the acquired session exactly once", async () => {
  const setup = deferred(), constructed = deferred();
  const app = harness({ startSession: () => { constructed.resolve(); return setup.promise; } });
  const live = app.render();
  const start = live.start();
  await constructed.promise;
  app.unmount();
  setup.reject(new Error("startup canceled"));
  await start;
  assert.deepEqual(app.sessions[0].stops, ["page-leave"]);
  assert.equal(app.render().state, "requesting-mic");
});

test("returning to an idle cached page permits a fresh manual call", async () => {
  const app = harness(), live = app.render();
  app.pageEvent("pagehide");
  app.pageEvent("pageshow", false);
  await live.start();
  assert.equal(app.callsToEnsureLive(), 0);
  app.pageEvent("pageshow");
  assert.equal(app.render().state, "idle");
  assert.equal(app.callsToEnsureLive(), 0);
  await live.start();
  assert.equal(app.render().state, "listening");
  await live.stop();
});

test("restoring an active call waits for release and does not resume the old microphone", async () => {
  const releasing = deferred();
  const app = harness({ stopSession: () => releasing.promise }), live = app.render();
  await live.start();
  const old = app.sessions[0], turn = { input: "hello", output: "hi" };
  old.options.onTranscriptTurn(turn, [turn]);
  app.pageEvent("pagehide");
  app.pageEvent("pageshow");
  assert.equal(app.render().state, "ending");
  await live.start();
  assert.equal(app.sessions.length, 1);
  releasing.resolve();
  await new Promise(setImmediate);
  assert.equal(app.render().state, "ended");
  assert.equal(app.render().micEnabled, false);
  assert.deepEqual(old.stops, ["page-leave"]);
  assert.equal(app.saved.length, 1);
  await live.start();
  old.options.onTerminal({ state: "error" });
  assert.equal(app.render().state, "listening");
  assert.equal(app.sessions.length, 2);
  await live.stop();
});

test("a cached page cannot finish an obsolete startup or revive an unmounted hook", async () => {
  const runtime = deferred(), app = harness({ ensureLive: () => runtime.promise }), live = app.render();
  const pending = live.start();
  app.pageEvent("pagehide");
  app.pageEvent("pageshow");
  runtime.resolve();
  await pending;
  assert.equal(app.sessions.length, 0);
  await live.start();
  app.pageEvent("pagehide");
  app.pageEvent("pageshow");
  app.unmount();
  app.pageEvent("pageshow");
  await new Promise(setImmediate);
  await live.start();
  assert.deepEqual(app.sessions.map(session => session.stops), [["page-leave"]]);
  assert.equal(app.callsToEnsureLive(), 2);
});

test("a deferred report retains the ended session's config and leaves the new call UI alone", async () => {
  const report = deferred(), notified = [];
  const app = harness({ teacherReport: { eligible: () => true, generate: () => report.promise } });
  const old = app.render({ teacherReport: true, onSessionFinished: () => notified.push("old") });
  await old.start();
  const turn = { input: "Hello", output: "Hi" };
  app.sessions[0].options.onTranscriptTurn(turn, [turn]);
  const stopped = await old.stop(true);
  const next = app.render({ pageKey: "friend-next", onSessionFinished: () => notified.push("next") });
  await next.start();
  const oldReport = { summary: "first call" };
  report.resolve(oldReport);
  await stopped.completion;
  assert.equal(app.saved.at(-1).key, "friend-zoe");
  assert.equal(app.saved.at(-1).item.report, oldReport);
  assert.equal(app.render().state, "listening");
  assert.equal(app.render().report, null);
  assert.deepEqual(notified, ["old"]);
  await next.stop();
});

test("friend and teacher calls share saved playback volume, including zero before the first audio", async () => {
  const storage = new Map();
  const friend = harness({storage});
  const live = friend.render({rememberPlaybackVolume:true});
  assert.equal(live.volume, 40);
  await live.start();
  assert.equal(friend.sessions[0].options.volume, 40);
  live.setVolume(17);
  assert.equal(friend.sessions[0].volume, 17);
  await live.stop();
  friend.unmount();

  const teacher = harness({storage});
  const lesson = teacher.render({pageKey:"teacher",rememberPlaybackVolume:true});
  assert.equal(lesson.volume, 17);
  await lesson.start();
  assert.equal(teacher.sessions[0].options.volume, 17);
  lesson.setVolume(0);
  assert.equal(teacher.sessions[0].volume, 0);
  await lesson.stop();
  teacher.unmount();

  const next = harness({storage});
  const muted = next.render({rememberPlaybackVolume:true});
  assert.equal(muted.volume, 0);
  await muted.start();
  assert.equal(next.sessions[0].options.volume, 0);
  await muted.stop();
  const unrelated = harness({storage});
  const other = unrelated.render();
  assert.equal(other.volume, 40);
  other.setVolume(250);
  assert.equal(unrelated.render().volume, 250);
  assert.equal(harness({storage}).render({rememberPlaybackVolume:true}).volume, 0);
});

test("invalid or inaccessible persisted volume falls back safely", () => {
  for(const value of ["", " ", "bad", "-1", "101", "Infinity"]){
    const storage = new Map([["koolo_live_call_volume_v1",value]]);
    assert.equal(harness({storage}).render({rememberPlaybackVolume:true}).volume,40);
  }
  const storage={get(){throw Error("blocked")},set(){throw Error("blocked")}};
  const app=harness({storage});
  const live=app.render({rememberPlaybackVolume:true});
  assert.equal(live.volume,40);
  live.setVolume(7);
  assert.equal(app.render().volume,7);
});

test("manual retry keeps confirmed and unfinished captions on screen without replay or duplicate saved turns", async () => {
  const app = harness();
  const live = app.render({ recoveryCaptionScope: "friend-zoe" });
  await live.start();
  const original = app.sessions[0].options;
  const turn = { input: "Hi", output: "Hello" };
  original.onTranscriptTurn(turn, [turn]);
  original.onInputTranscript("What happened?");
  original.onOutputTranscript("I was");
  original.onError(new Error("network"));
  original.onTerminal({ state: "error" });
  assert.equal(app.render().state, "error");
  await app.render().start();
  let resumed = app.render();
  assert.deepEqual(Array.from(resumed.captionTurns, item => [item.input, item.output]), [
    ["Hi", "Hello"], ["What happened?", "I was"],
  ]);
  assert.equal(resumed.turns.length, 0);
  assert.equal(resumed.input, "");
  assert.equal(resumed.output, "");
  const next = { input: "Go on", output: "Sure" };
  app.sessions[1].options.onTranscriptTurn(next, [next]);
  assert.equal(app.render().captionTurns.length, 3);
  await app.render().stop();
  assert.deepEqual(Array.from(app.saved.at(-1).item.turns, item => item.input), ["Go on"]);
  await app.render({ recoveryCaptionScope: "friend-noah" }).start();
  assert.equal(app.render().captionTurns.length, 0);
  await app.render().stop();
});

// React memoizes callbacks according to their dependencies. A new config object
// must not recreate start/stop and accidentally retrigger a caller's effect.
test("Live start and stop remain stable across rerenders and do not reopen the active session", async () => {
  const app = harness();
  const first = app.render({ sessionKind: "friend" });
  const next = app.render({ title: "Updated display label" });
  assert.equal(next.start, first.start);
  assert.equal(next.stop, first.stop);
  await next.start();
  const active = app.render({ title: "Updated while connected" });
  assert.equal(active.start, first.start);
  assert.equal(active.stop, first.stop);
  await active.start();
  assert.equal(app.sessions.length, 1);
  await active.stop();
  assert.deepEqual(app.sessions[0].stops, ["user-stop"]);
});

test("manual interrupt freezes the visible partial turn and opens a separate caption stream", async () => {
  const app = harness();
  const live = app.render();
  await live.start();
  const session = app.sessions[0], callbacks = session.options;
  const first = { input: "Hello", output: "Hi" };
  callbacks.onTranscriptTurn(first, [first]);
  callbacks.onInputTranscript("What was the book about?");
  callbacks.onOutputTranscript("It was a science fiction book");
  session.interruptAccepted = false;
  assert.equal(live.interrupt(), false);
  assert.equal(app.render().output, "It was a science fiction book");
  assert.equal(app.render().captionTurns.length, 1);
  session.interruptAccepted = true;
  assert.equal(live.interrupt(), true);
  assert.equal(live.interrupt(), true);
  assert.equal(app.render().input, "");
  assert.equal(app.render().output, "");
  assert.equal(app.render().turns.length, 1);
  assert.deepEqual(Array.from(app.render().captionTurns, t => [t.input, t.output]), [
    ["Hello", "Hi"], ["What was the book about?", "It was a science fiction book"],
  ]);
  callbacks.onInputTranscript("Okay, I got it.");
  assert.equal(app.render().output, "");
  callbacks.onOutputTranscript("What else do you do?");
  const next = { input: "Okay, I got it.", output: "What else do you do?" };
  callbacks.onTranscriptTurn(next, [first, next]);
  assert.deepEqual(Array.from(app.render().captionTurns, t => [t.input, t.output]), [
    ["Hello", "Hi"], ["What was the book about?", "It was a science fiction book"],
    ["Okay, I got it.", "What else do you do?"],
  ]);
  assert.equal(live.interrupt(), true, "interrupting playback after server completion must not duplicate the completed turn");
  assert.equal(app.render().captionTurns.length, 3);
  await live.stop();
  assert.deepEqual(Array.from(app.saved.at(-1).item.turns, t => t.input), ["Hello", "Okay, I got it."]);
});

const freeGrant={token:"koolo-relay-v1."+"a".repeat(16)+"."+"b".repeat(32)+".0",model:"gemini-4-live",seconds:20,issuedAt:"",expiresAt:"",meteredVoice:true,paidContinuation:true,learningFeedback:true};
const paidGrant={...freeGrant,token:["koolo-paid-relay-v1","f0-l1-vnone-a0","abc","def","0"].join("."),source:"paid",seconds:300};
test("old grants preserve their context profiles; direct conversational Live 4 uses C",async()=>{
 for(const [name,key,config,grant,textOnly,expected] of [
  ["free","","teacher",freeGrant,false,true],
  ["paid","","teacher",paidGrant,false,false],
  ["BYOK","test-key","teacher",undefined,false,true],
  ["friend","","friend-zoe",freeGrant,false,false],
  ["text","","teacher",freeGrant,true,false],
  ["legacy","","teacher",{...freeGrant,token:"legacy",meteredVoice:undefined},false,false],
  ["partner","","teacher",{...freeGrant,partnerToken:"other"},false,false],
  ["other model","","teacher",{...freeGrant,model:"other"},false,false],
 ]){
  const app=harness({key});
  const live=app.render({pageKey:config,freeContext:true});
  await live.start(grant,textOnly);
  assert.equal(Boolean(app.sessions.at(-1)?.options.compactContext),expected,name);
  await live.stop();
 }
 const app=harness({key:""});
 const live=app.render({pageKey:"teacher"});
 await live.start(freeGrant);
 assert.equal(Boolean(app.sessions.at(-1)?.options.compactContext),false,"teacher flows must opt in");
 await live.stop();
});

function settledLimit(app,balance){
 const socket=app.sockets.at(-1);
 socket.receive({kooloMeter:{type:"closing",reason:"limit"}});
 socket.receive({kooloMeter:{type:"settled",usedSeconds:20,balance}});
 app.sessions.at(-1).options.onTerminal({state:"stopped"});
}
test("verified free cutoff continues purchased time without ended UI or duplicated history, preserves mute and context",async()=>{
 let requests=0;
 const app=harness({key:"",requestPaidVoiceGrant:async scope=>{requests++;assert.equal(scope.learningFeedback,true);return paidGrant}});
 const live=app.render({openingPrompt:"Initial greeting"});
 await live.start(freeGrant);
 const first=app.sessions[0],turn={input:"Hello",output:"Hi"};
 first.options.onTranscriptTurn(turn,[turn]);first.micMuted=true;
 settledLimit(app,{status:"ready",availableSeconds:0,reservedSeconds:0});
 assert.equal(app.render().state,"connecting");assert.equal(requests,1);
 await new Promise(setImmediate);
 assert.equal(app.sessions.length,2);assert.equal(app.render().state,"listening");
 assert.equal(app.sessions[1].options.openingPrompt,"");assert.match(app.sessions[1].options.system,/Hello/);
 assert.equal(app.sessions[1].micMuted,true);
 assert.equal(app.sockets[1].endpoint,"wss://koolo.app/api/voice/paid-relay");
 assert.equal(app.render().paidVoice,true);assert.equal(app.render().captionTurns.length,1);
 const next={input:"Continue",output:"Sure"};app.sessions[1].options.onTranscriptTurn(next,[next]);
 assert.deepEqual(Array.from(app.render().turns,t=>t.input),["Hello","Continue"]);
 settledLimit(app,{availableSeconds:0,reservedSeconds:0});
 await new Promise(setImmediate);assert.equal(app.render().state,"ended");assert.equal(requests,1);
});
test("a confirmed free cutoff with seconds left continues in place before paid time",async()=>{
 let freeRequests=0,paidRequests=0;
 const next={...freeGrant,token:freeGrant.token.replace("aaaa","cccc"),seconds:300};
 const start={...freeGrant,freeContinuation:true,seconds:300};
 const app=harness({key:"",memberId:"member",requestPaidVoiceGrant:async()=>{paidRequests++;return null},reconnectMemberVoice:async(owner,prev,active,_deadline,follow)=>{
  freeRequests++;assert.equal(owner,"member");assert.equal(prev.token,start.token);assert.ok(active());
  assert.equal(follow.day,"2026-12-19");assert.equal(follow.role,"teacher");
  return next;
 }});
 const live=app.render({pageKey:"teacher",openingPrompt:"Say hello"});
 await live.start(start);
 emitTeacherExchange(app);app.sessions[0].micMuted=true;
 settledLimit(app,{status:"ready",day:"2026-12-19",availableSeconds:300,reservedSeconds:0});
 assert.equal(app.render().state,"connecting");
 await new Promise(setImmediate);
 assert.equal(freeRequests,1);assert.equal(paidRequests,0);
 assert.equal(app.render().state,"listening");assert.equal(app.render().paidVoice,false);
 assert.equal(app.sessions.length,2);
 assert.equal(app.sessions[1].options.openingPrompt,"");
 assert.equal(app.sessions[1].micMuted,true);
 assert.equal(app.render().captionTurns[0].input,"I went to the park.");
 settledLimit(app,{status:"ready",day:"2026-12-19",availableSeconds:0,reservedSeconds:0});
 await new Promise(setImmediate);
 assert.equal(freeRequests,1);assert.equal(paidRequests,1);
});
test("relay settlement refreshes quota before socket close without losing the member for free rollover",async()=>{
 const initial={...freeGrant,freeContinuation:true,seconds:300};
 const renewed={...freeGrant,token:freeGrant.token.replace("aaaa","cccc"),seconds:300,paidContinuation:undefined};
 for(const signOut of [false,true]){
  let requests=0;
  const app=harness({key:"",memberId:"member",realQuotaRefresh:true,
   requestPaidVoiceGrant:async()=>{assert.fail("do not request purchased time while free balance remains")},
   reconnectMemberVoice:async(owner,_grant,stillCurrent,_deadline,follow)=>{
    requests++;assert.equal(owner,"member");assert.equal(follow.day,"2026-12-19");assert.ok(stillCurrent());
    return renewed;
   }});
  await app.render({pageKey:"teacher"}).start(initial);
  emitTeacherExchange(app);
  const first=app.sockets[0];
  first.receive({kooloMeter:{type:"closing",reason:"limit"}});
  first.receive({kooloMeter:{type:"settled",usedSeconds:300,balance:{status:"ready",day:"2026-12-19",availableSeconds:300,reservedSeconds:0}}});
  // Real sign-out still invalidates the account and must stop continuation.
  if(signOut)app.account.invalidateAccountSession();
  first.close();
  await new Promise(setImmediate);
  assert.equal(requests,signOut?0:1);
  assert.equal(app.sockets.length,signOut?1:2);
  assert.equal(app.render().state,signOut?"ended":"listening");
 }
});
test("hanging up while acquiring the second free segment prevents a new socket",async()=>{
 const next=deferred();
 const app=harness({key:"",memberId:"member",requestPaidVoiceGrant:async()=>assert.fail("must not switch to paid"),reconnectMemberVoice:()=>next.promise});
 await app.render({pageKey:"teacher"}).start({...freeGrant,freeContinuation:true});
 settledLimit(app,{status:"ready",day:"2026-12-19",availableSeconds:300,reservedSeconds:0});
 await app.render().stop();
 next.resolve({...freeGrant,token:freeGrant.token.replace("aaaa","cccc")});await new Promise(setImmediate);
 assert.equal(app.sessions.length,1);
});
test("friend free cutoff preserves authorized auxiliary and memory scope with the new paid grant",async()=>{
 const next={...paidGrant,auxiliaryToken:paidGrant.token.slice(0,-1)+"1",friendMemory:true};
 const grants=[],continuations=[];
 const app=harness({key:"",requestPaidVoiceGrant:async scope=>{grants.push(scope);return next}});
 await app.render({pageKey:"friend-theo",sessionKind:"friend",onMeteredContinuation:grant=>continuations.push(grant)}).start({...freeGrant,friendMemory:true,auxiliaryToken:freeGrant.token.slice(0,-1)+"1"});
 settledLimit(app,{status:"ready",availableSeconds:0,reservedSeconds:0});
 await new Promise(setImmediate);
 assert.equal(grants.length,1);assert.equal(grants[0].role,"friend");assert.equal(grants[0].auxiliary,true);assert.equal(grants[0].friendMemory,true);
 assert.equal(continuations.length,1);assert.equal(continuations[0].auxiliaryToken,next.auxiliaryToken);
 assert.equal(app.sessions.length,2);assert.equal(app.render().paidVoice,true);
 await app.render().stop();
});
test("paid call shows the whole wallet across a capped relay segment and corrects on settlement",async()=>{
 const {paidRemainingTime,formatCallClock}=require("../web-spa/src/live/paidVoiceContinuation.mjs");
 assert.equal(formatCallClock(297),"4:57");assert.equal(formatCallClock(1500),"25:00");
 assert.equal(formatCallClock(3600),"1:00:00");assert.equal(formatCallClock(5400),"1:30:00");
 assert.equal(paidRemainingTime(3000,597),3597);assert.equal(paidRemainingTime(null,600),null);
 assert.equal(paidRemainingTime(-1,600),null);
 const grant={...paidGrant,seconds:600};
 const app=harness({key:"",requestPaidVoiceGrant:async()=>grant});
 await app.render().start(grant);
 assert.equal(app.render().paidRemainingSeconds,null,"never display only the segment as the wallet");
 const activate=(outside)=>app.sockets.at(-1).receive({kooloMeter:{type:"active",deadlineMs:601000,serverNowMs:1000,reservedSeconds:600,paidAvailableSeconds:outside}});
 activate(3000);
 assert.equal(app.render().guestSecondsLeft,600);
 assert.equal(app.render().paidRemainingSeconds,3600);
 settledLimit(app,{availableSeconds:3000,reservedSeconds:0});
 assert.equal(app.render().paidRemainingSeconds,3000);
 await new Promise(setImmediate);
 assert.equal(app.sessions.length,2);
 activate(2400);
 assert.equal(app.render().paidRemainingSeconds,3000);
 await app.render().stop();
});
test("manual stop during continuation authorization prevents a new paid session",async()=>{
 const pending=deferred();const app=harness({key:"",requestPaidVoiceGrant:()=>pending.promise});
 const live=app.render();await live.start(freeGrant);
 settledLimit(app,{status:"ready",availableSeconds:0,reservedSeconds:0});
 assert.equal(app.render().state,"connecting");
 await live.stop();pending.resolve(paidGrant);await new Promise(setImmediate);
 assert.equal(app.sessions.length,1);assert.equal(app.render().state,"ended");
});
test("network loss, unsettled reservation, and ordinary visitor cannot trigger paid continuation",async()=>{
 for(const scenario of ["network","unsettled","ordinary","free-remains"]){
  let requests=0;const app=harness({key:"",requestPaidVoiceGrant:async()=>{requests++;return paidGrant}});
  await app.render().start(scenario==="ordinary"?{...freeGrant,paidContinuation:undefined}:freeGrant);
  if(scenario==="network")app.sessions[0].options.onTerminal({state:"error"});
  else if(scenario==="unsettled"){app.sockets[0].receive({kooloMeter:{type:"closing",reason:"limit"}});app.sessions[0].options.onTerminal({state:"stopped"});}
  else settledLimit(app,{status:"ready",availableSeconds:scenario==="free-remains"?1:0,reservedSeconds:0});
  await new Promise(setImmediate);assert.equal(requests,0);assert.equal(app.sessions.length,1);
 }
});

 test("pronunciation free cutoff requests paid reading scope and keeps the current dialogue",async()=>{
  const grants=[];
  const nextGrant={...paidGrant,teacherVisual:"reading",learningFeedback:undefined};
  const app=harness({key:"",requestPaidVoiceGrant:async scope=>{assert.equal(scope.role,"teacher");assert.equal(scope.teacherVisual,"reading");grants.push(scope);return nextGrant}});
  const live=app.render({pageKey:"teacher_pronunciation",openingPrompt:"Read the passage",onMeteredContinuation:grant=>assert.equal(grant.teacherVisual,"reading")});
  await live.start({...freeGrant,teacherVisual:"reading",learningFeedback:undefined});
  const turn={input:"I read the passage",output:"Practice community"};
  app.sessions[0].options.onTranscriptTurn(turn,[turn]);
  settledLimit(app,{status:"ready",availableSeconds:0,reservedSeconds:0});
  assert.equal(app.render().state,"connecting");
  await new Promise(setImmediate);
  assert.equal(grants.length,1);assert.equal(app.sessions.length,2);
  assert.equal(app.render().state,"listening");assert.equal(app.render().paidVoice,true);
  assert.equal(app.sessions[1].options.openingPrompt,"");assert.match(app.sessions[1].options.system,/Practice community/);
  assert.equal(app.render().captionTurns.length,1);
  await app.render().stop();
 });

// Exercise the Teacher page's actual end handler and branch expressions with
// the existing Live hook harness. No second fake React runtime or real keys.
const teacherPage=readFileSync(path.join(__dirname,"../web-spa/src/teacher/LivePage.tsx"),"utf8");
const teacherGuestExpr=teacherPage.match(/const guest=([^;]+);/)[1];
const teacherVisualExpr=teacherPage.match(/const showVisual=([^;]+);/)[1];
const teacherFinishExpr=teacherPage.match(/:([^?\n]+)\?<Finish /)[1];
const teacherEndSource=stripTypeScriptTypes(teacherPage.slice(teacherPage.indexOf(" const endAndReturn=async(preserve=false)=>"),teacherPage.indexOf(" const sessionActive=")));
function teacherEndScope(live,customScenario=null){
 const results=[],history=[],progress=[],navigation=[],leaving=[],ending=[];
 const scope={live,customScenario,personalized:false,grammarReturn:null,endRequestedRef:{current:false},course:customScenario?null:{id:"lesson",trackId:"travel",specialty:"speaking"},usageStartedRef:{current:live.state!=="connecting"&&live.state!=="requesting-mic"&&live.state!=="idle"&&live.state!=="error"},endingCourse:false,courseResult:null,finishError:false,tutorHistoryRecorded:{current:false},courseSavedRef:{current:false},
  setLeavingCall:value=>leaving.push(value),setEndingCourse:value=>ending.push(value),setFinishError(){},setCourseResult:value=>results.push(value),recordCompletedTutorSession:(...args)=>history.push(args),profile:{id:"emma"},s:{targetLanguage:"English"},isRoleplay:Boolean(customScenario),fortuneKind:null,
  api:{saveVoicePracticeProgress:(id,turns)=>{progress.push({id,turns});return true},completedVoiceExchanges:turns=>turns.length},navigate:href=>navigation.push(href)};
 return {results,history,progress,navigation,leaving,ending,end:vm.runInNewContext("const guest="+teacherGuestExpr+";\n"+teacherEndSource+"\nendAndReturn",scope)};
}
test("guest scenario returns to Learn without writing tutor history or course progress",async()=>{
 const turns=[{input:"I would like to check out.",output:"Certainly."}];let stops=0;
 const end=teacherEndScope({guestMode:true,turns,stop:async()=>{stops++;return {turns}}});
 await end.end();await end.end();
 assert.equal(stops,1);assert.deepEqual(end.navigation,["/learn"]);assert.equal(end.history.length,0);assert.equal(end.progress.length,0);
 assert.deepEqual(end.leaving,[true]);assert.deepEqual(end.ending,[]);assert.deepEqual(end.results,[]);
});
test("guest scenario can return after transport already ended without saving invented progress",async()=>{
 const end=teacherEndScope({guestMode:true,turns:[],stop:async()=>null});
 await end.end();assert.deepEqual(end.navigation,["/learn"]);assert.equal(end.history.length,0);assert.equal(end.progress.length,0);
 assert.deepEqual(end.leaving,[true]);assert.deepEqual(end.ending,[]);assert.deepEqual(end.results,[]);
});
test("custom scenario returns to course once without writing curriculum progress for either access mode",async()=>{
 const turns=[{input:"I'd like to check out.",output:"Certainly."}];
 for(const guestMode of [true,false]){
  const calls=[];
  const end=teacherEndScope({guestMode,turns,stop:async(...args)=>{calls.push(args);return {turns}}},"Hotel checkout");
  await end.end();await end.end();
  assert.deepEqual(calls,[[true]]);
  assert.deepEqual(end.navigation,["/teacher/course"]);
  assert.equal(end.history.length,0);assert.equal(end.progress.length,0);
  assert.deepEqual(end.leaving,[true]);assert.deepEqual(end.ending,[]);assert.deepEqual(end.results,[]);
 }
});
test("guest exit hides the start screen before settlement, and a repeated exit does not stop or navigate twice",async()=>{
 const pending=deferred();let stops=0;
 const end=teacherEndScope({guestMode:true,turns:[],stop:()=>{stops++;return pending.promise}});
 const first=end.end(true);await end.end();
 assert.equal(stops,1);assert.deepEqual(end.leaving,[true]);assert.deepEqual(end.navigation,[]);
 pending.resolve(null);await first;
 assert.deepEqual(end.navigation,["/learn"]);assert.deepEqual(end.history,[]);assert.deepEqual(end.progress,[]);assert.deepEqual(end.results,[]);
});
test("guest stop failure still returns to Learn without invented records",async()=>{
 const end=teacherEndScope({guestMode:true,turns:[],stop:async()=>{throw Error("stop failed")}});
 await assert.rejects(end.end(),/stop failed/);await end.end();
 assert.deepEqual(end.navigation,["/learn"]);assert.deepEqual(end.leaving,[true]);assert.deepEqual(end.history,[]);assert.deepEqual(end.progress,[]);assert.deepEqual(end.results,[]);
});
test("unconnected course exit returns to briefing without inventing settlement",async()=>{
 for(const guestMode of [false,true])for(const state of ["idle","requesting-mic","connecting","error"]){
  const end=teacherEndScope({guestMode,state,durationMs:0,turns:[],stop:async()=>null});
  await end.end();assert.deepEqual(end.navigation,["/teacher/course/travel?briefing=lesson"]);assert.deepEqual(end.results,[]);assert.deepEqual(end.progress,[]);assert.deepEqual(end.history,[]);
 }
});
function emitTeacherExchange(app){
 const options=app.sessions.at(-1).options;
 const turn={input:"I went to the park.",output:"What did you do there?",hasValidOutput:true};
 options.onInputTranscript(turn.input);options.onSpeaking(true);
 options.onTranscriptTurn(turn,[turn]);options.onTurnComplete(turn);
 return turn;
}
test("takeaway observer receives only completed spoken turns in the caption timeline",async()=>{
 const app=harness({memberId:"member"}),seen=[];
 const options={pageKey:"teacher",system:"Teacher role.",newCallPracticeContext:()=>" Quoted last-call phrasing.",
  onSpokenExchange:(...args)=>seen.push(args)};
 await app.render(options).start();
 const session=app.sessions[0].options;
 assert.equal(session.includeVoiceInputEvidence,true);
 assert.match(session.system,/Teacher role\. Quoted last-call phrasing\./);
 const turns=[
  {input:"",output:"Welcome.",hadVoiceInput:false,hadAudio:true,hasValidOutput:true},
  {input:"Text only",output:"Thanks.",hadVoiceInput:false,hadAudio:true,hasValidOutput:true},
  {input:"Interrupted.",output:"Oh",hadVoiceInput:true,hadAudio:true,hasValidOutput:false},
  {input:"I need more time.",output:"How much?",hadVoiceInput:true,hadAudio:true,hasValidOutput:true},
 ];
 turns.forEach((turn,i)=>{session.onTranscriptTurn(turn,turns.slice(0,i+1));session.onTurnComplete(turn)});
 assert.deepEqual(seen,[[3,"I need more time."]]);
 assert.equal(app.render().captionTurns[3].input,seen[0][1]);
 await app.render().stop();
});
const guestEvents=app=>app.usage.filter(event=>event.name.startsWith("guest_trial_")).map(event=>event.name).sort();
const completedGuestEvents=["guest_trial_connected","guest_trial_ended","guest_trial_voice_audio","guest_trial_voice_exchange","guest_trial_voice_ready","guest_trial_voice_spoke"].sort();
for(const [name,key,grant,guest] of [["anonymous","",freeGrant,true],["member free","test-key",freeGrant,true],["member paid","test-key",paidGrant,false],["paid without BYOK","",paidGrant,false],["BYOK","test-key",undefined,false]]){
 test("teacher course "+name+": records, finish UI, report and guest events follow access",async()=>{
  let reports=0,finished=0,memberTurns=0;
  const app=harness({key,teacherReport:{eligible:()=>true,generate:async()=>{reports++;return {summary:"practice"}}}});
  await app.render({pageKey:"teacher",teacherReport:true,trackSpeakingLevel:true,onSessionFinished:()=>finished++,onTurnComplete:()=>memberTurns++}).start(grant);
  emitTeacherExchange(app);
  const live=app.render();assert.equal(live.guestMode,guest);
  const end=teacherEndScope(live);await end.end();await new Promise(setImmediate);
  assert.equal(end.history.length,guest?0:1);assert.equal(end.progress.length,guest?0:1);
  assert.equal(end.results.some(result=>result?.recorded),!guest);
  assert.deepEqual(end.leaving,guest?[true]:[]);assert.deepEqual(end.ending,guest?[]:[true]);
  assert.deepEqual(end.navigation,guest?["/learn"]:[]);
  if(!guest){assert.equal(end.results.length,2);assert.equal(end.results[0],null);assert.equal(end.results[1].recorded,true);assert.equal(end.results[1].exchanges,1)}
  assert.equal(app.saved.length,guest?0:2);assert.equal(reports,guest?0:1);
  if(!guest)assert.equal(app.saved[0].item.id,app.saved[1].item.id,"report updates the same history item");
  assert.equal(finished,guest?0:1);assert.equal(memberTurns,guest?0:1);
  const ended=app.render();assert.equal(ended.state,"ended");
  assert.equal(vm.runInNewContext("const guest="+teacherGuestExpr+";"+teacherFinishExpr,{live:ended,hit:null}),guest);
  assert.deepEqual(guestEvents(app),guest?completedGuestEvents:[]);
  if(grant?.source==="paid")assert.deepEqual(app.memoryWrites,[],"paid opt-out never calls report/speaking memory writers");
 });
}
test("teacher paid failure and free failure have distinct guest connection statistics",async()=>{
 for(const [grant,guest] of [[freeGrant,true],[paidGrant,false]]){
  const app=harness({key:"",startSession:async()=>{throw Error("network unavailable")}});
  await app.render({pageKey:"teacher"}).start(grant);
  assert.equal(app.render().state,"error");
  assert.deepEqual(guestEvents(app),guest?["guest_trial_connect_failed"]:[]);
 }
});
test("teacher free-to-paid keeps one course history; paid continuation failure remains a member finish",async()=>{
 for(const startsPaid of [false,true]){
  let finished=0;
  const app=harness({key:"",requestPaidVoiceGrant:async()=>startsPaid?null:paidGrant});
  await app.render({pageKey:"teacher",onSessionFinished:()=>finished++}).start(startsPaid?paidGrant:freeGrant);
  emitTeacherExchange(app);
  settledLimit(app,{status:"ready",availableSeconds:startsPaid?300:0,reservedSeconds:0});
  await new Promise(setImmediate);
  if(!startsPaid){
   assert.equal(app.render().paidVoice,true);assert.equal(app.render().guestMode,false);assert.equal(app.saved.length,0);
   const before=guestEvents(app);emitTeacherExchange(app);assert.deepEqual(guestEvents(app),before);
   settledLimit(app,{availableSeconds:0,reservedSeconds:0});await new Promise(setImmediate);
   assert.equal(app.saved[0].item.turns.length,2);
  }
  assert.equal(app.render().state,"ended");assert.equal(app.saved.length,1);assert.equal(finished,1);
  assert.deepEqual(guestEvents(app),startsPaid?[]:completedGuestEvents);
 }
});
test("paid Teacher cannot call guest memory even with a friendMemory grant; visual authorization stays separate",async()=>{
 for(const [grant,guest] of [[freeGrant,true],[paidGrant,false]]){
  let captures=0,visualTurns=0;
  const tools=[{functionDeclarations:[{name:"save_friend_memory"}]}],board=[{functionDeclarations:[{name:"render_reply"},{name:"focus_teaching_board"}]}];
  const app=harness({key:""});
  await app.render({pageKey:"teacher",guestFriendMemory:true,guestMemoryTools:tools,tools:[...tools,...board],teacherVisual:{mode:"reply",policy:"",fallbackPolicy:""},onGuestMemoryTurn:()=>captures++,onToolCall:()=>({ok:true}),onVisualTurnComplete:()=>visualTurns++}).start({...grant,friendMemory:true,teacherVisual:"reply"});
  const options=app.sessions[0].options;
  assert.equal(options.onToolCall({name:"save_friend_memory"}).ok,guest);
  assert.equal(options.onToolCall({name:"render_reply"}).ok,true);
  emitTeacherExchange(app);assert.equal(captures>0,guest);assert.equal(visualTurns,1);
  assert.equal(vm.runInNewContext(teacherVisualExpr,{inlineBoard:{enabled:true},geminiKey:()=>"",granted:true,visualGranted:true}),true);
  assert.equal(vm.runInNewContext(teacherVisualExpr,{inlineBoard:{enabled:true},geminiKey:()=>"",granted:true,visualGranted:false}),false);
  await app.render().stop();
 }
});
test("anonymous friend guest keeps all guest milestones and does not save member history",async()=>{
 const app=harness({key:""});await app.render({sessionKind:"friend"}).start(freeGrant);
 emitTeacherExchange(app);await app.render().stop();
 assert.equal(app.render().guestMode,true);assert.deepEqual(guestEvents(app),completedGuestEvents);
 assert.equal(app.saved.length,0);assert.equal(app.usage.find(event=>event.name==="guest_trial_connected").detail,"friend");
});

test("metered word game dispatches only the signed tool, uses fresh round handler, and continues paid without saving history",async()=>{
 for(const [wordGame,name,other] of [["twenty-questions","record_twenty_action","record_mystery_action"],["mystery","record_mystery_action","record_twenty_action"]]){
  const scopes=[],calls=[];let completed=0,continued=0;
  const next={...paidGrant,token:["koolo-paid-relay-v1","word-"+wordGame,"abc","def","0"].join("."),wordGame,learningFeedback:undefined};
  const app=harness({key:"",requestPaidVoiceGrant:async scope=>{scopes.push(scope);return next}});
  await app.render({pageKey:"crew-play-"+wordGame+"-zoe",sessionKind:"friend",persistHistory:false,tools:[{functionDeclarations:[{name},{name:other},{name:"arbitrary"}]}],onToolCall:call=>{calls.push(call.name);return {ok:true}},onTurnComplete:()=>completed++,onMeteredContinuation:()=>continued++}).start({...freeGrant,wordGame,learningFeedback:undefined});
  const first=app.sessions[0].options;
  assert.deepEqual(Array.from(first.tools.flatMap(g=>g.functionDeclarations),t=>t.name),[name]);
  assert.equal(first.onToolCall({name:other}).ok,false);
  assert.equal(first.onToolCall({name:"arbitrary"}).ok,false);
  assert.equal(first.onToolCall({name}).ok,true);
  app.render({onToolCall:()=>({ok:true,round:2})});
  assert.equal(first.onToolCall({name}).round,2);
  emitTeacherExchange(app);assert.equal(completed,1);
  settledLimit(app,{status:"ready",availableSeconds:0,reservedSeconds:0});await new Promise(setImmediate);
  assert.equal(scopes[0].wordGame,wordGame);assert.equal(continued,1);assert.equal(app.sessions.length,2);
  assert.equal(app.sockets[1].endpoint,"wss://koolo.app/api/voice/paid-relay");
  assert.equal(app.sessions[1].options.onToolCall({name}).round,2);
  await app.render().stop();assert.equal(app.saved.length,0);
 }
});
test("ordinary guest cannot enable word game callbacks and mismatched game scope cannot dispatch",async()=>{
 for(const [pageKey,wordGame] of [["friend-zoe","mystery"],["crew-play-twenty-questions-zoe","mystery"],["crew-play-mystery-zoe",undefined]]){
  let called=0,completed=0;const app=harness({key:""});
  await app.render({pageKey,sessionKind:"friend",persistHistory:false,tools:[{functionDeclarations:[{name:"record_mystery_action"}]}],onToolCall:()=>{called++;return {ok:true}},onTurnComplete:()=>completed++}).start({...freeGrant,wordGame,learningFeedback:undefined});
  assert.equal(app.sessions[0].options.onToolCall({name:"record_mystery_action"}).ok,false);
  emitTeacherExchange(app);assert.equal(called,0);assert.equal(completed,0);
  await app.render().stop();
 }
});

test("interrupted ordinary call resumes from the same tab only after choice, without replaying turns",async()=>{
 const checkpointStorage=new Map(),config={pageKey:"friend-noah",sessionKind:"friend",recoveryCaptionScope:"noah-en",manualSpeaking:true,checkpointEpoch:()=>"1",persistHistory:false,openingPrompt:"Start new"};
 const first=harness({checkpointStorage,memberId:"member-a"});
 await first.render(config).start();
 emitTeacherExchange(first);
 assert.equal(checkpointStorage.size,1);
 await first.render().stop(true,true);
 first.unmount();
 const returning=harness({checkpointStorage,memberId:"member-a"});
 let live=returning.render(config);
 assert.equal(live.resumePending,true);
 await live.start();assert.equal(returning.sessions.length,0);
 live.chooseResume(true);live=returning.render();
 await live.start();live=returning.render();
 assert.equal(returning.sessions.length,1);
 assert.match(returning.sessions[0].options.openingPrompt,/RESUME CONVERSATION/);
 assert.equal(live.captionTurns.length,1);assert.equal(live.turns.length,0);
 emitTeacherExchange(returning);live=returning.render();
 assert.equal(live.captionTurns.length,2);assert.equal(live.turns.length,1);
 await live.stop();assert.equal(checkpointStorage.size,0);
});
test("ordinary checkpoint never restores a different member or a discarded conversation",async()=>{
 const config={pageKey:"teacher",recoveryCaptionScope:"teacher-en",manualSpeaking:true,checkpointEpoch:()=>"1",openingPrompt:"Start new"};
 for(const [memberId,resume] of [["member-b",true],["member-a",false]]){
  const checkpointStorage=new Map();
  const first=harness({checkpointStorage,memberId:"member-a"});
  await first.render(config).start();emitTeacherExchange(first);await first.render().stop(true,true);first.unmount();
  const next=harness({checkpointStorage,memberId});let live=next.render(config);
  assert.equal(live.resumePending,true);live.chooseResume(resume);await next.render().start();
  live=next.render();assert.equal(next.sessions[0].options.openingPrompt,"Start new");assert.equal(live.captionTurns.length,0);assert.equal(checkpointStorage.size,0);
  await live.stop();
 }
});

test("free friend voice milestones do not repeat after the paid continuation",async()=>{
 let requests=0;
 const app=harness({key:"",requestPaidVoiceGrant:async scope=>{requests++;assert.equal(scope.role,"friend");return paidGrant}});
 await app.render({pageKey:"friend-theo",sessionKind:"friend"}).start(freeGrant);
 emitTeacherExchange(app);
 const first=app.sessions[0];first.options.onState("ready");emitTeacherExchange(app);
 assert.deepEqual(guestEvents(app),completedGuestEvents.filter(event=>event!=="guest_trial_ended"));
 // This settlement describes the exhausted free allowance, not the paid wallet.
 settledLimit(app,{status:"ready",availableSeconds:0,reservedSeconds:0});
 assert.equal(requests,1);assert.equal(app.render().state,"connecting");
 await new Promise(setImmediate);
 assert.equal(app.sessions.length,2);assert.equal(app.render().paidVoice,true);
 assert.equal(app.render().state,"listening");
 assert.equal(app.render().guestMode,true,"privacy policy stays independent");
 assert.deepEqual(guestEvents(app),completedGuestEvents);
 emitTeacherExchange(app);await app.render().stop();
 assert.deepEqual(guestEvents(app),completedGuestEvents);assert.equal(app.saved.length,0);
});
test("paid-only friend and guest text do not enter the free voice funnel",async()=>{
 for(const [grant,textOnly] of [[paidGrant,false],[freeGrant,true]]){
  const app=harness({key:""});await app.render({pageKey:"friend-theo",sessionKind:"friend"}).start(grant,textOnly);
  emitTeacherExchange(app);await app.render().stop();
  assert.deepEqual(guestEvents(app),[]);assert.equal(app.saved.length,0);
 }
});

const reconnectFree={...freeGrant,paidContinuation:undefined,learningFeedback:undefined};
const reconnectNew={...reconnectFree,token:reconnectFree.token.replace("aaaa","cccc")};
const reconnectOwner="member-reconnect";
function activateReconnectMeter(app){
 app.sockets.at(-1).receive({kooloMeter:{type:"active",deadlineMs:20000,serverNowMs:0}});
}
test("free textbook relay reconnects once in place, with transcript, mute, and no paid call",async()=>{
 let requests=0;
 const app=harness({memberId:reconnectOwner,key:"",requestPaidVoiceGrant:async()=>assert.fail("paid grant"),reconnectMemberVoice:async(owner,previous,active)=>{
  requests++;
  assert.equal(owner,reconnectOwner);assert.equal(previous.token,reconnectFree.token);assert.equal(active(),true);
  return reconnectNew;
 }});
 const live=app.render({pageKey:"teacher_textbook",reconnectMemberFreeVoice:reconnectOwner,openingPrompt:"Original welcome"});
 await live.start(reconnectFree);activateReconnectMeter(app);
 const first=app.sessions[0],turn={input:"Hello",output:"Hi"};
 first.micMuted=true;first.options.onTranscriptTurn(turn,[turn]);
 first.options.onTerminal({state:"error",reason:"transport-lost"});
 assert.equal(app.render().state,"connecting");
 await new Promise(setImmediate);
 assert.equal(app.sessions.length,2);assert.equal(app.render().state,"listening");assert.equal(app.render().paidVoice,false);
 assert.equal(app.sessions[1].options.openingPrompt,"");assert.equal(app.sessions[1].micMuted,true);
 assert.deepEqual(Array.from(app.render().captionTurns,t=>t.input),["Hello"]);
 activateReconnectMeter(app);
 app.sessions[1].options.onTerminal({state:"error",reason:"transport-lost"});
 assert.equal(app.render().state,"error");assert.equal(requests,1);
});
test("hanging up during a free reconnect blocks the next session",async()=>{
 const next=deferred();
 const app=harness({memberId:reconnectOwner,key:"",reconnectMemberVoice:()=>next.promise});
 const live=app.render({pageKey:"teacher_textbook",reconnectMemberFreeVoice:reconnectOwner});
 await live.start(reconnectFree);activateReconnectMeter(app);
 app.sessions[0].options.onTerminal({state:"error",reason:"transport-lost"});
 await app.render().stop();next.resolve(reconnectNew);await new Promise(setImmediate);
 assert.equal(app.sessions.length,1);
});

test("teacher stays in call across settlement, signals slow at 5s and continues the pending exchange only",async()=>{
 for(const partial of ["","A partial reply"]){
  const next=deferred();
  const app=harness({key:"",memberId:"member",reconnectMemberVoice:()=>next.promise});
  const live=app.render({pageKey:"teacher",manualSpeaking:true,openingPrompt:"Original greeting"});
  await live.start({...freeGrant,freeContinuation:true});
  const first=app.sessions[0],attached=[],detached=[];
  first.constructor.prototype.observeInputLevel=function(){attached.push(this);return ()=>detached.push(this)};
  const detach=live.observeInputLevel(()=>{});
  first.options.onInputTranscript("Can I pay by card?");
  if(partial)first.options.onOutputTranscript(partial);
  settledLimit(app,{status:"ready",day:"2026-12-19",availableSeconds:120,reservedSeconds:0});
  assert.equal(app.render().rejoining,"waiting");
  assert.equal(app.render().micEnabled,false);
  app.runTimeouts(5000);assert.equal(app.render().rejoining,"slow");
  next.resolve({...freeGrant,token:freeGrant.token.replace("aaaa","bbbb")});
  await new Promise(setImmediate);
  const current=app.render(),second=app.sessions[1];
  assert.equal(current.state,"listening");assert.equal(current.rejoining,null);
  assert.deepEqual(attached,[first,second]);assert.deepEqual(detached,[first]);
  detach();assert.deepEqual(detached,[first,second]);
  assert.equal(current.captionTurns.length,1);assert.equal(current.captionTurns[0].input,"Can I pay by card?");
  assert.match(second.options.system,/Can I pay by card/);
  assert.match(second.options.openingPrompt,partial?/unfinished spoken answer/:/last unanswered/);
  assert.doesNotMatch(second.options.openingPrompt,/Original greeting|Can I pay/);
  second.options.onSpeaking(true);
  assert.deepEqual(app.handoffs.map(x=>x[0]),["time",partial?"resume-partial":"resume-answer","slow","grant-ready","ready","first-audio"]);
  assert.ok(app.handoffs.every(x=>x[1]>=0));
  await current.stop();
 }
});
test("eligible teacher network retry never starts after hangup or repeats after failure",async()=>{
 for(const cancel of [false,true]){
  const pending=deferred();
  const app=harness({key:"",memberId:reconnectOwner,reconnectMemberVoice:()=>pending.promise});
  await app.render({pageKey:"teacher",manualSpeaking:true}).start(reconnectFree);activateReconnectMeter(app);
  const old=app.sessions[0].options;
  old.onState("error","transport-lost");
  old.onSpeaking(false);
  assert.equal(app.render().state,"connecting");
  assert.equal(app.render().rejoining,"waiting");
  old.onTerminal({state:"error",reason:"transport-lost"});
  assert.equal(app.handoffs.filter(([stage])=>stage==="network").length,1);
  assert.equal(app.render().rejoining,"waiting");
  if(cancel)await app.render().stop();
  pending.resolve(cancel?reconnectNew:null);await new Promise(setImmediate);app.runTimeouts(5000);
  assert.equal(app.render().rejoining,null);
  assert.equal(app.sessions.length,1);
  assert.equal(app.handoffs.at(-1)[0],cancel?"cancelled":"grant-failed");
  if(!cancel)assert.equal(app.render().state,"error");
 }
});

test("automatic teacher transport refresh requests only an unfinished voice reply, never a manual replay",async()=>{
 for(const automatic of [true,false]){
  const app=harness(),sent=[];
  await app.render({pageKey:"teacher",manualSpeaking:true}).start();
  const session=app.sessions[0],o=session.options;
  session.sendControl=s=>{sent.push(s);return true};
  o.onVoiceActivityEnd();o.onInputTranscript("One question");
  o.onState("connecting");assert.equal(app.render().rejoining,"waiting");
  o.onState("ready");o.onRecovered({refreshed:true,automatic});
  app.runTimeouts(5000);assert.equal(app.render().rejoining,null);
  assert.equal(sent.length,automatic?1:0);
  if(automatic)assert.match(sent[0],/One question/);
  assert.equal(app.render().captionTurns.length,1);
  await app.render().stop();
 }
});

// The public signed-member grant helper uses the real request and quota policy.
{
const test=require("node:test"),assert=require("node:assert/strict");
const vm=require("node:vm"),fs=require("node:fs"),path=require("node:path"),{rolldown}=require("rolldown");
const source=p=>fs.readFileSync(p,"utf8");
let helperPromise=null;
async function getHelper(){
 if(!helperPromise){
  helperPromise=rolldown({input:path.join(__dirname,"../web-spa/src/live/reconnectMemberVoice.ts"),external:()=>true}).then(async b=>{
   const {output}=await b.generate({format:"cjs"});
   await b.close();
   return output[0].code;
  });
 }
 return helperPromise;
}
const response=(x,status=200)=>Response.json(x,{status});
async function setup({reserved=[0],tokenStatus=200,owner="alice",ticketOwner=owner,admin=false,visible=true,cancelBeforeMint=false,day="2026-12-19"}={}){
 const helper=await getHelper();
 const calls=[],module={exports:{}},navigator={onLine:true},document={visibilityState:visible?"visible":"hidden"};
 let current=true;
 const endpoint="https://worker.invalid/api/guest/token",ticket=btoa(JSON.stringify({sub:ticketOwner}))+".signature";
 const fixtures={
  "../lib/accountSession":{fetchAccountSession:async()=>({user:{id:owner}})},
  "../lib/guestTrial":{fetchGuestTrialConfig:async()=>({enabled:true,meteredVoice:true,meteredAdmin:admin}),GUEST_TOKEN_ENDPOINT:endpoint,requiresGuestVoiceVerification:config=>config.meteredAdmin},
  "../lib/meteredGuestSocket.mjs":{isMeteredVoiceToken:s=>typeof s==="string"&&s.startsWith("free.")}
 };
 vm.runInNewContext(helper,{module,exports:module.exports,require:n=>fixtures[n],performance,navigator,document,AbortSignal,atob,setTimeout:fn=>queueMicrotask(fn),fetch:async(url,opts)=>{
  calls.push([url,opts.body]);
  if(url==="/api/auth/session")return response({user:{id:owner},freeVoiceTime:{status:"ready",day,reservedSeconds:reserved.length>1?reserved.shift():reserved[0],availableSeconds:120}});
  if(url==="/api/auth/guest-ticket"){if(cancelBeforeMint)current=false;return response({ticket})}
  assert.equal(url,endpoint);
  return response({token:"free.new",model:"gemini-4-live",meteredVoice:true,auxiliaryToken:"free.new.aux"},tokenStatus);
 }});
 return {calls,run:follow=>module.exports.reconnectMemberVoice("alice",{token:"free.old",model:"gemini-4-live",auxiliaryToken:"free.old.aux"},()=>current,performance.now()+9000,follow)};
}
test("waits until the old reservation settles before requesting exactly one new free grant",async()=>{
 const a=await setup({reserved:[100,100,0]});
 assert.equal((await a.run()).token,"free.new");
 assert.deepEqual(a.calls.map(x=>x[0]),["/api/auth/session","/api/auth/session","/api/auth/session","/api/auth/guest-ticket","https://worker.invalid/api/guest/token"]);
 const sent=JSON.parse(a.calls.at(-1)[1]);
 assert.deepEqual(Object.keys(sent).sort(),["authTicket","meteredVoice","resumeFreeGrant","role","teacherAuxiliary"]);
 assert.equal(sent.teacherAuxiliary,true);
 assert.equal(sent.resumeFreeGrant,"free.old");
});
test("no grant while the first reservation remains, after cancel, or on account change",async()=>{
 for(const options of [{reserved:[100]},{owner:"bob"},{ticketOwner:"bob"},{visible:false},{cancelBeforeMint:true},{admin:true}]){
  const a=await setup(options);assert.equal(await a.run(),null);
  assert.ok(a.calls.every(x=>!x[0].includes("worker.invalid")));
 }
});
test("a fresh free segment uses no expired grant and never takes the next day's allowance",async()=>{
 const a=await setup();
 assert.equal((await a.run({day:"2026-12-19",role:"friend"})).token,"free.new");
 const sent=JSON.parse(a.calls.at(-1)[1]);assert.equal(sent.role,"friend");assert.equal(sent.resumeFreeGrant,undefined);
 const tomorrow=await setup({day:"2026-12-20"});
 assert.equal(await tomorrow.run({day:"2026-12-19",role:"teacher"}),null);
 assert.deepEqual(tomorrow.calls.map(x=>x[0]),["/api/auth/session"]);
});
test("does not retry a failed grant or fall through to a paid grant",async()=>{
 const a=await setup({tokenStatus:503});assert.equal(await a.run(),null);
 assert.equal(a.calls.filter(x=>x[0].includes("worker.invalid")).length,1);
 assert.ok(a.calls.every(x=>!x[0].includes("paid")));
});
test("close classification and shared call recovery preserve the existing call and cap the retry",()=>{
 const core=source("crew-live.js"),hook=source("web-spa/src/live/useLiveSession.ts"),page=source("web-spa/src/teacher/TextbookPage.tsx");
 assert.match(core,/event\.code===1006&&self\.options\.recoverMemberTransport/);
 assert.match(core,/if\(self\.options\.recoverMemberTransport\)return;\s*self\._beginRecovery\(attempt,"socket-error"/);
 assert.match(hook,/!continuation\?\.networkRetry&&!geminiKey\(\)/);
 assert.match(hook,/reconnectEligible&&owner&&grant&&!relayClosing&&activeMeterDeadline>performance\.now\(\)/);
 assert.match(hook,/if\(!isActive\(\)\|\|!mountedRef\.current\)return;\s*if\(next&&stillCurrent/);
 assert.match(hook,/await startSegment\(next,false,true,carry\)/);
 assert.match(page,/reconnectMemberFreeVoice:memberCamera/);
 assert.match(page,/mode==="camera"&&!memberGate&&<MaterialLiveCamera/);
});
}

test("automatic retry preserves the unanswered learner caption and clears the old draft",async()=>{
  const app=harness();
  await app.render({pageKey:"teacher",manualSpeaking:true,automaticSpeaking:true}).start();
  const {options}=app.sessions[0];
  options.onReadingPhase("reading");
  options.onVoiceActivityEnd();
  options.onInputTranscript("I play tennis");
  assert.equal(app.render().voicePhase,"processing");
  options.onTurnWatchdog("no-reply");
  assert.equal(app.render().voicePhase,"no-reply");
  options.onReadingPhase("reading");
  assert.equal(app.render().input,"");
  assert.equal(app.render().captionTurns.at(-1).input,"I play tennis");
  await app.render().stop();
});

test("ordinary free teacher rollover uses a small recap only in the new session and keeps visible history",async()=>{
 for(const freeContext of [false,true]){
  const initial={...freeGrant,freeContinuation:true,seconds:300};
  const next={...freeGrant,token:freeGrant.token.replace("aaaa","cccc"),seconds:300};
  const app=harness({key:"",memberId:"member",requestPaidVoiceGrant:async()=>assert.fail("must not acquire paid time"),reconnectMemberVoice:async()=>next});
  await app.render({pageKey:"teacher",freeContext,recoveryCaptionScope:"ordinary-mia",openingPrompt:"Say hello"}).start(initial);
  const first=app.sessions[0],history=[];
  for(let i=0;i<12;i++){
   const turn={input:`Learner question ${i}`,output:i===6?'Try “Can I share this data plan?” What would you ask next?':`Teacher answer ${i}, let's keep practising.`};
   history.push(turn);first.options.onTranscriptTurn(turn,history.slice());
  }
  assert.equal(app.sessions.length,1);
  assert.doesNotMatch(first.options.system,/earlierTeacherPractice/);
  first.options.onInputTranscript("What is the next question?");
  settledLimit(app,{status:"ready",day:"2026-12-20",availableSeconds:300,reservedSeconds:0});
  await new Promise(setImmediate);
  assert.equal(app.sessions.length,2);
  const system=app.sessions[1].options.system;
  assert.equal(system.includes("earlierTeacherPractice"),freeContext);
  assert.match(system,/Can I share this data plan/);
  assert.match(system,/What is the next question/);
  assert.equal(app.sessions[1].options.openingPrompt,"");
  assert.equal(app.render().turns.length,12);
  assert.equal(app.render().captionTurns[0].input,"Learner question 0");
  await app.render().stop();
 }
});

test("teacher relay limit finishes normally despite an error close; only settled zero proves empty quota",async()=>{
 for(const balance of [undefined,{status:"ready",availableSeconds:0,reservedSeconds:0},{status:"ready",availableSeconds:90,reservedSeconds:0}]){
  let relays=0,paid=0;
  const app=harness({key:"",memberId:"member",reconnectMemberVoice:async()=>{relays++;return null},requestPaidVoiceGrant:async()=>{paid++;return null}});
  await app.render({pageKey:"teacher",reconnectMemberFreeVoice:"member"}).start({...freeGrant,paidContinuation:false,freeContinuation:false});
  const first=app.sessions[0],turn={input:"My last sentence",output:"Teacher reply"};
  first.options.onTranscriptTurn(turn,[turn]);
  app.sockets[0].receive({kooloMeter:{type:"active",deadlineMs:2000,serverNowMs:0}});
  app.sockets[0].receive({kooloMeter:{type:"closing",reason:"limit"}});
  if(balance)app.sockets[0].receive({kooloMeter:{type:"settled",usedSeconds:20,balance}});
  first.options.onError(Error("Live 已中斷"));
  first.options.onState("error","transport-lost");
  first.options.onTerminal({state:"error",reason:"transport-lost",status:"Live 已中斷"});
  await new Promise(setImmediate);
  const live=app.render();
  assert.equal(live.state,"ended");assert.equal(live.errorKind,null);
  assert.equal(live.guestExpired,true);assert.equal(live.quotaExhausted,balance?.availableSeconds===0);
  assert.equal(live.captionTurns[0].input,"My last sentence");
  assert.equal(live.resumePending,false);
  assert.equal(relays,0);assert.equal(paid,0);
 }
});

test("metered voice loss with time left still shows an error and does not report used-up quota",async()=>{
 const app=harness({key:""});
 await app.render({pageKey:"teacher"}).start(freeGrant);
 app.sockets[0].receive({kooloMeter:{type:"active",deadlineMs:2000,serverNowMs:0}});
 const first=app.sessions[0];
 first.options.onError(new Error("WebSocket disconnected"));
 first.options.onState("error","transport-lost");
 first.options.onTerminal({state:"error",reason:"transport-lost"});
 const live=app.render();
 assert.equal(live.state,"error");
 assert.equal(live.guestExpired,false);
 assert.equal(live.quotaExhausted,false);
});

test("guided teacher keeps the visual lesson tools and grounds a silent correction in the same learner turn",async()=>{
 for(const [key,grant,allowed] of [["",freeGrant,true],["",paidGrant,true],["test-key",undefined,true],["",{...freeGrant,learningFeedback:false},false]]){
  const app=harness({key});
  const board=[{functionDeclarations:[{name:"render_reply"},{name:"focus_teaching_board"}]}];
  await app.render({pageKey:"teacher",language:"英文",courseTeaching:true,promptMode:"guided-course",learningFeedback:true,
   auxiliaryLearningFeedback:false,tools:board,teacherVisual:{mode:"reply",policy:"COURSE OUTLINE",fallbackPolicy:"COURSE OUTLINE"},
   onToolCall:()=>({ok:true})}).start(grant?{...grant,teacherVisual:"reply"}:undefined);
  const options=app.sessions[0].options;
  const names=options.tools.flatMap(group=>group.functionDeclarations.map(tool=>tool.name));
  assert.ok(names.includes("render_reply"));
  assert.equal(names.includes("show_learning_feedback"),allowed);
  assert.match(options.system,/COURSE OUTLINE/);
  assert.equal(/use only the tool, not a spoken recast/.test(options.system),allowed);
  assert.doesNotMatch(options.system,/clear error requires one brief spoken correction/);
  const turn={input:"I go to school yesterday.",output:"How was school?"};
  const unrelated={type:"grammar",original:"This is my phone.",corrected:"That is my phone.",explanation:"Different object."};
  assert.equal(options.onToolCall({name:"show_learning_feedback",id:"first",args:unrelated}).ok,allowed);
  assert.equal(options.onToolCall({name:"show_learning_feedback",id:"lesson",args:{type:"grammar",original:turn.input,corrected:"I went to school yesterday.",explanation:"Past tense."}}).ok,allowed);
  options.onTranscriptTurn(turn,[turn]);
  const live=app.render();
  assert.equal(live.captionTurns[0].input,turn.input);
  assert.equal(live.learningFeedback[0]?.corrected,allowed?"I went to school yesterday.":undefined);
  assert.equal(live.captionTurns[0].output,turn.output);
  await live.stop();
 }
});

test("camera progress follows sent images and completed exchanges across one free reconnect without a new memory grant",async()=>{
 const seen=[];
 const app=harness({memberId:reconnectOwner,key:"",reconnectMemberVoice:async()=>reconnectNew});
 const reading={source:{kind:"camera"},start:(_source,teacher,language,owner)=>{
  seen.push([teacher,language,owner]);
  return {context:()=>"BOOKMARK",image:s=>seen.push(s.kind),observe:t=>seen.push(t.input)};
 }};
 const live=app.render({pageKey:"teacher_textbook",promptRoleId:"emma",language:"英文",reading,reconnectMemberFreeVoice:reconnectOwner});
 await live.start(reconnectFree);activateReconnectMeter(app);
 const first=app.sessions[0].options;
 assert.match(first.system,/BOOKMARK/);first.onVisionSent({staged:true});
 const turn=emitTeacherExchange(app);
 first.onTerminal({state:"error",reason:"transport-lost"});
 await new Promise(setImmediate);
 assert.equal(app.sessions.length,2);assert.doesNotMatch(app.sessions[1].options.system,/BOOKMARK/);
 first.onVisionSent({staged:true});emitTeacherExchange(app);
 assert.deepEqual(seen,[["emma","英文",reconnectOwner],"camera",turn.input,turn.input]);
 await app.render().stop();
});

test("textbook restores only unsent voice photos to the same call, never cancelled or consumed pages",async()=>{
 for(const action of ["pending","cancel","sent"]){
  const staged=[];
  const app=harness({memberId:reconnectOwner,key:"",reconnectMemberVoice:async()=>reconnectNew,startSession:async session=>{
   session.sendImage=(image,options)=>{
    if(options.clear)return true;
    assert.ok(options.stage&&options.voiceOnly);
    staged.push(image.preview||image);return true;
   };
  }});
  const live=app.render({pageKey:"teacher_textbook",reconnectMemberFreeVoice:reconnectOwner});
  await live.start(reconnectFree);activateReconnectMeter(app);
  const first=app.sessions[0].options;
  for(const preview of ["page1","page2"])assert.equal(live.stageCameraImage({preview}),true);
  if(action==="cancel")live.discardStagedImage();
  if(action==="sent")first.onVisionSent({staged:true});
  first.onState("error","transport-lost");
  first.onTerminal({state:"error",reason:"transport-lost"});
  await new Promise(setImmediate);
  assert.equal(app.sessions.length,2);
  assert.deepEqual(staged,action==="pending"?["page1","page2","page2"]:["page1","page2"]);
  assert.equal(app.render().pendingImage?.preview,action==="pending"?"page2":undefined);
  app.sessions[1].options.onVisionSent({staged:true});
  app.sessions[1].options.onState("connecting");app.sessions[1].options.onState("ready");
  assert.equal(app.render().pendingImage,null);
  await app.render().stop();
 }
});

test("teacher playback speeds match normal, fast and slow preferences",async()=>{
 for(const [speakingPace,expected] of [["normal",1],["fast",1.2],["slow",.9]]){
  const app=harness({speakingPace});
  await app.render({pageKey:"teacher",localTeacherTempo:true}).start();
  assert.equal(app.sessions[0].options.getOutputTempo(),expected);
  await app.render().stop();
 }
});
test("short speech retry hint clears pending recognition but accepts a late transcript",async()=>{
 const app=harness();
 await app.render({pageKey:"teacher",manualSpeaking:true,automaticSpeaking:true}).start();
 const {options}=app.sessions[0];
 options.onReadingPhase("reading");
 options.onVoiceActivityEnd();
 assert.equal(app.render().captionMedia.recognizingPending,true);
 options.onTurnWatchdog("no-transcript");
 assert.equal(app.render().voicePhase,"no-transcript");
 assert.equal(app.render().captionMedia.recognizingPending,false);
 options.onInputTranscript("yes");
 assert.equal(app.render().input,"yes");
 assert.equal(app.render().captionMedia.recognizingPending,false);
 options.onOutputTranscript("Great!");
 assert.equal(app.render().output,"Great!");
 await app.render().stop();
});

test("C profile is shared across confirmed free, paid and direct teacher, course and friend calls",async()=>{
 const {MEMORY_TOOL}=require("../web-spa/src/live/sessionRecall.mjs");
 for(const [page,grant,key] of [["teacher",{...freeGrant,sessionRecall:true},""],["teacher",{...paidGrant,token:paidGrant.token.replace("-a0.","-a0-r1."),sessionRecall:true},""],["teacher_textbook",{...freeGrant,sessionRecall:true,teacherVisual:"course"},""],["friend-zoe",{...freeGrant,sessionRecall:true},""],["teacher",undefined,"test-key"],["friend-zoe",undefined,"test-key"]]){
  const app=harness({key});const live=app.render({pageKey:page});await live.start(grant);
  const o=app.sessions.at(-1).options;assert.equal(o.compactContext,true,page);assert.ok(o.tools.flatMap(g=>g.functionDeclarations||[]).some(t=>t.name===MEMORY_TOOL),page);
  assert.equal(o.onToolCall({name:MEMORY_TOOL,args:{query:"train"}}).excerpts.length,0);
  const completed={input:"My train leaves Tuesday",output:"Great",id:"1"};o.onTranscriptTurn(completed,[completed]);o.onTurnComplete({...completed,hasValidOutput:true,hadAudio:true});
  const reply=o.onToolCall({name:MEMORY_TOOL,args:{query:"train"}});assert.equal(reply.excerpts.length,1);assert.equal(reply.excerpts[0].text,completed.input);
  assert.equal(o.onToolCall({name:MEMORY_TOOL,args:{query:"train"}}).ok,true);assert.equal(o.onToolCall({name:MEMORY_TOOL,args:{query:"train"}}).ok,false);
  await live.stop();assert.equal(o.onToolCall({name:MEMORY_TOOL,args:{query:"train"}}).ok,false);
 }
 for(const [page,grant,text,extra] of [["teacher",{...freeGrant,sessionRecall:true},true,{}],["teacher",{...freeGrant,sessionRecall:true,teacherVisual:"assessment"},false,{promptMode:"english-assessment"}],["teacher",{...freeGrant,sessionRecall:true,partnerToken:"other"},false,{}],["live-translation",undefined,false,{}]]){
  const app=harness();const live=app.render({pageKey:page,...extra});await live.start(grant,text);const o=app.sessions.at(-1).options;
  assert.ok(!(o.tools||[]).flatMap(g=>g.functionDeclarations||[]).some(t=>t.name===MEMORY_TOOL));await live.stop();
 }
});
