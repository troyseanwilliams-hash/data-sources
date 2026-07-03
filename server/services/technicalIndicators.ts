/**
 * Pure, transparent technical-indicator math — no black-box scoring. Every function
 * here takes plain numeric input and returns a plain numeric (or null when there isn't
 * enough history to compute it), so results can be shown to the user alongside the
 * exact formula that produced them.
 */

/** Simple moving average of the last `period` closes. Null if not enough data. */
export function sma(closes: number[], period: number): number | null {
  if (closes.length < period) return null;
  const slice = closes.slice(closes.length - period);
  return slice.reduce((sum, c) => sum + c, 0) / period;
}

/** Full SMA series (same length as `closes`, with nulls for the warm-up period). */
export function smaSeries(closes: number[], period: number): (number | null)[] {
  const out: (number | null)[] = [];
  for (let i = 0; i < closes.length; i++) {
    out.push(sma(closes.slice(0, i + 1), period));
  }
  return out;
}

/**
 * Wilder's RSI (Relative Strength Index) over `period` days (default 14).
 * Returns null if not enough data. 0-100 scale; conventionally >70 = overbought,
 * <30 = oversold.
 */
export function rsi(closes: number[], period: number = 14): number | null {
  if (closes.length < period + 1) return null;

  let gains = 0;
  let losses = 0;
  for (let i = closes.length - period; i < closes.length; i++) {
    const change = closes[i] - closes[i - 1];
    if (change > 0) gains += change;
    else losses -= change;
  }
  const avgGain = gains / period;
  const avgLoss = losses / period;

  if (avgLoss === 0) return 100;
  const rs = avgGain / avgLoss;
  return 100 - 100 / (1 + rs);
}

/** True if the short SMA crossed from below to above the long SMA on the most recent day. */
export function goldenCross(closes: number[], shortPeriod: number, longPeriod: number): boolean {
  if (closes.length < longPeriod + 1) return false;
  const shortNow = sma(closes, shortPeriod);
  const longNow = sma(closes, longPeriod);
  const shortPrev = sma(closes.slice(0, -1), shortPeriod);
  const longPrev = sma(closes.slice(0, -1), longPeriod);
  if (shortNow === null || longNow === null || shortPrev === null || longPrev === null) return false;
  return shortPrev <= longPrev && shortNow > longNow;
}

/** True if the short SMA crossed from above to below the long SMA on the most recent day. */
export function deathCross(closes: number[], shortPeriod: number, longPeriod: number): boolean {
  if (closes.length < longPeriod + 1) return false;
  const shortNow = sma(closes, shortPeriod);
  const longNow = sma(closes, longPeriod);
  const shortPrev = sma(closes.slice(0, -1), shortPeriod);
  const longPrev = sma(closes.slice(0, -1), longPeriod);
  if (shortNow === null || longNow === null || shortPrev === null || longPrev === null) return false;
  return shortPrev >= longPrev && shortNow < longNow;
}

/** Percent change from `basis` (e.g. cost basis or a target price) to `current`. */
export function pctChange(current: number, basis: number): number {
  if (basis <= 0) return 0;
  return ((current - basis) / basis) * 100;
}
