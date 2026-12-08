import { db } from "./db";
import { assets, debts, subscriptions, intakeForms, portfolios, portfolioHoldings, watchlistItems, signalSettings, signalAlerts, type InsertAsset, type Asset, type InsertDebt, type Debt, type InsertSubscription, type Subscription, type InsertIntakeForm, type IntakeForm, type Portfolio, type InsertPortfolio, type PortfolioHolding, type InsertHolding, type WatchlistItem, type InsertWatchlistItem, type SignalSettings, type UpdateSignalSettings, type SignalAlert } from "@shared/schema";
import { eq, inArray, and } from "drizzle-orm";

export interface IStorage {
  getAssets(userId: string): Promise<Asset[]>;
  createAsset(userId: string, asset: InsertAsset): Promise<Asset>;
  updateAsset(userId: string, id: number, data: Partial<InsertAsset>): Promise<Asset | undefined>;
  getAssetById(id: number): Promise<Asset | undefined>;
  deleteAsset(id: number): Promise<void>;

  getDebts(userId: string): Promise<Debt[]>;
  createDebt(userId: string, debt: InsertDebt): Promise<Debt>;
  updateDebt(userId: string, id: number, data: Partial<InsertDebt>): Promise<Debt | undefined>;
  getDebtById(id: number): Promise<Debt | undefined>;
  deleteDebt(id: number): Promise<void>;

  getSubscriptions(userId: string): Promise<Subscription[]>;
  createSubscription(userId: string, sub: InsertSubscription): Promise<Subscription>;
  getSubscriptionById(id: number): Promise<Subscription | undefined>;
  deleteSubscription(id: number): Promise<void>;

  getIntakeForm(userId: string): Promise<IntakeForm | undefined>;
  upsertIntakeForm(userId: string, form: InsertIntakeForm): Promise<IntakeForm>;

  getPortfolios(userId: string): Promise<Portfolio[]>;
  getAllPortfolios(): Promise<Portfolio[]>;
  createPortfolio(userId: string, portfolio: InsertPortfolio): Promise<Portfolio>;
  updatePortfolio(id: number, data: Partial<InsertPortfolio>): Promise<Portfolio>;
  deletePortfolio(id: number): Promise<void>;

  getPortfolioById(id: number): Promise<Portfolio | undefined>;
  getHoldings(portfolioId: number): Promise<PortfolioHolding[]>;
  getAllUserHoldings(userId: string): Promise<PortfolioHolding[]>;
  getAllHoldings(): Promise<PortfolioHolding[]>;
  addHolding(holding: InsertHolding & { currentPrice?: string }): Promise<PortfolioHolding>;
  getHoldingById(id: number): Promise<PortfolioHolding | undefined>;
  deleteHolding(id: number): Promise<void>;
  updateHolding(id: number, data: { shares?: string; costBasis?: string; symbol?: string }): Promise<PortfolioHolding>;
  updateHoldingPrice(id: number, price: string): Promise<void>;
  updateHoldingPriceBySymbol(symbol: string, price: string): Promise<void>;

  updatePortfolioCash(id: number, availableCash: string): Promise<Portfolio>;
  updatePortfolioMonitoring(id: number, monitorSignals: boolean): Promise<Portfolio>;
  getMonitoredPortfolios(userId: string): Promise<Portfolio[]>;

  // Watchlist & Signals
  getWatchlist(userId: string): Promise<WatchlistItem[]>;
  addWatchlistItem(userId: string, item: InsertWatchlistItem): Promise<WatchlistItem>;
  getWatchlistItemById(id: number): Promise<WatchlistItem | undefined>;
  updateWatchlistItem(id: number, data: Partial<InsertWatchlistItem>): Promise<WatchlistItem>;
  deleteWatchlistItem(id: number): Promise<void>;
  getAllWatchlistItems(): Promise<WatchlistItem[]>;

  getSignalSettings(userId: string): Promise<SignalSettings | undefined>;
  upsertSignalSettings(userId: string, data: UpdateSignalSettings): Promise<SignalSettings>;

  getSignalAlerts(userId: string, opts?: { activeOnly?: boolean }): Promise<SignalAlert[]>;
  getActiveSignalAlert(userId: string, symbol: string, signalType: string): Promise<SignalAlert | undefined>;
  createSignalAlert(data: { userId: string; symbol: string; signalType: string; reason: string; priceAtTrigger: string }): Promise<SignalAlert>;
  markSignalAlertCleared(id: number): Promise<void>;
  markSignalAlertRead(id: number): Promise<void>;
  markSignalAlertEmailed(id: number): Promise<void>;
  markAllSignalAlertsRead(userId: string): Promise<void>;
}

export class DatabaseStorage implements IStorage {
  async getAssets(userId: string) {
    return await db.select().from(assets).where(eq(assets.userId, userId));
  }
  async createAsset(userId: string, asset: InsertAsset) {
    const [result] = await db.insert(assets).values({ ...asset, userId }).returning();
    return result;
  }
  async updateAsset(userId: string, id: number, data: Partial<InsertAsset>) {
    const [result] = await db
      .update(assets)
      .set(data)
      .where(and(eq(assets.id, id), eq(assets.userId, userId)))
      .returning();
    return result;
  }
  async getAssetById(id: number) {
    const [result] = await db.select().from(assets).where(eq(assets.id, id));
    return result;
  }
  async deleteAsset(id: number) {
    await db.delete(assets).where(eq(assets.id, id));
  }

  async getDebts(userId: string) {
    return await db.select().from(debts).where(eq(debts.userId, userId));
  }
  async createDebt(userId: string, debt: InsertDebt) {
    const [result] = await db.insert(debts).values({ ...debt, userId }).returning();
    return result;
  }
  async updateDebt(userId: string, id: number, data: Partial<InsertDebt>) {
    const [result] = await db
      .update(debts)
      .set(data)
      .where(and(eq(debts.id, id), eq(debts.userId, userId)))
      .returning();
    return result;
  }
  async getDebtById(id: number) {
    const [result] = await db.select().from(debts).where(eq(debts.id, id));
    return result;
  }
  async deleteDebt(id: number) {
    await db.delete(debts).where(eq(debts.id, id));
  }

  async getSubscriptions(userId: string) {
    return await db.select().from(subscriptions).where(eq(subscriptions.userId, userId));
  }
  async createSubscription(userId: string, sub: InsertSubscription) {
    const [result] = await db.insert(subscriptions).values({ ...sub, userId }).returning();
    return result;
  }
  async getSubscriptionById(id: number) {
    const [result] = await db.select().from(subscriptions).where(eq(subscriptions.id, id));
    return result;
  }
  async deleteSubscription(id: number) {
    await db.delete(subscriptions).where(eq(subscriptions.id, id));
  }

  async getIntakeForm(userId: string) {
    const [result] = await db.select().from(intakeForms).where(eq(intakeForms.userId, userId));
    return result;
  }
  async upsertIntakeForm(userId: string, form: any) {
    const [result] = await db.insert(intakeForms).values({ ...form, userId })
      .onConflictDoUpdate({ target: intakeForms.userId, set: form })
      .returning();
    return result;
  }

  async getPortfolios(userId: string) {
    return await db.select().from(portfolios).where(eq(portfolios.userId, userId));
  }
  async getAllPortfolios() {
    return await db.select().from(portfolios);
  }
  async createPortfolio(userId: string, portfolio: InsertPortfolio) {
    const [result] = await db.insert(portfolios).values({ ...portfolio, userId }).returning();
    return result;
  }
  async updatePortfolio(id: number, data: Partial<InsertPortfolio>) {
    const [result] = await db.update(portfolios).set(data).where(eq(portfolios.id, id)).returning();
    return result;
  }
  async deletePortfolio(id: number) {
    await db.delete(portfolioHoldings).where(eq(portfolioHoldings.portfolioId, id));
    await db.delete(portfolios).where(eq(portfolios.id, id));
  }

  async getPortfolioById(id: number) {
    const [result] = await db.select().from(portfolios).where(eq(portfolios.id, id));
    return result;
  }
  async getHoldings(portfolioId: number) {
    return await db.select().from(portfolioHoldings).where(eq(portfolioHoldings.portfolioId, portfolioId));
  }
  async getAllUserHoldings(userId: string) {
    const userPortfolios = await this.getPortfolios(userId);
    const portfolioIds = userPortfolios.map(p => p.id);
    if (portfolioIds.length === 0) return [];
    return await db.select().from(portfolioHoldings).where(inArray(portfolioHoldings.portfolioId, portfolioIds));
  }
  async getAllHoldings() {
    return await db.select().from(portfolioHoldings);
  }
  async addHolding(holding: InsertHolding & { currentPrice?: string }) {
    const [result] = await db.insert(portfolioHoldings).values({
      ...holding,
      currentPrice: holding.currentPrice || "0",
      lastUpdated: new Date(),
    }).returning();
    return result;
  }
  async getHoldingById(id: number) {
    const [result] = await db.select().from(portfolioHoldings).where(eq(portfolioHoldings.id, id));
    return result;
  }
  async updateHolding(id: number, data: { shares?: string; costBasis?: string; symbol?: string }) {
    const updateSet: Record<string, any> = {};
    if (data.shares !== undefined) updateSet.shares = data.shares;
    if (data.costBasis !== undefined) updateSet.costBasis = data.costBasis;
    if (data.symbol !== undefined) updateSet.symbol = data.symbol.toUpperCase();
    const [result] = await db.update(portfolioHoldings).set(updateSet).where(eq(portfolioHoldings.id, id)).returning();
    return result;
  }
  async deleteHolding(id: number) {
    await db.delete(portfolioHoldings).where(eq(portfolioHoldings.id, id));
  }
  async updateHoldingPrice(id: number, price: string) {
    await db.update(portfolioHoldings).set({ currentPrice: price, lastUpdated: new Date() }).where(eq(portfolioHoldings.id, id));
  }
  async updateHoldingPriceBySymbol(symbol: string, price: string) {
    await db.update(portfolioHoldings).set({ currentPrice: price, lastUpdated: new Date() }).where(eq(portfolioHoldings.symbol, symbol));
  }

  async updatePortfolioCash(id: number, availableCash: string) {
    const [result] = await db.update(portfolios).set({ availableCash }).where(eq(portfolios.id, id)).returning();
    return result;
  }
  async updatePortfolioMonitoring(id: number, monitorSignals: boolean) {
    const [result] = await db.update(portfolios).set({ monitorSignals }).where(eq(portfolios.id, id)).returning();
    return result;
  }
  async getMonitoredPortfolios(userId: string) {
    return await db.select().from(portfolios).where(and(eq(portfolios.userId, userId), eq(portfolios.monitorSignals, true)));
  }

  // ── Watchlist & Signals ─────────────────────────────────────────────────
  async getWatchlist(userId: string) {
    return await db.select().from(watchlistItems).where(eq(watchlistItems.userId, userId));
  }
  async addWatchlistItem(userId: string, item: InsertWatchlistItem) {
    const [result] = await db.insert(watchlistItems).values({ ...item, userId }).returning();
    return result;
  }
  async getWatchlistItemById(id: number) {
    const [result] = await db.select().from(watchlistItems).where(eq(watchlistItems.id, id));
    return result;
  }
  async updateWatchlistItem(id: number, data: Partial<InsertWatchlistItem>) {
    const [result] = await db.update(watchlistItems).set(data).where(eq(watchlistItems.id, id)).returning();
    return result;
  }
  async deleteWatchlistItem(id: number) {
    await db.delete(watchlistItems).where(eq(watchlistItems.id, id));
  }
  async getAllWatchlistItems() {
    return await db.select().from(watchlistItems).where(eq(watchlistItems.active, true));
  }

  async getSignalSettings(userId: string) {
    const [result] = await db.select().from(signalSettings).where(eq(signalSettings.userId, userId));
    return result;
  }
  async upsertSignalSettings(userId: string, data: UpdateSignalSettings) {
    const [result] = await db
      .insert(signalSettings)
      .values({ ...data, userId, updatedAt: new Date() })
      .onConflictDoUpdate({ target: signalSettings.userId, set: { ...data, updatedAt: new Date() } })
      .returning();
    return result;
  }

  async getSignalAlerts(userId: string, opts?: { activeOnly?: boolean }) {
    if (opts?.activeOnly) {
      return await db.select().from(signalAlerts).where(and(eq(signalAlerts.userId, userId), eq(signalAlerts.active, true)));
    }
    return await db.select().from(signalAlerts).where(eq(signalAlerts.userId, userId));
  }
  async getActiveSignalAlert(userId: string, symbol: string, signalType: string) {
    const [result] = await db
      .select()
      .from(signalAlerts)
      .where(and(eq(signalAlerts.userId, userId), eq(signalAlerts.symbol, symbol), eq(signalAlerts.signalType, signalType), eq(signalAlerts.active, true)));
    return result;
  }
  async createSignalAlert(data: { userId: string; symbol: string; signalType: string; reason: string; priceAtTrigger: string }) {
    const [result] = await db.insert(signalAlerts).values(data).returning();
    return result;
  }
  async markSignalAlertCleared(id: number) {
    await db.update(signalAlerts).set({ active: false, clearedAt: new Date() }).where(eq(signalAlerts.id, id));
  }
  async markSignalAlertRead(id: number) {
    await db.update(signalAlerts).set({ read: true }).where(eq(signalAlerts.id, id));
  }
  async markSignalAlertEmailed(id: number) {
    await db.update(signalAlerts).set({ emailSentAt: new Date() }).where(eq(signalAlerts.id, id));
  }
  async markAllSignalAlertsRead(userId: string) {
    await db.update(signalAlerts).set({ read: true }).where(eq(signalAlerts.userId, userId));
  }
}

export const storage = new DatabaseStorage();
