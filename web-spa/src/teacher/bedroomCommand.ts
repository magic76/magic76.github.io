export function bedroomCommand(input = "") {
  const words = input.toLowerCase().replace(/[.,!?。！？]/g, " ").trim()
    .replace(/\s+/g, " ").replace(/^(?:(?:can|could|would) you )?(?:please )?/, "").replace(/ please$/, "");
  if (/^(open|close|shut) (?:the )?window$/.test(words)) return {open: words.startsWith("open")};
  if (/^(turn|switch) (?:(?:on|off) (?:the )?(lamp|light)|(?:the )?(lamp|light) (?:on|off))$/.test(words))
    return {light: words.includes(" on")};
  if (/^(?:(?:it['’]s|it is|i see) )?(?:a |the )?(book|pillow)$/.test(words))
    return {noun: words.endsWith("book") ? "book" : "pillow"};
  return null;
}
