/**
 * Scope-isolated, date-range-aware in-memory cache for Analytics & Sales Analytics.
 * - staleTime: 5 minutes (fresh window)
 * - gcTime: 30 minutes (stale-while-revalidate & eviction window)
 * - Deduplicates concurrent in-flight and background refresh requests.
 */

export const STALE_TIME_MS = 5 * 60 * 1000;
export const GC_TIME_MS = 30 * 60 * 1000;

interface CacheEntry<T> {
  value: T;
  createdAt: number;
  expiresAt: number;
}

const globalForCache = globalThis as unknown as {
  __analyticsCache?: Map<string, CacheEntry<unknown>>;
  __analyticsInFlight?: Map<string, Promise<unknown>>;
};

const cacheStore = (globalForCache.__analyticsCache ??= new Map<string, CacheEntry<unknown>>());
const inFlightStore = (globalForCache.__analyticsInFlight ??= new Map<string, Promise<unknown>>());

function pruneExpiredEntries(now: number): void {
  for (const [key, entry] of cacheStore.entries()) {
    if (now >= entry.expiresAt) {
      cacheStore.delete(key);
    }
  }
}

export function buildAnalyticsCacheKey(params: {
  domain: "analytics" | "sales";
  organizationId: string;
  outletId?: string | null;
  from: string;
  to: string;
  extra?: string;
}): string {
  return [
    params.domain,
    params.organizationId,
    params.outletId ?? "all",
    params.from,
    params.to,
    params.extra ?? "",
  ].join(":");
}

function startRefresh<T>(key: string, fetcher: () => Promise<T>): Promise<T> {
  const existingInFlight = inFlightStore.get(key) as Promise<T> | undefined;
  if (existingInFlight) {
    return existingInFlight;
  }

  const promise = fetcher()
    .then((value) => {
      const ts = Date.now();
      pruneExpiredEntries(ts);
      cacheStore.set(key, {
        value,
        createdAt: ts,
        expiresAt: ts + GC_TIME_MS,
      });
      return value;
    })
    .finally(() => {
      inFlightStore.delete(key);
    });

  inFlightStore.set(key, promise);
  return promise;
}

export async function getOrSetAnalyticsCache<T>(
  key: string,
  fetcher: () => Promise<T>,
  options?: { now?: number }
): Promise<T> {
  const now = options?.now ?? Date.now();
  const existing = cacheStore.get(key) as CacheEntry<T> | undefined;

  if (existing) {
    if (now >= existing.expiresAt) {
      cacheStore.delete(key);
    } else if (now < existing.createdAt + STALE_TIME_MS) {
      return existing.value;
    } else {
      // Stale-while-revalidate: return stale value immediately, refresh in background
      void startRefresh(key, fetcher).catch((err) => {
        console.error("Background analytics cache refresh failed:", err instanceof Error ? err.message : "unknown");
      });
      return existing.value;
    }
  }

  return startRefresh(key, fetcher);
}

export function invalidateAnalyticsCache(organizationId?: string, domain?: "analytics" | "sales"): void {
  for (const key of cacheStore.keys()) {
    const [kDomain, kOrg] = key.split(":");
    if (domain && kDomain !== domain) continue;
    if (organizationId && kOrg !== organizationId) continue;
    cacheStore.delete(key);
  }
}

export function clearAnalyticsCacheForTests(): void {
  cacheStore.clear();
  inFlightStore.clear();
}
