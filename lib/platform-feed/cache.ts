import "server-only";

export const PLAN_FEED_CACHE_TTL_MS = 60_000;
const MAX_CACHE_ENTRIES = 200;

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const store = new Map<string, CacheEntry<unknown>>();

export function buildPlanFeedCacheKey(
  workspaceId: string,
  startUtcIso: string,
  endUtcIso: string,
): string {
  return `${workspaceId}:${startUtcIso}:${endUtcIso}`;
}

export function getCachedPlanFeed<T>(key: string, nowMs: number = Date.now()): T | null {
  const entry = store.get(key);
  if (!entry) return null;
  if (entry.expiresAt <= nowMs) {
    store.delete(key);
    return null;
  }
  return entry.value as T;
}

export function setCachedPlanFeed<T>(
  key: string,
  value: T,
  ttlMs: number = PLAN_FEED_CACHE_TTL_MS,
  nowMs: number = Date.now(),
): void {
  if (store.size >= MAX_CACHE_ENTRIES && !store.has(key)) {
    const oldestKey = store.keys().next().value;
    if (oldestKey) store.delete(oldestKey);
  }
  store.set(key, {
    value,
    expiresAt: nowMs + ttlMs,
  });
}

export function invalidateWorkspacePlanFeedCache(workspaceId: string): void {
  const prefix = `${workspaceId}:`;
  for (const key of store.keys()) {
    if (key.startsWith(prefix)) {
      store.delete(key);
    }
  }
}

export function clearPlanFeedCache(): void {
  store.clear();
}
