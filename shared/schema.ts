import { pgTable, text, serial, numeric, integer, timestamp, date, boolean } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Re-export auth models
export * from "./models/auth";
export * from "./models/chat";

import { users } from "./models/auth";

export const assets = pgTable("assets", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull(),
  name: text("name").notNull(),
  type: text("type").notNull(), // e.g., 'Bank Account', 'Investment', 'Real Estate'
  value: numeric("value", { precision: 12, scale: 2 }).notNull(),
});

export const debts = pgTable("debts", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull(),
  name: text("name").notNull(),
  type: text("type").notNull(), // e.g., 'Credit Card', 'Mortgage', 'Student Loan'
  amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
  interestRate: numeric("interest_rate", { precision: 5, scale: 2 }).notNull(),
  minimumPayment: numeric("minimum_payment", { precision: 10, scale: 2 }).notNull(),
});

export const subscriptions = pgTable("subscriptions", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull(),
  name: text("name").notNull(),
  amount: numeric("amount", { precision: 10, scale: 2 }).notNull(),
  billingCycle: text("billing_cycle").notNull(), // 'monthly', 'yearly'
  nextBillingDate: date("next_billing_date").notNull(),
});

export const intakeForms = pgTable("intake_forms", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull().unique(),
  planningType: text("planning_type").default("single"),
  age: integer("age").notNull(),
  spouseAge: integer("spouse_age"),
  targetRetirementAge: integer("target_retirement_age").notNull().default(65),
  spouseTargetRetirementAge: integer("spouse_target_retirement_age"),
  retirementLifestyle: text("retirement_lifestyle").notNull().default("comfortable"),
  currentIncome: numeric("current_income", { precision: 12, scale: 2 }).default("0"),
  currentIncomeFrequency: text("current_income_frequency").default("monthly"),
  spouseCurrentIncome: numeric("spouse_current_income", { precision: 12, scale: 2 }).default("0"),
  spouseCurrentIncomeFrequency: text("spouse_current_income_frequency").default("monthly"),
  monthlyIncome: numeric("monthly_income", { precision: 12, scale: 2 }).notNull(),
  spouseMonthlyIncome: numeric("spouse_monthly_income", { precision: 12, scale: 2 }).default("0"),
  monthlyExpenses: numeric("monthly_expenses", { precision: 12, scale: 2 }).default("0"),
  monthlyRetirementExpenses: numeric("monthly_retirement_expenses", { precision: 12, scale: 2 }),
  monthlySavingsRate: numeric("monthly_savings_rate", { precision: 12, scale: 2 }).default("0"),
  monthlyRetirementContribution: numeric("monthly_retirement_contribution", { precision: 12, scale: 2 }).default("0"),
  currentRetirementSavings: numeric("current_retirement_savings", { precision: 14, scale: 2 }).default("0"),
  expectedAnnualReturn: numeric("expected_annual_return", { precision: 5, scale: 2 }).default("7"),
  withdrawalRate: numeric("withdrawal_rate", { precision: 5, scale: 2 }).default("4"),
  yearsUntilSocialSecurity: integer("years_until_social_security").default(10),
  spouseYearsUntilSocialSecurity: integer("spouse_years_until_social_security"),
  socialSecurityStartAge: integer("social_security_start_age"),
  spouseSocialSecurityStartAge: integer("spouse_social_security_start_age"),
  socialSecurityAmount: numeric("social_security_amount", { precision: 12, scale: 2 }).default("0"),
  spouseSocialSecurityAmount: numeric("spouse_social_security_amount", { precision: 12, scale: 2 }).default("0"),
  primaryHomeValue: numeric("primary_home_value", { precision: 12, scale: 2 }).default("0"),
  primaryGoal: text("primary_goal").notNull(),
  riskTolerance: text("risk_tolerance").notNull(),
  inflationRate: numeric("inflation_rate", { precision: 5, scale: 2 }).default("3"),
  estimatedHealthcareCost: numeric("estimated_healthcare_cost", { precision: 12, scale: 2 }).default("0"),
  medicareEligibilityAge: integer("medicare_eligibility_age").default(65),
  effectiveTaxRate: numeric("effective_tax_rate", { precision: 5, scale: 2 }).default("15"),
  hasRothAccounts: boolean("has_roth_accounts").default(false),
  longTermCareCost: numeric("long_term_care_cost", { precision: 12, scale: 2 }).default("0"),
  longTermCareStartAge: integer("long_term_care_start_age").default(80),
  legacyGoalAmount: numeric("legacy_goal_amount", { precision: 14, scale: 2 }).default("0"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const portfolios = pgTable("portfolios", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull(),
  name: text("name").notNull(),
  includeInNetWorth: boolean("include_in_net_worth").notNull().default(true),
  taxType: text("tax_type").notNull().default("pre-tax"),
  // Uninvested cash sitting in this portfolio, available to deploy into new positions.
  availableCash: numeric("available_cash", { precision: 14, scale: 2 }).notNull().default("0"),
  // Whether this portfolio is assigned to the Watchlist & Signals feature — only monitored
  // portfolios' holdings are scanned for sell/trim signals and their cash counted for buys.
  monitorSignals: boolean("monitor_signals").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow(),
});

export const portfolioHoldings = pgTable("portfolio_holdings", {
  id: serial("id").primaryKey(),
  portfolioId: integer("portfolio_id").notNull(),
  symbol: text("symbol").notNull(),
  shares: numeric("shares", { precision: 12, scale: 4 }).notNull(),
  costBasis: numeric("cost_basis", { precision: 12, scale: 2 }).notNull(),
  currentPrice: numeric("current_price", { precision: 12, scale: 2 }).default("0"),
  lastUpdated: timestamp("last_updated").defaultNow(),
});

// ─── Watchlist & Signals (T-Signals — admin-only monitoring feature) ────────
// Candidate symbols a user wants monitored for BUY opportunities (in addition to
// their existing holdings, which are monitored for SELL/trim signals).
export const watchlistItems = pgTable("watchlist_items", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull(),
  portfolioId: integer("portfolio_id"), // optional: cash source this candidate would be bought with
  symbol: text("symbol").notNull(),
  targetBuyPrice: numeric("target_buy_price", { precision: 12, scale: 2 }),
  targetSellPrice: numeric("target_sell_price", { precision: 12, scale: 2 }),
  notes: text("notes"),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow(),
});

// Configurable technical-signal thresholds, per user (falls back to sensible defaults
// in code when a user has no row yet).
export const signalSettings = pgTable("signal_settings", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull().unique(),
  smaShortPeriod: integer("sma_short_period").notNull().default(50),
  smaLongPeriod: integer("sma_long_period").notNull().default(200),
  rsiPeriod: integer("rsi_period").notNull().default(14),
  rsiOverbought: numeric("rsi_overbought", { precision: 5, scale: 2 }).notNull().default("70"),
  rsiOversold: numeric("rsi_oversold", { precision: 5, scale: 2 }).notNull().default("30"),
  trimGainPct: numeric("trim_gain_pct", { precision: 5, scale: 2 }).notNull().default("25"), // suggest trimming a holding up this much from cost basis
  stopLossPct: numeric("stop_loss_pct", { precision: 5, scale: 2 }).notNull().default("15"), // suggest a stop-loss look this far below cost basis
  emailNotifications: boolean("email_notifications").notNull().default(true),
  // MACD (momentum crossover) — buy on bullish cross, sell on bearish cross.
  macdEnabled: boolean("macd_enabled").notNull().default(true),
  macdFastPeriod: integer("macd_fast_period").notNull().default(12),
  macdSlowPeriod: integer("macd_slow_period").notNull().default(26),
  macdSignalPeriod: integer("macd_signal_period").notNull().default(9),
  // Bollinger Bands — mean-reversion: buy near the lower band, sell/trim near the upper band.
  bollingerEnabled: boolean("bollinger_enabled").notNull().default(true),
  bollingerPeriod: integer("bollinger_period").notNull().default(20),
  bollingerStdDev: numeric("bollinger_std_dev", { precision: 4, scale: 2 }).notNull().default("2"),
  // Volume confirmation — flags when a move happens on unusually heavy volume.
  volumeConfirmationEnabled: boolean("volume_confirmation_enabled").notNull().default(true),
  volumeSpikeMultiplier: numeric("volume_spike_multiplier", { precision: 4, scale: 2 }).notNull().default("1.5"),
  // ATR-based trailing stop — volatility-adjusted stop-loss instead of one flat %.
  atrStopEnabled: boolean("atr_stop_enabled").notNull().default(true),
  atrPeriod: integer("atr_period").notNull().default(14),
  atrMultiplier: numeric("atr_multiplier", { precision: 4, scale: 2 }).notNull().default("2.5"),
  // ADX-style trend-strength filter — suppresses SMA crossover signals in choppy/sideways markets.
  adxFilterEnabled: boolean("adx_filter_enabled").notNull().default(true),
  adxPeriod: integer("adx_period").notNull().default(14),
  adxThreshold: numeric("adx_threshold", { precision: 5, scale: 2 }).notNull().default("20"),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// A fired BUY/SELL/TRIM signal event — powers the notification center and email alerts.
// One row per (symbol, signalType) trigger; re-evaluated and left alone until the
// underlying condition clears and re-fires, so users aren't re-notified every cron tick.
export const signalAlerts = pgTable("signal_alerts", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull(),
  symbol: text("symbol").notNull(),
  signalType: text("signal_type").notNull(), // 'buy' | 'sell' | 'trim' | 'stop_loss' | 'target_buy' | 'target_sell'
  reason: text("reason").notNull(),
  priceAtTrigger: numeric("price_at_trigger", { precision: 12, scale: 2 }).notNull(),
  read: boolean("read").notNull().default(false),
  emailSentAt: timestamp("email_sent_at"),
  active: boolean("active").notNull().default(true), // false once the underlying condition has cleared
  triggeredAt: timestamp("triggered_at").defaultNow(),
  clearedAt: timestamp("cleared_at"),
});

// Zod schemas
export const insertAssetSchema = createInsertSchema(assets).omit({ id: true, userId: true });
export const insertDebtSchema = createInsertSchema(debts).omit({ id: true, userId: true });
export const insertSubscriptionSchema = createInsertSchema(subscriptions).omit({ id: true, userId: true });
export const insertIntakeFormSchema = createInsertSchema(intakeForms).omit({ id: true, userId: true, createdAt: true });
export const insertPortfolioSchema = createInsertSchema(portfolios).omit({ id: true, userId: true, createdAt: true });
export const insertHoldingSchema = createInsertSchema(portfolioHoldings).omit({ id: true, currentPrice: true, lastUpdated: true });
export const insertWatchlistItemSchema = createInsertSchema(watchlistItems).omit({ id: true, userId: true, createdAt: true });
export const updateSignalSettingsSchema = createInsertSchema(signalSettings).omit({ id: true, userId: true, updatedAt: true }).partial();

// Types
export type Asset = typeof assets.$inferSelect;
export type InsertAsset = z.infer<typeof insertAssetSchema>;

export type Debt = typeof debts.$inferSelect;
export type InsertDebt = z.infer<typeof insertDebtSchema>;

export type Subscription = typeof subscriptions.$inferSelect;
export type InsertSubscription = z.infer<typeof insertSubscriptionSchema>;

export type IntakeForm = typeof intakeForms.$inferSelect;
export type InsertIntakeForm = z.infer<typeof insertIntakeFormSchema>;

export type Portfolio = typeof portfolios.$inferSelect;
export type InsertPortfolio = z.infer<typeof insertPortfolioSchema>;

export type PortfolioHolding = typeof portfolioHoldings.$inferSelect;
export type InsertHolding = z.infer<typeof insertHoldingSchema>;

export type WatchlistItem = typeof watchlistItems.$inferSelect;
export type InsertWatchlistItem = z.infer<typeof insertWatchlistItemSchema>;

export type SignalSettings = typeof signalSettings.$inferSelect;
export type UpdateSignalSettings = z.infer<typeof updateSignalSettingsSchema>;

export type SignalAlert = typeof signalAlerts.$inferSelect;
