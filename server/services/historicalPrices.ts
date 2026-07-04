/**
 * Historical daily OHLCV bars, used to compute technical indicators (SMA/RSI/MACD/
 * Bollinger Bands/Volume/ATR/ADX). Sourced from Yahoo Finance's public chart endpoint
 * (same fallback source already used by stockPrice.ts) — no API key required, but
 * rate-limit-sensitive, so callers should be conservative about how often they refetch
 * per symbol (the signal cron job and request-scoped routes rely on the 15-minute
 * in-memory cache below rather than refetching per call).
 */

export interface DailyClose {
  date: string; // YYYY-MM-DD
  close: number;
}

export interface DailyBar {
  date: string; // YYYY-MM-DD
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

const CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutes — indicators don't need to be fresher than this
const cache = new Map<string, { data: DailyBar[]; fetchedAt: number }>();

/**
 * Fetches ~1 year of daily OHLCV bars for `symbol`. Returns null on any failure
 * (network error, bad symbol, rate limit) so callers can skip gracefully. Bars with
 * a missing close are dropped; a bar with a missing high/low/volume is kept (close
 * still valid for SMA/RSI/MACD/Bollinger) but callers relying on volume/high/low
 * (OBV, volume spike, ATR, ADX) should tolerate NaN-free but occasionally sparse data.
 */
export async function getHistoricalBars(symbol: string, range: string = "1y"): Promise<DailyBar[] | null> {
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
    const quote = result?.indicators?.quote?.[0];
    const closes: (number | null)[] | undefined = quote?.close;
    const opens: (number | null)[] | undefined = quote?.open;
    const highs: (number | null)[] | undefined = quote?.high;
    const lows: (number | null)[] | undefined = quote?.low;
    const volumes: (number | null)[] | undefined = quote?.volume;
    if (!timestamps || !closes || timestamps.length === 0) return null;

    const series: DailyBar[] = [];
    for (let i = 0; i < timestamps.length; i++) {
      const c = closes[i];
      if (c === null || c === undefined) continue;
      const h = highs?.[i];
      const l = lows?.[i];
      const o = opens?.[i];
      const v = volumes?.[i];
      series.push({
        date: new Date(timestamps[i] * 1000).toISOString().slice(0, 10),
        open: o ?? c,
        high: h ?? c,
        low: l ?? c,
        close: c,
        volume: v ?? 0,
      });
    }
    if (series.length === 0) return null;

    cache.set(key, { data: series, fetchedAt: Date.now() });
    return series;
  } catch {
    return null;
  }
}

/**
 * Backward-compatible close-only view, derived from getHistoricalBars(). Kept for
 * any callers that only need SMA/RSI-style close-price math.
 */
export async function getHistoricalCloses(symbol: string, range: string = "1y"): Promise<DailyClose[] | null> {
  const bars = await getHistoricalBars(symbol, range);
  if (!bars) return null;
  return bars.map((b) => ({ date: b.date, close: b.close }));
}
