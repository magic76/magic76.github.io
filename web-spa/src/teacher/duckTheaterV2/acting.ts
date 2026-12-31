import type { TheaterBeat } from "./types";

/** Sample from the beat clock. A late animation frame skips ahead without repeating reactions. */
export function actingAt(beat: TheaterBeat, elapsedMs: number, reducedMotion: boolean) {
  const frame = {
    duck: beat.duckPose,
    cat: beat.catPose,
    zoom: reducedMotion ? 1 : (beat.camZoom ?? 1),
    focus: beat.camX ?? 0.5,
    duckX: beat.duckX ?? 0.36,
    catX: beat.catX ?? 0.74,
  };
  if (reducedMotion) return frame;
  const cycle = beat.duckLoopPoses;
  if (cycle?.length) {
    frame.duck = cycle[Math.floor(elapsedMs * (beat.duckLoopFps ?? 4) / 1000) % cycle.length];
  }
  for (const cue of beat.cues ?? []) {
    if (cue.ms > elapsedMs) break;
    frame.duck = cue.duck ?? frame.duck;
    frame.cat = cue.cat ?? frame.cat;
    frame.zoom = cue.zoom ?? frame.zoom;
    frame.focus = cue.focus ?? frame.focus;
    frame.duckX = cue.duckX ?? frame.duckX;
    frame.catX = cue.catX ?? frame.catX;
  }
  return frame;
}

// The two hands are drawn together. Play the contact twice, then release once and hold.
const shake = [
  [0, 0], [260, 1], [440, 2], [600, 3], [790, 4], [970, 5], [1140, 4],
  [1330, 5], [1540, 4], [1800, 3], [1960, 6], [2120, 1], [2260, 7],
] as const;

export function handshakeFrame(ms: number): number {
  let frame = 0;
  for (const [at, next] of shake) {
    if (ms < at) break;
    frame = next;
  }
  return frame;
}

/** Return one position per actual plate. New plates land in order rather than duplicating a stack. */
export function plateTop(index: number, count: number, elapsedMs: number, reduced: boolean): number {
  const landed = 365 - 8 * index;
  if (reduced || count <= 2 || !index) return landed;
  const t = Math.max(0, Math.min(1, (elapsedMs - (index - 1) * 85) / 275));
  return landed - 89 * (1 - t) ** 2;
}

export function progress(ms: number, start: number, duration: number): number {
  const u = Math.max(0, Math.min(1, (ms - start) / duration));
  return u * u * (3 - 2 * u);
}
