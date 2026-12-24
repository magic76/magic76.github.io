type Word = {start: number; text: string};
export function captionWords(text: string, language: string): Word[];
export function revealBatch(words: Word[], previous: string, text: string, active: boolean): {index: number; delay: number}[];
