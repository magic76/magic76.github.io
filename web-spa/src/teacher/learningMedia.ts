// Android WebView and some mobile browsers grant audible media playback to
// an individual element during the user's gesture, not to future Audio
// objects created after asynchronous speech synthesis. Reuse that element.
let player: HTMLAudioElement | null = null;
let priming: Promise<void> | null = null;
let unlocked = false;

function mediaElement() {
  return player ??= new Audio();
}

// 20 ms of 8-bit PCM silence. No download, sound, or model work on entry.
const SILENCE = "data:audio/wav;base64,UklGRsQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YaAAAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICA";

// Call synchronously in a deliberate Play / lesson-entry click, before
// navigation or an await. Never prime on mount or claim autoplay succeeded
// merely because navigator.userActivation reports a previous interaction.
export function primeLearningMedia() {
  if (unlocked || priming || typeof Audio === "undefined") return;
  const audio = mediaElement();
  if (!audio.paused) return;
  audio.src = SILENCE;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const playing = audio.play();
    priming = Promise.race([
      playing.then(() => true),
      new Promise<boolean>(resolve => { timer = setTimeout(() => resolve(false), 1000); }),
    ]).then(started => { unlocked = started; }, () => {}).finally(() => {
      clearTimeout(timer);
      audio.pause();
      priming = null;
    });
  } catch {
    audio.pause();
  }
}

export async function learningPlaybackElement() {
  if (priming) await priming;
  return mediaElement();
}

export function markLearningMediaStarted() { unlocked = true; }
export function markLearningMediaDenied() { unlocked = false; }
export function hasUnlockedLearningMedia() { return unlocked; }
