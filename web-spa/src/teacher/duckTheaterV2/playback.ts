// The visual beat is a minimum, not a deadline for speech. Device voice startup
// and stalled playback need separate guards; Piper audio can report progress.
type Playback = (audio?: HTMLAudioElement) => void;
export function startTheaterSpeech(
  text: string,
  speak: (onPlayback: Playback) => Promise<void>,
  stop: () => void,
  onPlayback: () => void = () => {},
) {
  let settled = false;
  let started = false;
  let timer: ReturnType<typeof setTimeout>;
  let resolveDone: () => void;
  const done = new Promise<void>((resolve) => { resolveDone = resolve; });
  const finish = (cancel: boolean) => {
    if (settled) return;
    settled = true;
    clearTimeout(timer);
    if (cancel) stop();
    resolveDone();
  };
  const schedule = (delay: number, next: () => void) => {
    clearTimeout(timer);
    timer = setTimeout(next, delay);
  };
  schedule(12000, () => finish(true));
  try {
    void speak((audio) => {
      if (settled || started) return;
      started = true;
      onPlayback();
      if (audio) {
        let previousTime = audio.currentTime;
        let lastProgress = Date.now();
        const check = () => {
          if (settled) return;
          if (audio.ended) { finish(false); return; }
          if (audio.currentTime > previousTime) {
            previousTime = audio.currentTime;
            lastProgress = Date.now();
          }
          // A playing clip of any length is allowed to complete. Only a
          // stopped buffer/decoder is a failure, not elapsed wall-clock time.
          if (Date.now() - lastProgress >= 8000) { finish(true); return; }
          schedule(1000, check);
        };
        schedule(1000, check);
      } else {
        // SpeechSynthesis doesn't expose media time. Allow ample time for a
        // naturally spoken line, even on a slow voice, then recover if onend
        // is missing. The budget grows with the text, unlike the old 4s cap.
        const words = text.trim().split(/\s+/).length;
        schedule(Math.max(16000, words * 1200 + 8000), () => finish(true));
      }
    }).then(() => finish(false), () => finish(false));
  } catch {
    finish(false);
  }
  return { done, cancel: () => finish(true) };
}
