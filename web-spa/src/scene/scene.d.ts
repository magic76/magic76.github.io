import type { Place } from "./locations";
export type Card = { name: string; description: string; href?: string };
export type Status = "loading" | "ready" | "failed";
export function mountScene(
  host: HTMLElement,
  place: Place | undefined,
  select: (card: Card | null) => void,
  status: (value: Status) => void,
): { dispose: () => void; reset: () => void };
