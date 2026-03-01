const FINNHUB_BASE = "https://finnhub.io/api/v1";

async function getFinnhubPrice(symbol: string): Promise<number | null> {
  const apiKey = process.env.FINNHUB_API_KEY;
  if (!apiKey) {
    console.error("[stockPrice] FINNHUB_API_KEY not set");
    return null;
  }

  try {
    const res = await fetch(
      `${FINNHUB_BASE}/quote?symbol=${encodeURIComponent(symbol.toUpperCase())}&token=${apiKey}`
    );
    if (!res.ok) {
      return null;
    }
    const data = await res.json();
    if (data.c && data.c > 0) {
      return data.c;
    }
    return null;
  } catch {
    return null;
  }
}

async function getYahooPrice(symbol: string): Promise<number | null> {
  try {
    const res = await fetch(
      `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol.toUpperCase())}?interval=1d&range=1d`,
      {
        headers: {
          "User-Agent": "Mozilla/5.0 (compatible; GlidePathway/1.0)",
        },
      }
    );
    if (!res.ok) return null;
    const data = await res.json();
    const meta = data?.chart?.result?.[0]?.meta;
    const price = meta?.regularMarketPrice;
    if (price && price > 0) {
      return price;
    }
    return null;
  } catch {
    return null;
  }
}

export interface StockQuote {
  symbol: string;
  price: number;
  change: number;
  changePercent: number;
  previousClose: number;
}

async function getFinnhubQuote(symbol: string): Promise<StockQuote | null> {
  const apiKey = process.env.FINNHUB_API_KEY;
  if (!apiKey) return null;
  try {
    const res = await fetch(
      `${FINNHUB_BASE}/quote?symbol=${encodeURIComponent(symbol.toUpperCase())}&token=${apiKey}`
    );
    if (!res.ok) return null;
    const data = await res.json();
    if (data.c && data.c > 0) {
      return {
        symbol: symbol.toUpperCase(),
        price: data.c,
        change: data.d || 0,
        changePercent: data.dp || 0,
        previousClose: data.pc || data.c,
      };
    }
    return null;
  } catch {
    return null;
  }
}

async function getYahooQuote(symbol: string): Promise<StockQuote | null> {
  try {
    const res = await fetch(
      `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol.toUpperCase())}?interval=1d&range=1d`,
      { headers: { "User-Agent": "Mozilla/5.0 (compatible; GlidePathway/1.0)" } }
    );
    if (!res.ok) return null;
    const data = await res.json();
    const meta = data?.chart?.result?.[0]?.meta;
    const price = meta?.regularMarketPrice;
    const prevClose = meta?.previousClose || meta?.chartPreviousClose || price;
    if (price && price > 0) {
      return {
        symbol: symbol.toUpperCase(),
        price,
        change: price - prevClose,
        changePercent: prevClose > 0 ? ((price - prevClose) / prevClose) * 100 : 0,
        previousClose: prevClose,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export async function getStockQuote(symbol: string): Promise<StockQuote | null> {
  const finnhub = await getFinnhubQuote(symbol);
  if (finnhub) return finnhub;
  return getYahooQuote(symbol);
}

export async function getStockPrice(symbol: string): Promise<number | null> {
  const finnhubPrice = await getFinnhubPrice(symbol);
  if (finnhubPrice !== null) {
    return finnhubPrice;
  }

  console.log(`[stockPrice] Finnhub failed for ${symbol}, trying Yahoo Finance fallback`);
  const yahooPrice = await getYahooPrice(symbol);
  if (yahooPrice !== null) {
    return yahooPrice;
  }

  console.error(`[stockPrice] No price available for ${symbol} from any source`);
  return null;
}

export async function getMultipleStockPrices(
  symbols: string[]
): Promise<Map<string, number>> {
  const results = new Map<string, number>();
  for (const symbol of symbols) {
    const price = await getStockPrice(symbol);
    if (price !== null) {
      results.set(symbol.toUpperCase(), price);
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  return results;
}
