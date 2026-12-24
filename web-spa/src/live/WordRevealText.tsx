import {createContext, useContext, useLayoutEffect, useMemo, useRef} from "react";
import {captionWords, revealBatch} from "./wordReveal.mjs";

// The teacher board supplies its own caption renderer inside the stream slot.
export const CaptionSpeaking = createContext(false);

export function WordRevealText({text, language}: {text: string; language: string}) {
  const speaking = useContext(CaptionSpeaking);
  const root = useRef<HTMLSpanElement>(null);
  const previous = useRef("");
  const words = useMemo(() => speaking ? captionWords(text, language) : [], [speaking, text, language]);

  useLayoutEffect(() => {
    const before = previous.current;
    previous.current = text;
    const node = root.current;
    if (!node || !node.animate) return;
    if (!text.startsWith(before) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      node.getAnimations({subtree: true}).forEach(animation => animation.cancel());
      return;
    }
    for (const {index, delay} of revealBatch(words, before, text, speaking)) {
      node.children[index].animate([
        {opacity: 0, transform: "translateY(6px)", filter: "blur(2px)"},
        {opacity: 1, transform: "translateY(0)", filter: "blur(0)"}
      ], {duration: 260, delay, easing: "cubic-bezier(.3,1.2,.45,1)", fill: "backwards"});
    }
  }, [text, words, speaking]);

  if (!speaking || !words.length) return text;
  return <span role="group" aria-label={text}>
    <span ref={root} aria-hidden="true">{text.slice(0, words[0].start)}{words.map(({start, text: word}, index) => [
      <span key={start} style={{display: "inline-block", maxWidth: "100%"}}>{word}</span>,
      text.slice(start + word.length, words[index + 1]?.start)
    ])}</span>
  </span>;
}
