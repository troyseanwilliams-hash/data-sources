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

// Zod schemas
export const insertAssetSchema = createInsertSchema(assets).omit({ id: true, userId: true });
export const insertDebtSchema = createInsertSchema(debts).omit({ id: true, userId: true });
export const insertSubscriptionSchema = createInsertSchema(subscriptions).omit({ id: true, userId: true });
export const insertIntakeFormSchema = createInsertSchema(intakeForms).omit({ id: true, userId: true, createdAt: true });
export const insertPortfolioSchema = createInsertSchema(portfolios).omit({ id: true, userId: true, createdAt: true });
export const insertHoldingSchema = createInsertSchema(portfolioHoldings).omit({ id: true, currentPrice: true, lastUpdated: true });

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
