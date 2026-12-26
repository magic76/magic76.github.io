import type { Place } from "./locations";
export type Card = { name: string; description: string; href?: string };
export type Status = "loading" | "ready" | "failed";
export function mountScene(
  host: HTMLElement,
  place: Place | undefined,
  select: (card: Card | null) => void,
  status: (value: Status) => void,
  onPick?: (entry: string) => void,
): { dispose: () => void; reset: () => void; setMarks: (checked: string[], glow: string | null) => void; setCallFraming: (on: boolean) => void };
