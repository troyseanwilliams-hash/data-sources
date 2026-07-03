import cron from "node-cron";
import { storage } from "./storage";
import { getStockPrice } from "./services/stockPrice";
import { runSignalMonitorPass } from "./services/signalMonitor";
import { log } from "./index";

let symbolQueue: string[] = [];
let queueIndex = 0;

async function refreshSymbolQueue() {
  const allHoldings = await storage.getAllHoldings();
  const uniqueSymbols = [...new Set(allHoldings.map((h) => h.symbol.toUpperCase()))];
  symbolQueue = uniqueSymbols;
  queueIndex = 0;
  log(`[cron] Refreshed symbol queue: ${uniqueSymbols.length} symbols`, "cron");
}

async function updateNextSymbol() {
  if (symbolQueue.length === 0) {
    await refreshSymbolQueue();
    if (symbolQueue.length === 0) return;
  }

  if (queueIndex >= symbolQueue.length) {
    await refreshSymbolQueue();
    if (symbolQueue.length === 0) return;
  }

  const symbol = symbolQueue[queueIndex];
  queueIndex++;

  try {
    const price = await getStockPrice(symbol);
    if (price !== null) {
      await storage.updateHoldingPriceBySymbol(symbol, price.toFixed(2));
      log(`[cron] Updated ${symbol}: $${price.toFixed(2)}`, "cron");
    } else {
      log(`[cron] No price returned for ${symbol}`, "cron");
    }
  } catch (err) {
    log(`[cron] Error updating ${symbol}: ${err}`, "cron");
  }
}

async function runSignalMonitorTick() {
  try {
    const { symbolsEvaluated, alertsOpened } = await runSignalMonitorPass();
    log(`[cron] Signal monitor pass: ${symbolsEvaluated} symbol(s) evaluated, ${alertsOpened} new alert(s)`, "cron");
  } catch (err) {
    log(`[cron] Signal monitor error: ${err}`, "cron");
  }
}

export function initCronJobs() {
  cron.schedule("* * * * *", async () => {
    try {
      await updateNextSymbol();
    } catch (err) {
      log(`[cron] Tick error: ${err}`, "cron");
    }
  });

  log("[cron] Stock price cron job initialized (every minute)", "cron");

  // Watchlist/Signals monitoring — admin-only feature, so this stays cheap even
  // when nobody has set anything up yet (empty watchlist/portfolios = instant no-op).
  cron.schedule("*/15 * * * *", runSignalMonitorTick);
  log("[cron] Signal monitor cron job initialized (every 15 minutes)", "cron");
}
