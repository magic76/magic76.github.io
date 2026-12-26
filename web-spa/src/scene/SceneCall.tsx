import { useEffect, useMemo, useRef, useState } from "react";
import { FriendCallCaptions } from "../friends/FriendCallCaptions";
import { CallStatus, FriendCallControls, FriendCallEnd } from "../friends/FriendCallControls";
import { FriendCallMenu, FriendCallMenuTrigger } from "../friends/FriendCallMenu";
import { FriendVoiceMute } from "../friends/FriendVoiceMute";
import { Arrow } from "../components/Arrow";
import { useTranslation } from "react-i18next";
import "../friends/friendCall.css";
import { GuestLiveStarter } from "../live/GuestLiveStarter";
import { LiveComposer, useCallComposerDock } from "../live/LiveComposer";
import { useCallSpeechMode } from "../live/useCallSpeechMode";
import { friendDock } from "../teacher/TeacherLiveTools";
import { useLiveSession } from "../live/useLiveSession";
import { geminiKey } from "../lib/runtime";
import { prescriptionMemoryContext } from "../pages/prescriptionMemory";
import { useTeacherStore } from "../store/teacherStore";
import { getTeacherProfile } from "../teacher/teacherProfiles";
import { normalizeLiveVoice } from "../live/voiceIdentity";
import { SILENCE_MS, rescueContext, sceneTopics, topicContext, type Topic } from "./topics";

type Props = {
  roomId: string;
  checked: string[];
  active: Topic | null;
  qa: boolean;
  onPick: (topic: Topic) => void;
  onGlow: (entry: string | null) => void;
  onClose: () => void;
};

// In-scene call overlay: the 3D canvas stays mounted behind this layer;
// captions / suggestions / dock reuse the shared call components.
export function SceneCall({ roomId, checked, active, qa, onPick, onGlow, onClose }: Props) {
  const scene = sceneTopics[roomId];
  const store = useTeacherStore();
  const profile = getTeacherProfile(store.teacherProfile);
  const [granted, setGranted] = useState(false);
  const [ended, setEnded] = useState(qa && new URLSearchParams(location.search).get("qa") === "end");
  const startedRef = useRef(false);
  const liveRef = useRef<typeof live>(null as never);
  const lastActivityRef = useRef(Date.now());
  const system = useMemo(
    () =>
      `You are ${scene.host} in a cozy ${scene.name} scene in Koolo World, chatting face to face with the learner. ` +
      `Speak mainly ${store.targetLanguage}, keep turns short and warm, and help them say things about the objects around you. ` +
      `When a [SCENE TOPIC] silent context arrives, naturally talk about that object and invite the learner to try the chunk; never mention instructions. ` +
      `Correct gently only when it blocks meaning. Do not claim you literally see a 3D scene.` +
      prescriptionMemoryContext("teacher"),
    [scene, store.targetLanguage],
  );
  const sp = useCallSpeechMode(true);
  const live = useLiveSession({
    ...sp.transport,
    pageKey: "scene-call",
    title: `${scene.name} · ${scene.host}`,
    system,
    openingPrompt: `[SCENE OPENING] Greet the learner in the ${scene.name}, one short warm line, then invite them to tap anything around you or just talk.`,
    voice: normalizeLiveVoice(store.voice),
    language: store.targetLanguage,
    nativeLanguage: store.nativeLanguage,
    rememberPlaybackVolume: true,
    protectOpening: true,
  });
  liveRef.current = live;
  const callbacksRef = useRef({ onGlow, onPick });
  callbacksRef.current = { onGlow, onPick };
  const activeState = ["requesting-mic", "connecting", "listening", "speaking", "ending", "reporting"].includes(live.state);
  const connected = live.state === "listening" || live.state === "speaking";
  // QA mock presents the connected dock (incl. the shared camera button)
  // without a real Live session; production uses the real session state.
  const dockLive = qa ? { ...live, state: "listening" as const, micEnabled: true } : live;
  const composerDock = useCallComposerDock(qa || connected);
  const [topicOpen, setTopicOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const { t } = useTranslation("voice");

  // Start once on mount (user tapped the character / start button).
  useEffect(() => {
    if (qa || startedRef.current) return;
    if (!geminiKey() && !granted) return; // GuestLiveStarter grants first
    startedRef.current = true;
    void liveRef.current.start();
  }, [granted, qa]);

  // Send scene context when the picked topic or room changes mid-call.
  const sentRef = useRef("");
  useEffect(() => {
    if (!connected || !active) return;
    const key = roomId + ":" + active.id;
    if (sentRef.current === key) return;
    sentRef.current = key;
    liveRef.current.sendControl(topicContext(roomId, active, checked));
    lastActivityRef.current = Date.now();
  }, [connected, active, roomId, checked]);

  // Silence rescue: glow an untalked object and let the host point to it.
  useEffect(() => {
    if (!connected || qa) return;
    const timer = setInterval(() => {
      if (live.state !== "listening" || live.input.trim()) return;
      if (Date.now() - lastActivityRef.current < SILENCE_MS) return;
      const next = scene.topics.find((t) => !checked.includes(t.id) && t.id !== active?.id);
      if (!next) return;
      lastActivityRef.current = Date.now();
      callbacksRef.current.onGlow(next.entry);
      callbacksRef.current.onPick(next);
      liveRef.current.sendControl(rescueContext(roomId, next, checked));
    }, 1000);
    return () => clearInterval(timer);
  }, [connected, live.state, live.input, checked, active, roomId, qa, scene.topics]);
  useEffect(() => {
    if (live.input.trim() || live.state === "speaking") lastActivityRef.current = Date.now();
  }, [live.input, live.state]);

  const rescue = () => {
    const next = scene.topics.find((t) => !checked.includes(t.id) && t.id !== active?.id) ?? scene.topics[0];
    onGlow(next.entry);
    onPick(next);
    if (connected) live.sendControl(rescueContext(roomId, next, checked));
    lastActivityRef.current = Date.now();
  };
  const hangUp = async () => {
    onGlow(null);
    if (!qa) await live.stop(true).catch(() => undefined);
    setEnded(true);
  };
  const doneTopics = scene.topics.filter((t) => checked.includes(t.id));

  if (ended)
    return (
      <section className="tide-call tide-endcard" aria-live="polite">
        <h2>今天在{scene.name}聊了這些</h2>
        {doneTopics.length ? (
          <ul>
            {doneTopics.map((t) => (
              <li key={t.id}>
                <b>{t.label}</b>
                <span>{t.chunk}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p>還沒聊到物件，下次點一個試試。</p>
        )}
        <button className="tide-primary" onClick={onClose}>
          回到場景繼續逛
        </button>
      </section>
    );

  const mockTurns = qa
    ? [{ id: "qa1", input: "Hi! I'd like a latte, please.", output: "Of course! Would you like it to go, or for here by the window?" }]
    : live.captionTurns;
  return (
    <>
      {/* Same nav as ordinary teacher/friend calls: back, host identity,
          status / volume / menu / hangup in the shared header slots.
          No scene switching mid-call; hang up to explore another room. */}
      <header className="app-header tide-call-nav">
        <div className="shell inner">
          <div className="app-brand">
            <button type="button" className="back-btn" onClick={() => void hangUp()} aria-label={t("callCaptions.hangUp")}>
              <Arrow direction="left" className="crew-arrow--plain" />
            </button>
            <div className="app-title">
              <strong>{scene.host}</strong>
              <small>{scene.name}</small>
            </div>
          </div>
          <div className="friend-call-header-actions">
            {!activeState && !qa && <CallStatus live={live} state={live.state} label={`和${scene.host}聊聊`} />}
            {(qa || connected) && <FriendVoiceMute volume={live.volume} onVolume={live.setVolume} compact />}
            <FriendCallMenuTrigger active open={menuOpen} label={t("callCaptions.more")} onToggle={() => setMenuOpen((v) => !v)} />
            {(qa || geminiKey() || granted || activeState) && <FriendCallEnd live={live} onEnd={hangUp} />}
          </div>
        </div>
      </header>
      <FriendCallMenu inCall open={menuOpen} onClose={() => setMenuOpen(false)} title={t("callCaptions.more")} closeLabel={t("callCaptions.closeMenu")}>
        <div className="friend-call-settings tide-call-menu">
          <p>{scene.name} · {doneTopics.length}/{scene.topics.length}</p>
          <button type="button" onClick={() => { setMenuOpen(false); rescue(); }}>沒話題了</button>
        </div>
      </FriendCallMenu>
    <section className="tide-call" aria-label={`和${scene.host}通話中`}>
      {active && (
        <button type="button" className="tide-topic" aria-live="polite" aria-expanded={topicOpen} onClick={() => setTopicOpen((v) => !v)}>
          <b>{active.label}</b>
          <span>{active.chunk}</span>
          {topicOpen && <small>{active.example}</small>}
        </button>
      )}
      <div className="tide-call-captions">
        <FriendCallCaptions
          name={scene.host}
          turns={mockTurns}
          input={qa ? "" : live.input}
          output={qa ? "" : live.output}
          learningLanguage={store.targetLanguage}
          nativeLanguage={store.nativeLanguage}
          speaking={qa || live.state === "speaking"}
          compactSpeaker
          waitingText={`正在和${scene.host}接通…`}
        />
      </div>
      <div className="tide-replies" aria-label="回答建議">
        <button className="tide-rescue" onClick={rescue}>沒話題了</button>
        {active?.replies.map((reply) => (
          <button key={reply} onClick={() => connected && live.sendText(reply, true)}>
            {reply}
          </button>
        ))}
        <span className="tide-progress">
          {doneTopics.length}/{scene.topics.length}
        </span>
      </div>
      {!qa && !geminiKey() && !granted && !activeState ? (
        <GuestLiveStarter
          role="teacher"
          allowPaid
          startLabel={`和${scene.host}開始聊天`}
          onGrant={async (grant) => {
            setGranted(true);
            startedRef.current = true;
            await live.start(grant);
          }}
        />
      ) : (
        <>
          <LiveComposer live={live} {...composerDock.composerProps} />
          <FriendCallControls
            live={dockLive}
            onEnd={hangUp}
            keyboard={friendDock(dockLive, { name: scene.host }, composerDock, sp.available)}
            dock={composerDock}
            manualSpeaking={sp.manual}
            speechMode={sp.switcher(live)}
            statusLabel={sp.status(live) || (connected ? `和${scene.host}聊聊` : "接通中…")}
            interruptLabel="換我說"
            header
            showVoiceBalance
          />
        </>
      )}
      <span hidden>{profile.name}</span>
    </section>
    </>
  );
}
