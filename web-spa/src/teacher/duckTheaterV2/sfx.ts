import { playDuckSfx } from "../duckShowSfx";
import type { TheaterSfxId } from "./types";

let ctxRef: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  try {
    if (!ctxRef) ctxRef = new Ctor();
    if (ctxRef.state === "suspended") void ctxRef.resume();
    return ctxRef;
  } catch {
    return null;
  }
}

function playFilteredNoise(
  ctx: AudioContext,
  durationSec: number,
  freqStart: number,
  freqEnd: number,
  q: number,
  peakGain: number,
  delaySec = 0,
): void {
  const startAt = ctx.currentTime + delaySec;
  const length = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    const env = Math.sin((i / length) * Math.PI);
    data[i] = (Math.random() * 2 - 1) * env;
  }
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.setValueAtTime(freqStart, startAt);
  if (freqEnd !== freqStart) {
    filter.frequency.exponentialRampToValueAtTime(Math.max(80, freqEnd), startAt + durationSec);
  }
  filter.Q.setValueAtTime(q, startAt);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, startAt);
  gain.gain.linearRampToValueAtTime(peakGain, startAt + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, startAt + durationSec);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  src.start(startAt);
}

function playTone(
  ctx: AudioContext,
  type: OscillatorType,
  fStart: number,
  fEnd: number,
  durationSec: number,
  peakGain: number,
  delaySec = 0,
): void {
  const startAt = ctx.currentTime + delaySec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(fStart, startAt);
  if (fEnd !== fStart) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, fEnd), startAt + durationSec);
  }
  gain.gain.setValueAtTime(0.0001, startAt);
  gain.gain.linearRampToValueAtTime(peakGain, startAt + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, startAt + durationSec);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(startAt);
  osc.stop(startAt + durationSec + 0.02);
}

export function playTheaterV2Sfx(sfx: TheaterSfxId | undefined, muted: boolean): void {
  if (muted || !sfx || sfx === "none") return;
  if (sfx === "bell" || sfx === "whoosh" || sfx === "ding" || sfx === "hmm" || sfx === "whoa" || sfx === "aha") {
    playDuckSfx(sfx);
    return;
  }
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    if (sfx === "paper") {
      // Crisp receipt paper slide & tap on café table
      playFilteredNoise(ctx, 0.14, 1800, 3200, 2.2, 0.05);
      playFilteredNoise(ctx, 0.08, 2400, 1400, 1.8, 0.035, 0.09);
    } else if (sfx === "plate") {
      // Ceramic plate clink
      playTone(ctx, "sine", 1480, 1320, 0.11, 0.055);
      playTone(ctx, "triangle", 2620, 2480, 0.07, 0.035, 0.015);
    } else if (sfx === "pocket") {
      // Fabric patting / rummaging sound
      playFilteredNoise(ctx, 0.11, 520, 880, 1.4, 0.055);
      playFilteredNoise(ctx, 0.1, 640, 440, 1.4, 0.045, 0.13);
    } else if (sfx === "water") {
      // Soapy sponge scrub & bubble swish
      playFilteredNoise(ctx, 0.18, 900, 2100, 1.2, 0.045);
      playTone(ctx, "sine", 480, 820, 0.08, 0.03, 0.12);
    } else if (sfx === "pop") {
      // Single soap bubble pop
      playTone(ctx, "sine", 340, 920, 0.07, 0.06);
    }
  } catch {
    // Ignore autoplay errors silently
  }
}
