import type { TheaterBeat, TheaterChoiceOption, TheaterEpisode, TheaterNode } from "./types";

export type TheaterPhase = "playing" | "choosing" | "ending";

export interface TheaterPlayerState {
  episodeId: string;
  nodeId: string;
  beatIndex: number;
  phase: TheaterPhase;
  paused: boolean;
  /** Monotonic token incremented on every navigation/reset so stale async callbacks are ignored. */
  runToken: number;
  /** Choice lock for the current node to prevent double-tap duplicate transitions. */
  choiceLocked: boolean;
  discoveredEndings: string[];
}

export function createInitialPlayerState(
  episode: TheaterEpisode,
  discoveredEndings: string[] = [],
): TheaterPlayerState {
  return {
    episodeId: episode.id,
    nodeId: episode.startNodeId,
    beatIndex: 0,
    phase: "playing",
    paused: false,
    runToken: 1,
    choiceLocked: false,
    discoveredEndings: [...discoveredEndings],
  };
}

export function getCurrentNode(episode: TheaterEpisode, state: TheaterPlayerState): TheaterNode {
  return episode.nodes[state.nodeId] ?? episode.nodes[episode.startNodeId];
}

export function getCurrentBeat(episode: TheaterEpisode, state: TheaterPlayerState): TheaterBeat {
  const node = getCurrentNode(episode, state);
  const clamped = Math.max(0, Math.min(state.beatIndex, node.beats.length - 1));
  return node.beats[clamped];
}

export function advanceBeat(episode: TheaterEpisode, state: TheaterPlayerState): TheaterPlayerState {
  if (state.phase !== "playing" || state.paused) return state;
  const node = getCurrentNode(episode, state);
  if (state.beatIndex + 1 < node.beats.length) {
    return {
      ...state,
      beatIndex: state.beatIndex + 1,
    };
  }
  if (node.kind === "ending" && node.ending) {
    const nextDiscovered = state.discoveredEndings.includes(node.ending.id)
      ? state.discoveredEndings
      : [...state.discoveredEndings, node.ending.id];
    return {
      ...state,
      phase: "ending",
      choiceLocked: false,
      discoveredEndings: nextDiscovered,
    };
  }
  return {
    ...state,
    phase: "choosing",
    choiceLocked: false,
  };
}

export function selectChoice(
  episode: TheaterEpisode,
  state: TheaterPlayerState,
  optionId: string,
): TheaterPlayerState {
  if (state.phase !== "choosing" || state.choiceLocked) return state;
  const node = getCurrentNode(episode, state);
  const chosen: TheaterChoiceOption | undefined = node.choices?.find((c) => c.id === optionId);
  if (!chosen || !episode.nodes[chosen.nextNodeId]) return state;
  return {
    ...state,
    nodeId: chosen.nextNodeId,
    beatIndex: 0,
    phase: "playing",
    paused: false,
    runToken: state.runToken + 1,
    choiceLocked: true,
  };
}

/**
 * Jump directly back to the parent choice node (last beat, choosing phase)
 * so the player sees the restored props and can pick the other option immediately.
 */
export function goBackToPreviousChoice(
  episode: TheaterEpisode,
  state: TheaterPlayerState,
): TheaterPlayerState {
  const node = getCurrentNode(episode, state);
  const targetId = node.parentChoiceNodeId ?? episode.firstChoiceNodeId;
  const targetNode = episode.nodes[targetId] ?? episode.nodes[episode.firstChoiceNodeId];
  return {
    ...state,
    nodeId: targetNode.id,
    beatIndex: Math.max(0, targetNode.beats.length - 1),
    phase: "choosing",
    paused: false,
    runToken: state.runToken + 1,
    choiceLocked: false,
  };
}

/**
 * Jump straight to the first choice point without replaying the opening bill scene.
 */
export function exploreOtherEndings(
  episode: TheaterEpisode,
  state: TheaterPlayerState,
): TheaterPlayerState {
  const firstNode = episode.nodes[episode.firstChoiceNodeId];
  return {
    ...state,
    nodeId: firstNode.id,
    beatIndex: Math.max(0, firstNode.beats.length - 1),
    phase: "choosing",
    paused: false,
    runToken: state.runToken + 1,
    choiceLocked: false,
  };
}

/**
 * Replay the episode from the opening scene while preserving discovered endings.
 */
export function restartEpisode(
  episode: TheaterEpisode,
  state: TheaterPlayerState,
): TheaterPlayerState {
  return {
    ...state,
    nodeId: episode.startNodeId,
    beatIndex: 0,
    phase: "playing",
    paused: false,
    runToken: state.runToken + 1,
    choiceLocked: false,
  };
}

export function togglePause(state: TheaterPlayerState): TheaterPlayerState {
  if (state.phase !== "playing") return state;
  return {
    ...state,
    paused: !state.paused,
  };
}

/**
 * Graph validator used by unit tests to ensure all links resolve and all endings are reachable.
 */
export function validateEpisodeGraph(episode: TheaterEpisode): {
  valid: boolean;
  errors: string[];
  reachableEndings: string[];
} {
  const errors: string[] = [];
  if (!episode.nodes[episode.startNodeId]) {
    errors.push(`Missing startNodeId: ${episode.startNodeId}`);
  }
  if (!episode.nodes[episode.firstChoiceNodeId]) {
    errors.push(`Missing firstChoiceNodeId: ${episode.firstChoiceNodeId}`);
  }
  const visited = new Set<string>();
  const reachableEndings = new Set<string>();
  const queue = [episode.startNodeId];
  while (queue.length > 0) {
    const id = queue.shift()!;
    if (visited.has(id)) continue;
    visited.add(id);
    const node = episode.nodes[id];
    if (!node) {
      errors.push(`Broken node reference: ${id}`);
      continue;
    }
    if (!node.beats.length) {
      errors.push(`Node ${id} has no beats`);
    }
    if (node.parentChoiceNodeId && !episode.nodes[node.parentChoiceNodeId]) {
      errors.push(`Node ${id} has invalid parentChoiceNodeId: ${node.parentChoiceNodeId}`);
    }
    if (node.kind === "ending") {
      if (!node.ending) errors.push(`Ending node ${id} missing ending metadata`);
      else reachableEndings.add(node.ending.id);
    } else {
      if (!node.choices || node.choices.length < 2) {
        errors.push(`Non-ending node ${id} must define at least 2 choices`);
      } else {
        for (const ch of node.choices) {
          if (!episode.nodes[ch.nextNodeId]) {
            errors.push(`Choice ${ch.id} in ${id} points to missing node ${ch.nextNodeId}`);
          } else {
            queue.push(ch.nextNodeId);
          }
        }
      }
    }
  }
  for (const expectedEnding of episode.endingIds) {
    if (!reachableEndings.has(expectedEnding)) {
      errors.push(`Ending ${expectedEnding} is not reachable from ${episode.startNodeId}`);
    }
  }
  return {
    valid: errors.length === 0,
    errors,
    reachableEndings: Array.from(reachableEndings),
  };
}
