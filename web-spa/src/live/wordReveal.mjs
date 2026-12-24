const eastAsian = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u;

export function captionWords(text, language, Segmenter = Intl.Segmenter) {
  const words = [];
  let segmenter;
  for (const match of text.matchAll(/\S+/gu)) {
    const chunk = match[0];
    if (!eastAsian.test(chunk)) {
      words.push({start: match.index, text: chunk});
      continue;
    }
    if (!segmenter && Segmenter) {
      try { segmenter = new Segmenter(language, {granularity: "word"}); }
      catch { segmenter = new Segmenter(undefined, {granularity: "word"}); }
    }
    let offset = match.index;
    let prefix = "";
    for (const part of segmenter ? segmenter.segment(chunk) : chunk) {
      const token = typeof part === "string" ? part : part.segment;
      if (/^\p{P}+$/u.test(token)) {
        if (offset === match.index) prefix += token;
        else words.at(-1).text += token;
      } else {
        words.push({start: offset, text: prefix + token});
        offset += prefix.length;
        prefix = "";
      }
      if (!prefix) offset += token.length;
    }
  }
  return words;
}

// Offsets survive partial words and changes in CJK word boundaries.
// Rewrites and finalized turns immediately expose the entire replacement.
export function revealBatch(words, previous, text, active) {
  if (!active || !text.startsWith(previous)) return [];
  const first = words.findIndex(word => word.start >= previous.length);
  if (first < 0) return [];
  const step = Math.min(24, 340 / Math.max(1, words.length - first - 1));
  return words.slice(first).map((_, index) => ({index: first + index, delay: index * step}));
}
