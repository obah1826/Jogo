interface CacheEntry<T> {
  data: T;
  expiresAt: number;
}

const memoryCache = new Map<string, CacheEntry<unknown>>();
const CACHE_TTL_MS = 10 * 60 * 1000;

export async function fetchJsonWithCache<T>(
  url: string,
  options: { useProxy?: boolean; timeoutMs?: number } = {}
): Promise<T> {
  const { useProxy = false, timeoutMs = 4000 } = options;
  const cacheKey = `${useProxy ? "proxy:" : "direct:"}${url}`;
  const cached = memoryCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data as T;
  }

  const targetUrl = useProxy
    ? `/api/proxy?url=${encodeURIComponent(url)}`
    : url;

  const response = await fetch(targetUrl, {
    signal: AbortSignal.timeout(timeoutMs),
  });

  if (!response.ok) {
    throw new Error(`HTTP ${response.status} al consultar ${url}`);
  }

  const data = (await response.json()) as T;
  memoryCache.set(cacheKey, {
    data,
    expiresAt: Date.now() + CACHE_TTL_MS,
  });

  return data;
}

export async function fetchResilientJson<T>(
  url: string,
  preferProxy = false,
  timeoutMs = 4000
): Promise<T> {
  if (preferProxy) {
    return fetchJsonWithCache<T>(url, { useProxy: true, timeoutMs });
  }
  try {
    return await fetchJsonWithCache<T>(url, { useProxy: false, timeoutMs });
  } catch (err) {
    // Do not waste another timeout cycle when the upstream itself timed out
    if (
      err instanceof Error &&
      (err.name === "TimeoutError" || err.name === "AbortError")
    ) {
      throw err;
    }
    return await fetchJsonWithCache<T>(url, { useProxy: true, timeoutMs });
  }
}

export function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
