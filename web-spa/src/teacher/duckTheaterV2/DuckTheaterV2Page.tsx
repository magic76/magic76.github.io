import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { speakLearningText, stopLearningSpeech } from "../learningSpeech";
import { installPiperVoice, PIPER_CAT_VOICE_ID, preparePiperSpeech } from "../learningPiper";
import {
  advanceBeat,
  createInitialPlayerState,
  exploreOtherEndings,
  getCurrentBeat,
  getCurrentNode,
  goBackToPreviousChoice,
  restartEpisode,
  selectChoice,
  togglePause,
  type TheaterPlayerState,
} from "./engine";
import { EPISODE_WHOS_PAYING } from "./episodeWhosPaying";
import { SCENE_BG_URLS } from "./assets";
import { playTheaterV2Sfx } from "./sfx";
import { duckSpeechDelivery } from "../duckSpeechDelivery";
import { startTheaterSpeech } from "./playback";
import { loadDiscoveredEndings, recordDiscoveredEnding } from "./storage";
import { DuckChalkText } from "../DuckChalkText";
import { DuckOutfitPicker } from "../DuckOutfitPicker";
import { useDuckOutfit } from "../duckWardrobe";
import { DuckTheaterV2Stage, type DuckTheaterV2StageHandle } from "./DuckTheaterV2Stage";
import type { TheaterBeat, TheaterEpisode } from "./types";
import "./duckTheaterV2.css";

function theaterVoiceOptions(beat: TheaterBeat) {
  const cat = beat.speaker === "cat";
  return {
    ...duckSpeechDelivery({ id: beat.id, speaker: cat ? "cat" : "duck" }, beat.lineEn ?? ""),
    voiceIndex: cat ? 1 : 0,
    piperVoiceId: cat ? PIPER_CAT_VOICE_ID : undefined,
  };
}

const DEFAULT_ENDING_SLOTS = [
  { id: "A1_bankrupt_friendship", code: "A1", titleZh: "破產的友誼" },
  { id: "A2_vanishing_cake", code: "A2", titleZh: "消失的蛋糕" },
  { id: "B1_suspicious_wallet", code: "B1", titleZh: "可疑的錢包" },
  { id: "B2_wash_dishes", code: "B2", titleZh: "打工還債" },
] as const;

export interface DuckTheaterV2PlayerProps {
  episode?: TheaterEpisode;
  immersive?: boolean;
  onNextEpisode?: () => void;
  nextEpisodeTitle?: string;
  onPracticeTeacher?: () => void;
  onReachEnding?: () => void;
  backTo?: string;
}

export function DuckTheaterV2Player({
  episode = EPISODE_WHOS_PAYING,
  immersive = false,
  onNextEpisode,
  nextEpisodeTitle,
  onPracticeTeacher,
  onReachEnding,
  backTo = "/teacher/scenarios",
}: DuckTheaterV2PlayerProps) {
  const stageRef = useRef<DuckTheaterV2StageHandle | null>(null);
  const [duckOutfit, setDuckOutfit] = useDuckOutfit();
  const [state, setState] = useState<TheaterPlayerState>(() =>
    createInitialPlayerState(episode, loadDiscoveredEndings(episode.id, episode.endingIds)),
  );
  const [readyEpisode, setReadyEpisode] = useState("");
  const ready = readyEpisode === episode.id;
  const [muted, setMuted] = useState(false);
  const [showCaptions, setShowCaptions] = useState(true);
  const [speaking, setSpeaking] = useState(false);
  const [startedBeatKey, setStartedBeatKey] = useState("");
  const [slowReview, setSlowReview] = useState(false);
  const [choicesReady, setChoicesReady] = useState(false);
  const [showChoiceHelp, setShowChoiceHelp] = useState(false);
  const [pendingChoice, setPendingChoice] = useState<{ id: string; token: number } | null>(null);
  const choicePendingRef = useRef<number | null>(null);
  const activeSpeechRef = useRef<ReturnType<typeof startTheaterSpeech> | null>(null);
  const [polaroidUrl, setPolaroidUrl] = useState<string | null>(null);
  useEffect(() => {
    void installPiperVoice(() => {}).catch(() => {});
  }, []);

  const reducedMotion = useMemo(() => {
    if (typeof window === "undefined") return false;
    return Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
  }, []);

  const node = getCurrentNode(episode, state);
  const beat = getCurrentBeat(episode, state);
  const syncVoiceTimeline = Boolean(beat.lineEn);
  const beatKey = `${episode.id}:${state.runToken}:${beat.id}`;
  const waitingForSpeech = syncVoiceTimeline && !muted && state.phase === "playing" && startedBeatKey !== beatKey;

  const mutedRef = useRef(muted);
  mutedRef.current = muted;
  const runTokenRef = useRef(state.runToken);
  runTokenRef.current = state.runToken;

  // Cleanup speech on unmount
  useEffect(() => {
    return () => {
      choicePendingRef.current = null;
      activeSpeechRef.current?.cancel();
      stopLearningSpeech();
    };
  }, []);

  // Persist discovered ending whenever an ending is reached
  useEffect(() => {
    if (state.phase === "ending" && node.ending) {
      const updated = recordDiscoveredEnding(episode.id, node.ending.id, episode.endingIds);
      setState((prev) =>
        prev.discoveredEndings.length === updated.length ? prev : { ...prev, discoveredEndings: updated },
      );
      setPolaroidUrl(stageRef.current?.captureSnapshot() ?? null);
      onReachEnding?.();
    } else {
      setPolaroidUrl(null);
    }
  }, [episode.endingIds, episode.id, node.ending, onReachEnding, state.phase]);

  // Delay showing choices slightly (e.g., 500ms dramatic beat) after entering "choosing"
  useEffect(() => {
    if (state.phase !== "choosing") {
      setChoicesReady(false);
      return undefined;
    }
    const delay = reducedMotion ? 80 : (node.choiceDelayMs ?? 450);
    const timer = window.setTimeout(() => {
      setChoicesReady(true);
    }, delay);
    return () => window.clearTimeout(timer);
  }, [node.choiceDelayMs, reducedMotion, state.nodeId, state.phase, state.runToken]);

  // The stage reports readiness after Godot preparation or the fallback canvas assets load.

  // Beat playback loop (visual timing + synchronized SFX + device TTS with safe fallback)
  useEffect(() => {
    if (!ready || state.phase !== "playing" || state.paused) {
      setSpeaking(false);
      return undefined;
    }

    let cancelled = false;
    const token = state.runToken;
    const timers: number[] = [];

    const minDuration = reducedMotion ? Math.min(beat.durationMs, 1400) : beat.durationMs;
    let resolveMin: (() => void) | undefined;
    const minWait = new Promise<void>((resolve) => { resolveMin = resolve; });
    let visualStarted = false;
    const startVisual = () => {
      if (visualStarted || cancelled || runTokenRef.current !== token) return;
      visualStarted = true;
      if (syncVoiceTimeline) setStartedBeatKey(beatKey);
      playTheaterV2Sfx(beat.sfx, mutedRef.current);
      timers.push(window.setTimeout(() => resolveMin?.(), minDuration));
    };
    // Every spoken beat synchronizes gestures with the actual audible playback.
    if (!syncVoiceTimeline || mutedRef.current) startVisual();

    const speechWait = (async () => {
      if (mutedRef.current || !beat.lineEn) return;

      const voiceOpts = theaterVoiceOptions(beat);
      const next = node.beats[state.beatIndex + 1];
      const playback = startTheaterSpeech(
        beat.lineEn,
        (onPlayback) => speakLearningText(beat.lineEn!, "en-US", { ...voiceOpts, onPlayback }),
        stopLearningSpeech,
        () => {
          if (!cancelled && runTokenRef.current === token && !mutedRef.current) {
            startVisual();
            setSpeaking(true);
            if (next?.lineEn) {
              const direction = theaterVoiceOptions(next);
              preparePiperSpeech(next.lineEn, "normal", direction.rateScale, direction.piperPitchScale, direction.piperVoiceId);
            }
          }
        },
      );
      activeSpeechRef.current = playback;
      try {
        await playback.done;
      } finally {
        if (activeSpeechRef.current === playback) activeSpeechRef.current = null;
        if (!cancelled && runTokenRef.current === token) {
          // A muted/failed/blocked request still receives full subtitle time.
          startVisual();
          setSpeaking(false);
        }
      }
    })();

    void Promise.all([minWait, speechWait]).then(() => {
      if (cancelled || runTokenRef.current !== token) return;
      setState((prev) => {
        if (prev.runToken !== token || prev.paused || prev.phase !== "playing") return prev;
        return advanceBeat(episode, prev);
      });
    });

    return () => {
      cancelled = true;
      for (const id of timers) window.clearTimeout(id);
      resolveMin?.();
      activeSpeechRef.current?.cancel();
      stopLearningSpeech();
      setSpeaking(false);
    };
  }, [beat, beatKey, episode, ready, reducedMotion, state.paused, state.phase, state.runToken, syncVoiceTimeline, node.beats, state.beatIndex]);

  const handleChoose = useCallback(
    (optionId: string) => {
      const option = node.choices?.find((item) => item.id === optionId);
      const token = state.runToken;
      if (!option || state.phase !== "choosing" || choicePendingRef.current === token) return;
      choicePendingRef.current = token;
      setPendingChoice({ id: optionId, token });
      stopLearningSpeech();
      void (async () => {
        if (!mutedRef.current) {
          const playback = startTheaterSpeech(
            option.labelEn,
            (onPlayback) => speakLearningText(option.labelEn, "en-US", { speed: "normal", onPlayback }),
            stopLearningSpeech,
          );
          activeSpeechRef.current = playback;
          await playback.done;
          if (activeSpeechRef.current === playback) activeSpeechRef.current = null;
        }
        if (choicePendingRef.current !== token || runTokenRef.current !== token) return;
        stopLearningSpeech();
        choicePendingRef.current = null;
        setPendingChoice(null);
        setState((prev) => prev.runToken === token ? selectChoice(episode, prev, optionId) : prev);
      })();
    },
    [episode, node.choices, state.phase, state.runToken],
  );

  const handleBackChoice = useCallback(() => {
    choicePendingRef.current = null;
    setPendingChoice(null);
    activeSpeechRef.current?.cancel();
    stopLearningSpeech();
    setState((prev) => goBackToPreviousChoice(episode, prev));
  }, [episode]);

  const handleExploreOthers = useCallback(() => {
    choicePendingRef.current = null;
    setPendingChoice(null);
    activeSpeechRef.current?.cancel();
    stopLearningSpeech();
    setState((prev) => exploreOtherEndings(episode, prev));
  }, [episode]);

  const handleRestart = useCallback(() => {
    choicePendingRef.current = null;
    setPendingChoice(null);
    activeSpeechRef.current?.cancel();
    stopLearningSpeech();
    setState((prev) => restartEpisode(episode, prev));
  }, [episode]);

  const handleTogglePause = useCallback(() => {
    setStartedBeatKey("");
    activeSpeechRef.current?.cancel();
    stopLearningSpeech();
    setState((prev) => togglePause(prev));
  }, []);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      if (next) {
        activeSpeechRef.current?.cancel();
        stopLearningSpeech();
      }
      return next;
    });
  }, []);

  const handleSpeakReviewLine = useCallback(
    (lineEn: string) => {
      stopLearningSpeech();
      void speakLearningText(lineEn, "en-US", {
        speed: slowReview ? "slow" : "normal",
        pitch: 1.0,
      }).catch(() => {});
    },
    [slowReview],
  );

  // Keyboard shortcuts: 1 / 2 to pick choices, Space to pause/resume
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (state.phase === "choosing" && choicesReady && node.choices) {
        if (e.key === "1" && node.choices[0]) {
          e.preventDefault();
          handleChoose(node.choices[0].id);
        } else if (e.key === "2" && node.choices[1]) {
          e.preventDefault();
          handleChoose(node.choices[1].id);
        }
      } else if (e.key === " " && state.phase === "playing") {
        e.preventDefault();
        handleTogglePause();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [choicesReady, handleChoose, handleTogglePause, node.choices, state.phase]);

  const discoveredSet = useMemo(() => new Set(state.discoveredEndings), [state.discoveredEndings]);
  const endingSlots = episode.endingSlots ?? DEFAULT_ENDING_SLOTS;
  const catName = episode.speakerNames?.cat ?? "Cat Waiter";
  const duckName = episode.speakerNames?.duck ?? "Koolo Duck";

  const caption = showCaptions && beat.lineEn && ready && state.phase !== "ending" && (
    <div className="dtv2-caption-bar" role="status" aria-live="polite" data-testid="dtv2-caption">
      {beat.speaker && beat.speaker !== "none" && (
        <span className="dtv2-caption-speaker">
          {beat.speaker === "cat" ? catName : duckName}
        </span>
      )}
      <p className="dtv2-caption-en"><DuckChalkText key={beatKey} text={beat.lineEn} phrases={episode.phraseComparisons.map((item) => item.en)} quiz={state.phase === "choosing"} /></p>
    </div>
  );

  const content = (
    <main className={`dtv2-shell${immersive ? " is-immersive" : ""}`} data-testid="duck-theater-v2-page">
      <section className="dtv2-frame" aria-label={`${episode.titleZh} ${episode.titleEn}`}>
        <header className="dtv2-topbar">
          <div className="dtv2-title-group">
            <Link to={backTo} className="dtv2-back-link" aria-label="返回情境劇場">
              ←
            </Link>
            <span className="dtv2-ep-title">{episode.titleZh}</span>
            <span className="dtv2-progress-pill" data-testid="dtv2-discovery-count">
              {state.discoveredEndings.length}/{episode.endingIds.length}
            </span>
          </div>
          <div className="dtv2-controls">
            <button
              type="button"
              className="dtv2-icon-btn"
              aria-pressed={muted}
              aria-label={muted ? "開啟聲音" : "靜音"}
              onClick={handleToggleMute}
            >
              {muted ? "靜音" : "聲音"}
            </button>
            <button
              type="button"
              className="dtv2-icon-btn"
              aria-pressed={!showCaptions}
              aria-label={showCaptions ? "隱藏字幕" : "顯示字幕"}
              onClick={() => setShowCaptions((v) => !v)}
            >
              {showCaptions ? "字幕" : "無字幕"}
            </button>
            <button
              type="button"
              className="dtv2-icon-btn"
              aria-pressed={state.paused}
              aria-label={state.paused ? "繼續播放" : "暫停播放"}
              disabled={state.phase !== "playing"}
              onClick={handleTogglePause}
            >
              {state.paused ? "繼續" : "暫停"}
            </button>
            <DuckOutfitPicker outfit={duckOutfit} onChange={setDuckOutfit} compact />
            <button
              type="button"
              className="dtv2-icon-btn"
              aria-label="重新開始"
              onClick={handleRestart}
            >
              重播
            </button>
          </div>
        </header>

        <div className="dtv2-stage-wrap">
          <DuckTheaterV2Stage
            ref={stageRef}
            episode={episode}
            beat={beat}
            runToken={state.runToken}
            onReady={setReadyEpisode}
            paused={!ready || state.paused || waitingForSpeech || state.phase === "ending"}
            choosing={state.phase === "choosing"}
            speaking={state.phase === "playing" && (speaking || (muted && Boolean(beat.lineEn)))}
            reducedMotion={reducedMotion}
            outfit={duckOutfit}
          />

          {state.phase === "choosing" && caption}
        </div>

        <footer className="dtv2-dock" aria-label="互動選項區">
          {state.phase === "choosing" && choicesReady && node.choices ? (
            <div className="dtv2-choices" role="group" aria-label={node.choicePrompt || "選擇你的英文回應"}>
              {node.choicePrompt && (
                <p className="dtv2-choice-prompt" data-testid="dtv2-choice-prompt">
                  {node.choicePrompt}
                </p>
              )}
              <button type="button" className="dtv2-choice-help" aria-pressed={showChoiceHelp} onClick={() => setShowChoiceHelp((v) => !v)}>中文提示</button>
              {node.choices.map((opt, idx) => (
                <button
                  key={opt.id}
                  type="button"
                  className="dtv2-choice-btn"
                  disabled={state.choiceLocked || pendingChoice?.token === state.runToken}
                   aria-pressed={pendingChoice?.token === state.runToken && pendingChoice?.id === opt.id}
                  data-testid={`dtv2-choice-${opt.id}`}
                  onClick={() => handleChoose(opt.id)}
                >
                  <span>{opt.labelEn}{showChoiceHelp&&<small className="dtv2-choice-zh">{opt.labelZh}</small>}</span>
                  <span className="dtv2-choice-key" aria-hidden="true">
                    {idx + 1}
                  </span>
                </button>
              ))}
            </div>
          ) : state.phase === "playing" && caption && !state.paused ? (
            caption
          ) : (
            <p className="dtv2-dock-hint">
              {!ready ? "準備開演……" : state.paused
                ? "已暫停演出，點擊上方「繼續」接續播放"
                : state.phase === "choosing"
                  ? "輪到你回應了……"
                  : "演出進行中……"}
            </p>
          )}
        </footer>

        {state.phase === "ending" && node.ending && (
          <div className="dtv2-ending-overlay" role="dialog" aria-modal="true" aria-label="結局拍立得回顧">
            <article className="dtv2-polaroid" data-testid={`dtv2-ending-${node.ending.code}`}>
              <div className="dtv2-polaroid-photo-wrap">
                {(polaroidUrl || SCENE_BG_URLS[beat.scene]) && (
                  <img
                    src={polaroidUrl || SCENE_BG_URLS[beat.scene]}
                    alt={`${node.ending.code} ${node.ending.titleZh}`}
                    className="dtv2-polaroid-photo"
                  />
                )}
                <span className="dtv2-ending-badge">
                  ENDING {node.ending.code}
                </span>
              </div>

              <div className="dtv2-ending-header">
                <h1 className="dtv2-ending-title">{node.ending.titleZh}</h1>
                <span className="dtv2-ending-count">
                  已發現 {state.discoveredEndings.length}/{episode.endingIds.length}
                </span>
              </div>

              <p className="dtv2-ending-tagline">{node.ending.taglineZh}</p>

              <div className="dtv2-review-box">
                <div className="dtv2-review-top">
                  <h2 className="dtv2-review-heading">點句子聽發音與回顧</h2>
                  <button
                    type="button"
                    className="dtv2-speed-btn"
                    aria-pressed={slowReview}
                    onClick={() => setSlowReview((v) => !v)}
                  >
                    {slowReview ? "慢速中" : "正常語速"}
                  </button>
                </div>
                <ul className="dtv2-review-list">
                  {node.ending.chosenPath.map((step) => (
                    <li key={step.en} className="dtv2-review-item">
                      <button
                        type="button"
                        className="dtv2-speak-line-btn"
                        onClick={() => handleSpeakReviewLine(step.en)}
                      >
                        <span className="dtv2-review-en">{step.en}</span>
                        <span className="dtv2-review-zh">{step.zh}</span>
                      </button>
                    </li>
                  ))}
                </ul>
                <details className="dtv2-compare-details">
                  <summary>劇場金句與關鍵句型（點擊可聽發音）</summary>
                  <button type="button" className="dtv2-speak-line-btn" onClick={() => handleSpeakReviewLine(node.ending!.closingLineEn)}>
                    <span className="dtv2-review-en">"{node.ending.closingLineEn}"</span>
                    <span className="dtv2-review-zh">{node.ending.closingLineZh}</span>
                  </button>
                  <p className="dtv2-review-note">{node.ending.highlightNoteZh}</p>
                  <ul className="dtv2-compare-list">
                    {episode.phraseComparisons.map((item) => (
                      <li key={item.en} className="dtv2-compare-item">
                        <button
                          type="button"
                          className="dtv2-speak-line-btn"
                          onClick={() => handleSpeakReviewLine(item.en)}
                        >
                          <strong>{item.en}</strong>（{item.zh}）— {item.nuanceZh}
                        </button>
                      </li>
                    ))}
                  </ul>
                </details>
              </div>

              <div className="dtv2-slots" aria-label="結局收集進度">
                {endingSlots.map((slot) => {
                  const found = discoveredSet.has(slot.id);
                  return (
                    <div key={slot.id} className={`dtv2-slot ${found ? "is-found" : ""}`}>
                      {found ? `${slot.code} ${slot.titleZh}` : `${slot.code} ？未發現`}
                    </div>
                  );
                })}
              </div>

              <div className="dtv2-actions">
                <button
                  type="button"
                  className="dtv2-action-btn is-primary"
                  data-testid="dtv2-back-choice"
                  onClick={handleBackChoice}
                >
                  回到上一個選擇
                </button>
                {onNextEpisode ? (
                  <button
                    type="button"
                    className="dtv2-action-btn"
                    data-testid="dtv2-next-episode"
                    onClick={onNextEpisode}
                  >
                    下一情境：{nextEpisodeTitle || "下一個"} →
                  </button>
                ) : (
                  <button
                    type="button"
                    className="dtv2-action-btn"
                    data-testid="dtv2-explore-others"
                    onClick={handleExploreOthers}
                  >
                    探索其他結局
                  </button>
                )}
                <button
                  type="button"
                  className="dtv2-action-btn"
                  data-testid="dtv2-restart"
                  onClick={handleRestart}
                >
                  重新開始
                </button>
                {onPracticeTeacher ? (
                  <button
                    type="button"
                    className="dtv2-action-btn dtv2-practice-link"
                    data-testid="dtv2-practice-teacher"
                    onClick={() => {
                      stopLearningSpeech();
                      onPracticeTeacher();
                    }}
                  >
                    換你說，跟 AI 老師演一遍 →
                  </button>
                ) : (
                  <Link
                    to="/teacher/scenarios/cafe-order"
                    className="dtv2-action-btn dtv2-practice-link"
                    data-testid="dtv2-practice-cafe"
                  >
                    去咖啡廳實戰開口練 →
                  </Link>
                )}
              </div>
            </article>
          </div>
        )}
      </section>
    </main>
  );

  if (immersive && typeof document !== "undefined") {
    return createPortal(content, document.body);
  }
  return content;
}

export function DuckTheaterV2Page() {
  return <DuckTheaterV2Player episode={EPISODE_WHOS_PAYING} />;
}

export default DuckTheaterV2Page;
