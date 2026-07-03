/**
 * Historical daily close prices, used to compute technical indicators (SMA/RSI).
 * Sourced from Yahoo Finance's public chart endpoint (same fallback source already
 * used by stockPrice.ts) — no API key required, but rate-limit-sensitive, so callers
 * should be conservative about how often they refetch per symbol (the signal cron job
 * caches results in-memory for the lifetime of a single evaluation pass).
 */

export interface DailyClose {
  date: string; // YYYY-MM-DD
  close: number;
}

const CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutes — indicators don't need to be fresher than this
const cache = new Map<string, { data: DailyClose[]; fetchedAt: number }>();

/**
 * Fetches ~1 year of daily closes for `symbol`. Returns null on any failure
 * (network error, bad symbol, rate limit) so callers can skip gracefully.
 */
export async function getHistoricalCloses(symbol: string, range: string = "1y"): Promise<DailyClose[] | null> {
  const key = `${symbol.toUpperCase()}:${range}`;
  const cached = cache.get(key);
  if (cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) {
    return cached.data;
  }

  try {
    const res = await fetch(
      `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol.toUpperCase())}?interval=1d&range=${range}`,
      { headers: { "User-Agent": "Mozilla/5.0 (compatible; GlidePathway/1.0)" } }
    );
    if (!res.ok) return null;
    const data = await res.json();
    const result = data?.chart?.result?.[0];
    const timestamps: number[] | undefined = result?.timestamp;
    const closes: (number | null)[] | undefined = result?.indicators?.quote?.[0]?.close;
    if (!timestamps || !closes || timestamps.length === 0) return null;

    const series: DailyClose[] = [];
    for (let i = 0; i < timestamps.length; i++) {
      const c = closes[i];
      if (c === null || c === undefined) continue;
      series.push({
        date: new Date(timestamps[i] * 1000).toISOString().slice(0, 10),
        close: c,
      });
    }
    if (series.length === 0) return null;

    cache.set(key, { data: series, fetchedAt: Date.now() });
    return series;
  } catch {
    return null;
  }
}
