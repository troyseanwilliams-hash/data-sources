import OpenAI from "openai";

const openai = new OpenAI({
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
});

interface SectorWeight {
  sector: string;
  weight: number;
}

interface SectorWithHoldings {
  sector: string;
  weight: number;
  topHoldings: Array<{ name: string; ticker: string; weight: number }>;
}

const compositionCache = new Map<string, { data: SectorWeight[]; timestamp: number }>();
const holdingsCache = new Map<string, { data: SectorWithHoldings[]; timestamp: number }>();
const CACHE_TTL = 24 * 60 * 60 * 1000;

export async function getTickerComposition(symbol: string): Promise<SectorWeight[]> {
  const cached = compositionCache.get(symbol);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
    return cached.data;
  }

  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "system",
          content: `You are a financial data assistant. Given a stock ticker or ETF/index fund symbol, return its sector composition as a JSON array. For individual stocks, return the single sector they belong to with weight 1.0. For index funds and ETFs, return the approximate sector breakdown with weights that sum to 1.0. Use these standard sector names: Technology, Healthcare, Financials, Consumer Discretionary, Communication Services, Industrials, Consumer Staples, Energy, Utilities, Real Estate, Materials, Other. Respond ONLY with a valid JSON array, no markdown, no explanation.`
        },
        {
          role: "user",
          content: `What is the sector composition for ticker "${symbol}"? Return JSON array like [{"sector":"Technology","weight":0.30},{"sector":"Healthcare","weight":0.13}]`
        }
      ],
      max_completion_tokens: 500,
      temperature: 0,
    });

    const content = response.choices[0]?.message?.content?.trim() || "[]";
    const cleaned = content.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
    const parsed: SectorWeight[] = JSON.parse(cleaned);

    const valid = parsed.filter(
      (s) => typeof s.sector === "string" && typeof s.weight === "number" && s.weight > 0
    );

    if (valid.length === 0) {
      const fallback = [{ sector: "Other", weight: 1.0 }];
      compositionCache.set(symbol, { data: fallback, timestamp: Date.now() });
      return fallback;
    }

    compositionCache.set(symbol, { data: valid, timestamp: Date.now() });
    return valid;
  } catch (error) {
    console.error(`[composition] Failed to get composition for ${symbol}:`, error);
    const fallback = [{ sector: "Other", weight: 1.0 }];
    compositionCache.set(symbol, { data: fallback, timestamp: Date.now() });
    return fallback;
  }
}

async function getTickerTopHoldings(symbol: string): Promise<SectorWithHoldings[]> {
  const cached = holdingsCache.get(symbol);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
    return cached.data;
  }

  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "system",
          content: `You are a financial data assistant. Given a stock ticker, ETF, or index fund symbol, return its sector composition WITH the top individual stock holdings in each sector.

For INDIVIDUAL STOCKS (e.g. AAPL, MSFT, ASML): return one sector entry with the stock itself as the only holding with weight 1.0.

For ETFs and INDEX FUNDS (e.g. SPY, FTIHX, VTI, FIPDX): return each sector with its weight AND the top 3 individual stock holdings in that sector by portfolio weight. The topHoldings weights should represent each stock's approximate share of the TOTAL fund (not just the sector).

Use these standard sector names: Technology, Healthcare, Financials, Consumer Discretionary, Communication Services, Industrials, Consumer Staples, Energy, Utilities, Real Estate, Materials, Other.

Respond ONLY with a valid JSON array, no markdown, no explanation.`
        },
        {
          role: "user",
          content: `Return sector composition with top holdings for "${symbol}". Format: [{"sector":"Technology","weight":0.30,"topHoldings":[{"name":"Apple Inc","ticker":"AAPL","weight":0.07},{"name":"Microsoft","ticker":"MSFT","weight":0.06}]},{"sector":"Healthcare","weight":0.13,"topHoldings":[{"name":"UnitedHealth","ticker":"UNH","weight":0.02}]}]`
        }
      ],
      max_completion_tokens: 1500,
      temperature: 0,
    });

    const content = response.choices[0]?.message?.content?.trim() || "[]";
    const cleaned = content.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
    const parsed: SectorWithHoldings[] = JSON.parse(cleaned);

    const valid = parsed.filter(
      (s) => typeof s.sector === "string" && typeof s.weight === "number" && s.weight > 0
    ).map(s => ({
      ...s,
      topHoldings: (s.topHoldings || []).filter(
        h => typeof h.name === "string" && typeof h.ticker === "string" && typeof h.weight === "number"
      )
    }));

    if (valid.length === 0) {
      const fallback: SectorWithHoldings[] = [{ sector: "Other", weight: 1.0, topHoldings: [{ name: symbol, ticker: symbol, weight: 1.0 }] }];
      holdingsCache.set(symbol, { data: fallback, timestamp: Date.now() });
      return fallback;
    }

    holdingsCache.set(symbol, { data: valid, timestamp: Date.now() });
    return valid;
  } catch (error) {
    console.error(`[holdings] Failed to get top holdings for ${symbol}:`, error);
    const fallback: SectorWithHoldings[] = [{ sector: "Other", weight: 1.0, topHoldings: [{ name: symbol, ticker: symbol, weight: 1.0 }] }];
    holdingsCache.set(symbol, { data: fallback, timestamp: Date.now() });
    return fallback;
  }
}

interface StockContribution {
  name: string;
  ticker: string;
  value: number;
}

export async function computeAssetAllocation(
  holdings: Array<{ symbol: string; shares: string | number; currentPrice: string | number }>
): Promise<Array<{ name: string; value: number; stocks: StockContribution[] }>> {
  const sectorTotals = new Map<string, number>();
  const sectorStocks = new Map<string, Map<string, { name: string; value: number }>>();

  const compositionPromises = holdings.map(async (h) => {
    const holdingValue = Number(h.shares) * Number(h.currentPrice);
    if (holdingValue <= 0) return;

    const sectorData = await getTickerTopHoldings(h.symbol);
    for (const { sector, weight, topHoldings } of sectorData) {
      const sectorContribution = holdingValue * weight;
      sectorTotals.set(sector, (sectorTotals.get(sector) || 0) + sectorContribution);

      if (!sectorStocks.has(sector)) sectorStocks.set(sector, new Map());
      const stockMap = sectorStocks.get(sector)!;

      for (const stock of topHoldings) {
        const stockValue = holdingValue * stock.weight;
        const existing = stockMap.get(stock.ticker);
        if (existing) {
          existing.value += stockValue;
        } else {
          stockMap.set(stock.ticker, { name: stock.name, value: stockValue });
        }
      }
    }
  });

  await Promise.all(compositionPromises);

  return Array.from(sectorTotals.entries())
    .map(([name, value]) => ({
      name,
      value: Math.round(value),
      stocks: Array.from(sectorStocks.get(name)?.values() || [])
        .map(s => ({ name: s.name, ticker: s.ticker, value: Math.round(s.value) }))
        .sort((a, b) => b.value - a.value)
        .slice(0, 5),
    }))
    .filter((d) => d.value > 0)
    .sort((a, b) => b.value - a.value);
}
