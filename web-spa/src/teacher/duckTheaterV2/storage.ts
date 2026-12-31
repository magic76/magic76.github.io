const STORAGE_KEY = "koolo:duck-theater-v2:endings:v1";

type StorageData = Record<string, string[]>;

const memoryFallback: StorageData = {};

function readStorage(storage: Storage | null): StorageData {
  if (!storage) return { ...memoryFallback };
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const clean: StorageData = {};
    for (const [epId, list] of Object.entries(parsed as Record<string, unknown>)) {
      if (Array.isArray(list)) {
        clean[epId] = Array.from(new Set(list.filter((v): v is string => typeof v === "string" && v.length > 0)));
      }
    }
    return clean;
  } catch {
    return { ...memoryFallback };
  }
}

function writeStorage(storage: Storage | null, data: StorageData): void {
  for (const [epId, list] of Object.entries(data)) {
    memoryFallback[epId] = [...list];
  }
  if (!storage) return;
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Gracefully stay in memory fallback if storage is full/blocked
  }
}

function getSafeLocalStorage(): Storage | null {
  try {
    if (typeof window === "undefined" || !window.localStorage) return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

export function loadDiscoveredEndings(
  episodeId: string,
  validEndingIds: readonly string[],
  storage: Storage | null = getSafeLocalStorage(),
): string[] {
  const valid = new Set(validEndingIds);
  const data = readStorage(storage);
  const list = data[episodeId] ?? [];
  return Array.from(new Set(list.filter((id) => valid.has(id))));
}

export function recordDiscoveredEnding(
  episodeId: string,
  endingId: string,
  validEndingIds: readonly string[],
  storage: Storage | null = getSafeLocalStorage(),
): string[] {
  const valid = new Set(validEndingIds);
  if (!valid.has(endingId)) {
    return loadDiscoveredEndings(episodeId, validEndingIds, storage);
  }
  const data = readStorage(storage);
  const existing = new Set((data[episodeId] ?? []).filter((id) => valid.has(id)));
  existing.add(endingId);
  const next = Array.from(existing);
  data[episodeId] = next;
  writeStorage(storage, data);
  return next;
}

export function resetMemoryFallbackForTests(): void {
  for (const key of Object.keys(memoryFallback)) {
    delete memoryFallback[key];
  }
}
