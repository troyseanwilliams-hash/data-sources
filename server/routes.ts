import type { Express } from "express";
import type { Server } from "http";
import { storage } from "./storage";
import { db, pool } from "./db";
import { api } from "@shared/routes";
import { z } from "zod";
import { setupAuth, registerAuthRoutes, registerUserEndpoint } from "./replit_integrations/auth";
import { registerChatRoutes } from "./replit_integrations/chat";
import { registerImageRoutes } from "./replit_integrations/image";
import { getStockPrice, getStockQuote, type StockQuote } from "./services/stockPrice";
import { computeAssetAllocation } from "./services/assetComposition";
import { getHistoricalBars } from "./services/historicalPrices";
import { computeIndicators, evaluateCandidateSignals, evaluateHoldingSignals, rankAndAllocate, DEFAULT_SIGNAL_SETTINGS } from "./services/signalEngine";
import OpenAI from "openai";
import {
  requireTier,
  enforceFreePortfolioLimit,
  enforceFreeHoldingsLimit,
} from "./tiers";
import { requireSignalsAccess, getSignalsTier, applyTierCaps, SIGNALS_TIER_LIMITS } from "./admin";

import { isAuthenticated, authStorage } from "./replit_integrations/auth";

const aiClient = new OpenAI({
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
});

// ─── Retirement Calculator Helpers ───────────────────────────────────────────
// Mirrors the same math used in Dashboard.tsx so recommendations are
// calibrated to the exact same projected numbers the user sees.

function projectNestEgg(opts: {
  currentSavings: number;
  portfolioValue: number;
  monthlyContrib: number;
  annualReturn: number;
  yearsToRetire: number;
}): number {
  const { currentSavings, portfolioValue, monthlyContrib, annualReturn, yearsToRetire } = opts;
  let bal = portfolioValue + currentSavings;
  for (let y = 0; y < yearsToRetire; y++) {
    bal = bal * (1 + annualReturn) + monthlyContrib * 12;
  }
  return Math.max(0, bal);
}

// Social Security monthly benefit adjustment relative to FRA (age 67)
function ssBenefitAtAge(fraMonthly: number, claimAge: number, fra = 67): number {
  if (claimAge <= 62) return fraMonthly * 0.70;
  if (claimAge >= 70) return fraMonthly * 1.24;
  if (claimAge < fra) {
    const monthsEarly = (fra - claimAge) * 12;
    const reduction = monthsEarly <= 36 ? monthsEarly * (5 / 9) / 100 : (36 * (5 / 9) + (monthsEarly - 36) * (5 / 12)) / 100;
    return fraMonthly * (1 - reduction);
  }
  const monthsLate = (claimAge - fra) * 12;
  return fraMonthly * (1 + monthsLate * (2 / 3) / 100);
}

// IRS 401(k) limits by year
const IRS_401K_LIMIT_2024 = 23000;
const IRS_IRA_LIMIT_2024 = 7000;
const IRS_CATCHUP_401K = 7500; // age 50+

// ─── Structured Recommendations Engine ───────────────────────────────────────
// Generates prioritized, dollar-quantified recommendations calibrated to the
// same retirement calculator formulas used in Dashboard.tsx.

interface StructuredRecommendation {
  id: string;
  priority: "critical" | "high" | "medium" | "low";
  category: string;
  title: string;
  subtitle: string;
  impact: string;
  body: string;
  numbers: Array<{ label: string; value: string; highlight?: boolean }>;
  action: string;
}

async function buildStructuredRecommendations(
  intake: any,
  assets: any[],
  debts: any[],
  portfolioValue: number,
  portfolioBreakdown: Record<string, number>
): Promise<StructuredRecommendation[]> {
  const recs: StructuredRecommendation[] = [];

  const currentAge = Number(intake?.age || 30);
  const targetAge = Number(intake?.targetRetirementAge || 65);
  const yearsToRetire = Math.max(0, targetAge - currentAge);
  const annualReturn = Number(intake?.expectedAnnualReturn || 7) / 100;
  const monthlyContrib = Number(intake?.monthlyRetirementContribution || 0);
  const currentSavings = Number(intake?.currentRetirementSavings || 0);
  const monthlyExpenses = Number(intake?.monthlyExpenses || 0);
  const monthlyRetirementExpenses = Number(intake?.monthlyRetirementExpenses || 0) || monthlyExpenses;
  const inflationRate = Number(intake?.inflationRate || 3) / 100;
  const withdrawalRate = Number(intake?.withdrawalRate || 4) / 100;
  const effectiveTaxRate = Number(intake?.effectiveTaxRate || 15) / 100;
  const ssAmount = Number(intake?.socialSecurityAmount || 0);
  const ssStartAge = intake?.socialSecurityStartAge
    ? Number(intake.socialSecurityStartAge)
    : currentAge + Number(intake?.yearsUntilSocialSecurity || 10);
  const medicareAge = Number(intake?.medicareEligibilityAge || 65);
  const healthcareCost = Number(intake?.estimatedHealthcareCost || 0);
  const ltcCost = Number(intake?.longTermCareCost || 0);
  const ltcStartAge = Number(intake?.longTermCareStartAge || 80);
  const legacyGoal = Number(intake?.legacyGoalAmount || 0);
  const totalAssets = assets.reduce((s, a) => s + Number(a.value), 0) + Number(intake?.primaryHomeValue || 0);
  const totalDebts = debts.reduce((s, d) => s + Number(d.amount), 0);

  const projectedNestEgg = projectNestEgg({ currentSavings, portfolioValue, monthlyContrib, annualReturn, yearsToRetire });
  const inflatedExpenses = monthlyRetirementExpenses * Math.pow(1 + inflationRate, yearsToRetire);
  const healthcareAtRetirement = targetAge < medicareAge ? healthcareCost : 0;
  const adjustedExpenses = inflatedExpenses + healthcareAtRetirement;
  const ssAtRetirement = targetAge >= ssStartAge ? ssAmount : 0;

  // Retirement Cash Buffer — liquid lump sum, part of the withdrawable nest egg
  // (same treatment as Dashboard.tsx's totalCapitalAtRetirement/taxableBase).
  const cashBuffer = Number(intake?.monthlySavingsRate || 0);

  const totalCapitalAtRetirement = projectedNestEgg + cashBuffer;

  const totalWithdrawable = totalAssets + currentSavings + portfolioValue + cashBuffer;
  const preTaxBase = currentSavings + portfolioValue + (portfolioBreakdown["pre-tax"] || 0);
  const preTaxFraction = totalWithdrawable > 0 ? Math.min(preTaxBase / totalWithdrawable, 1) : 1;
  const rothFraction = totalWithdrawable > 0 ? (portfolioBreakdown["roth"] || 0) / totalWithdrawable : 0;
  const taxableFraction = totalWithdrawable > 0 ? ((portfolioBreakdown["taxable"] || 0) + cashBuffer) / totalWithdrawable : 0;
  const monthlyGross = (totalCapitalAtRetirement * withdrawalRate) / 12;
  const monthlyWithdrawal = monthlyGross * preTaxFraction * (1 - effectiveTaxRate)
    + monthlyGross * taxableFraction * (1 - effectiveTaxRate * 0.5)
    + monthlyGross * rothFraction;
  const totalRetirementIncome = monthlyWithdrawal + ssAtRetirement;

  // ── REC 1: Healthcare Gap ────────────────────────────────────────────────
  const healthcareGapYears = Math.max(0, medicareAge - targetAge);
  if (healthcareGapYears > 0 && healthcareCost < 800) {
    const avgPremium = 1500;
    const gapExposure = avgPremium * 12 * healthcareGapYears;
    const currentGapTotal = healthcareCost * 12 * healthcareGapYears;
    const unplannedExposure = gapExposure - currentGapTotal;
    recs.push({
      id: "healthcare-gap",
      priority: "critical",
      category: "Healthcare · Gap risk",
      title: `Healthcare coverage gap — ${healthcareGapYears} year${healthcareGapYears > 1 ? "s" : ""} before Medicare`,
      subtitle: `Retiring at ${targetAge} with Medicare at ${medicareAge} — ${healthcareGapYears} years of individual coverage unplanned`,
      impact: `~$${Math.round(unplannedExposure).toLocaleString()} exposure`,
      body: `Your profile shows $${healthcareCost.toLocaleString()}/month budgeted for pre-Medicare healthcare, but individual marketplace coverage in this age bracket typically runs $1,200–$1,800/month. The ${healthcareGapYears}-year gap between your retirement age (${targetAge}) and Medicare eligibility (${medicareAge}) creates an estimated unplanned exposure of $${Math.round(unplannedExposure).toLocaleString()}.\n\nOne approach: budget $${avgPremium.toLocaleString()}/month for healthcare in retirement expenses until Medicare, then explore ACA marketplace subsidies — your retirement withdrawal income may qualify for premium tax credits if kept below 400% of the federal poverty level.`,
      numbers: [
        { label: "Current budget", value: `$${healthcareCost.toLocaleString()}/mo` },
        { label: "Suggested budget", value: `$${avgPremium.toLocaleString()}/mo`, highlight: true },
        { label: "Total gap exposure", value: `~$${Math.round(unplannedExposure).toLocaleString()}`, highlight: true },
      ],
      action: "Update healthcare budget in your retirement profile to recalibrate all projections.",
    });
  }

  // ── REC 2: 401(k) Max Contribution Gap ──────────────────────────────────
  const irsLimit = currentAge >= 50 ? IRS_401K_LIMIT_2024 + IRS_CATCHUP_401K : IRS_401K_LIMIT_2024;
  const irsMonthly = irsLimit / 12;
  const contribGap = irsMonthly - monthlyContrib;
  if (contribGap > 50 && yearsToRetire > 2) {
    const nestEggWithMax = projectNestEgg({ currentSavings, portfolioValue, monthlyContrib: irsMonthly, annualReturn, yearsToRetire });
    const nestEggDiff = nestEggWithMax - projectedNestEgg;
    const annualTaxSavings = contribGap * 12 * effectiveTaxRate;
    recs.push({
      id: "max-401k",
      priority: "high",
      category: "Tax savings · Contributions",
      title: `Increase 401(k) to IRS maximum — $${Math.round(contribGap).toLocaleString()}/mo gap`,
      subtitle: `Current: $${monthlyContrib.toLocaleString()}/mo · IRS limit: $${Math.round(irsMonthly).toLocaleString()}/mo (${currentAge >= 50 ? "includes catch-up" : "2024 limit"})`,
      impact: `+$${Math.round(nestEggDiff).toLocaleString()} projected at retirement`,
      body: `Your monthly retirement contribution of $${monthlyContrib.toLocaleString()} falls $${Math.round(contribGap).toLocaleString()}/month short of the ${currentAge >= 50 ? "catch-up-eligible " : ""}IRS 401(k) limit. Based on your ${yearsToRetire}-year runway and ${(annualReturn * 100).toFixed(1)}% expected return, closing this gap adds approximately $${Math.round(nestEggDiff).toLocaleString()} to your projected nest egg at retirement.\n\nAt your ${(effectiveTaxRate * 100).toFixed(0)}% effective tax rate, maxing the 401(k) also reduces your annual tax bill by roughly $${Math.round(annualTaxSavings).toLocaleString()}/year — making this one of the highest-leverage changes available during the accumulation phase.`,
      numbers: [
        { label: "Monthly gap", value: `$${Math.round(contribGap).toLocaleString()}/mo`, highlight: true },
        { label: "Nest egg gain", value: `+$${Math.round(nestEggDiff).toLocaleString()}`, highlight: true },
        { label: "Annual tax savings", value: `~$${Math.round(annualTaxSavings).toLocaleString()}/yr` },
      ],
      action: "Increase monthly 401(k) contribution to close the IRS maximum gap.",
    });
  }

  // ── REC 3: Social Security Timing ───────────────────────────────────────
  if (ssAmount > 0 && ssStartAge < 70) {
    const fraMonthly = ssAmount;
    const atAge70 = ssBenefitAtAge(fraMonthly, 70);
    const monthlDiff = atAge70 - ssAmount;
    const breakeven = ssStartAge + Math.round((ssAmount * (70 - ssStartAge) * 12) / (monthlDiff * 12));
    recs.push({
      id: "ss-delay",
      priority: "high",
      category: "Social Security · Income floor",
      title: `Delay Social Security to 70 — +$${Math.round(monthlDiff).toLocaleString()}/month`,
      subtitle: `Current plan: start at ${ssStartAge} ($${ssAmount.toLocaleString()}/mo) · At 70: $${Math.round(atAge70).toLocaleString()}/mo`,
      impact: `+$${Math.round(monthlDiff).toLocaleString()}/mo lifetime benefit`,
      body: `Your profile shows Social Security beginning at age ${ssStartAge} with $${ssAmount.toLocaleString()}/month. Each year of delay past FRA adds approximately 8% to your benefit. Delaying to age 70 increases this to $${Math.round(atAge70).toLocaleString()}/month — a ${Math.round(((atAge70 / ssAmount) - 1) * 100)}% increase.\n\nBreak-even vs. current plan: approximately age ${breakeven}. With average life expectancy for your cohort in the mid-80s, delaying is often favorable — especially as a longevity hedge and inflation-protected income floor. This profile suggests bridging the gap with portfolio withdrawals from ${ssStartAge}–70 may increase lifetime income.`,
      numbers: [
        { label: `At ${ssStartAge} (current plan)`, value: `$${ssAmount.toLocaleString()}/mo` },
        { label: "At FRA (67)", value: `$${Math.round(ssBenefitAtAge(fraMonthly, 67)).toLocaleString()}/mo` },
        { label: "At 70 ✓", value: `$${Math.round(atAge70).toLocaleString()}/mo`, highlight: true },
      ],
      action: "Update Social Security start age to model the impact on your glidepath.",
    });
  }

  // ── REC 4: Roth Conversion Window ───────────────────────────────────────
  const preTaxTotal = currentSavings + (portfolioBreakdown["pre-tax"] || 0);
  const rothTotal = portfolioBreakdown["roth"] || 0;
  const preTaxPct = (preTaxTotal + rothTotal) > 0 ? preTaxTotal / (preTaxTotal + rothTotal) : 0;
  if (preTaxPct > 0.6 && yearsToRetire <= 25 && yearsToRetire > 0) {
    const rmdAge = 73;
    const rmdEstimate = (preTaxTotal * Math.pow(1 + annualReturn, yearsToRetire)) / 26.5;
    const conversionWindow = Math.max(0, rmdAge - targetAge);
    recs.push({
      id: "roth-conversion",
      priority: conversionWindow <= 5 ? "high" : "medium",
      category: "Roth · Tax optimization · RMD planning",
      title: `Roth conversion window — ${Math.round(preTaxPct * 100)}% of savings in pre-tax accounts`,
      subtitle: `Ages ${targetAge}–${Math.min(rmdAge, targetAge + conversionWindow)} offer tax-efficient conversion before RMDs begin at ${rmdAge}`,
      impact: "Tax bracket optimization before RMDs",
      body: `Your portfolio is ${Math.round(preTaxPct * 100)}% pre-tax (traditional 401k/IRA). At age ${rmdAge}, Required Minimum Distributions will force taxable withdrawals of approximately $${Math.round(rmdEstimate).toLocaleString()}/year — potentially pushing you into a higher bracket.\n\nThe window between your retirement (${targetAge}) and RMD start (${rmdAge}) offers ${conversionWindow} years to convert pre-tax dollars to Roth at potentially lower rates. One approach: convert up to the top of your current bracket annually. This reduces future RMDs, provides tax-free income in later years, and is especially valuable as a legacy planning tool${legacyGoal > 0 ? ` given your $${legacyGoal.toLocaleString()} legacy goal` : ""}.`,
      numbers: [
        { label: "Pre-tax balance", value: `$${Math.round(preTaxTotal).toLocaleString()}` },
        { label: "Est. RMD at 73", value: `~$${Math.round(rmdEstimate).toLocaleString()}/yr`, highlight: true },
        { label: "Conversion window", value: `${conversionWindow} years` },
      ],
      action: "Model Roth conversion scenarios in the What-If panel.",
    });
  }

  // ── REC 5: Long-Term Care Gap ────────────────────────────────────────────
  if (ltcCost < 3000 && currentAge >= 45) {
    const avgLtcMonthly = 5000;
    const exposure = (avgLtcMonthly - ltcCost) * 12 * 3;
    recs.push({
      id: "ltc-gap",
      priority: "medium",
      category: "Long-term care · Risk management",
      title: "Long-term care cost may be underestimated",
      subtitle: `Current estimate: $${ltcCost.toLocaleString()}/mo · National median facility cost: ~$5,000/mo`,
      impact: `~$${Math.round(exposure).toLocaleString()} potential gap`,
      body: `Your profile currently budgets $${ltcCost.toLocaleString()}/month for long-term care starting at age ${ltcStartAge}. The national median cost for assisted living runs $4,500–$6,000/month; memory care and skilled nursing are higher. A 3-year LTC need at current median rates could require $${Math.round(avgLtcMonthly * 12 * 3).toLocaleString()} — a gap of ~$${Math.round(exposure).toLocaleString()} vs. your current plan.\n\nOne approach: increase the LTC budget in your profile to $${avgLtcMonthly.toLocaleString()}/month to stress-test your glidepath, or explore LTC insurance options that are typically most cost-effective when purchased between ages 55–65.`,
      numbers: [
        { label: "Your LTC estimate", value: `$${ltcCost.toLocaleString()}/mo` },
        { label: "National median", value: `~$5,000/mo`, highlight: true },
        { label: "3-yr exposure gap", value: `~$${Math.round(exposure).toLocaleString()}` },
      ],
      action: "Update long-term care estimate in your profile to stress-test your plan.",
    });
  }

  // ── REC 6: Debt Interest Rate Alert ─────────────────────────────────────
  const highRateDebts = debts.filter(d => Number(d.interestRate) > 7);
  if (highRateDebts.length > 0) {
    const totalHighRateDebt = highRateDebts.reduce((s, d) => s + Number(d.amount), 0);
    const annualInterest = highRateDebts.reduce((s, d) => s + Number(d.amount) * (Number(d.interestRate) / 100), 0);
    const opportunityCost = projectNestEgg({ currentSavings: totalHighRateDebt, portfolioValue: 0, monthlyContrib: 0, annualReturn, yearsToRetire }) - totalHighRateDebt;
    recs.push({
      id: "high-rate-debt",
      priority: "high",
      category: "Debt · Cash flow optimization",
      title: `${highRateDebts.length} high-interest debt${highRateDebts.length > 1 ? "s" : ""} above 7% — pay before investing`,
      subtitle: `${highRateDebts.map(d => d.name).join(", ")} · $${Math.round(totalHighRateDebt).toLocaleString()} total`,
      impact: `$${Math.round(annualInterest).toLocaleString()}/yr in guaranteed interest cost`,
      body: `${highRateDebts.map(d => `${d.name} at ${d.interestRate}%`).join(" and ")} ${highRateDebts.length > 1 ? "carry" : "carries"} interest rates above 7% — higher than your assumed ${(annualReturn * 100).toFixed(1)}% investment return. Paying these off first is mathematically equivalent to a guaranteed ${highRateDebts[0].interestRate}%+ return on that capital.\n\nYour $${Math.round(totalHighRateDebt).toLocaleString()} in high-rate debt generates ~$${Math.round(annualInterest).toLocaleString()}/year in interest charges. Once eliminated, redirecting those minimum payments to retirement contributions over ${yearsToRetire} years at ${(annualReturn * 100).toFixed(1)}% could add ~$${Math.round(opportunityCost / 5).toLocaleString()} to your nest egg.`,
      numbers: [
        { label: "High-rate debt total", value: `$${Math.round(totalHighRateDebt).toLocaleString()}` },
        { label: "Annual interest cost", value: `$${Math.round(annualInterest).toLocaleString()}/yr`, highlight: true },
        { label: "Investment return", value: `${(annualReturn * 100).toFixed(1)}% assumed` },
      ],
      action: "Apply avalanche method — pay highest-rate debts first, then redirect to retirement.",
    });
  }

  // ── REC 7: Income Coverage Check ────────────────────────────────────────
  const coverageRatio = adjustedExpenses > 0 ? totalRetirementIncome / adjustedExpenses : 1;
  if (coverageRatio < 0.85) {
    const shortfall = adjustedExpenses - totalRetirementIncome;
    const additionalNestEggNeeded = (shortfall / withdrawalRate) * 12;
    const additionalMonthlyNeeded = additionalNestEggNeeded > 0
      ? additionalNestEggNeeded / (((Math.pow(1 + annualReturn, yearsToRetire) - 1) / annualReturn) * 12)
      : 0;
    recs.push({
      id: "income-shortfall",
      priority: coverageRatio < 0.7 ? "critical" : "high",
      category: "Retirement income · Coverage gap",
      title: `Projected retirement income covers only ${Math.round(coverageRatio * 100)}% of expenses`,
      subtitle: `$${Math.round(totalRetirementIncome).toLocaleString()}/mo income vs. $${Math.round(adjustedExpenses).toLocaleString()}/mo inflation-adjusted expenses`,
      impact: `$${Math.round(shortfall).toLocaleString()}/mo shortfall at retirement`,
      body: `Based on your ${(withdrawalRate * 100).toFixed(1)}% withdrawal rate and Social Security, your projected retirement income of $${Math.round(totalRetirementIncome).toLocaleString()}/month covers only ${Math.round(coverageRatio * 100)}% of your inflation-adjusted retirement expenses of $${Math.round(adjustedExpenses).toLocaleString()}/month.\n\nTo close this $${Math.round(shortfall).toLocaleString()}/month gap, this profile suggests approximately $${Math.round(additionalNestEggNeeded).toLocaleString()} in additional nest egg is needed, which requires roughly $${Math.round(additionalMonthlyNeeded).toLocaleString()}/month in additional contributions over your ${yearsToRetire}-year runway at ${(annualReturn * 100).toFixed(1)}% return.`,
      numbers: [
        { label: "Income coverage", value: `${Math.round(coverageRatio * 100)}%`, highlight: true },
        { label: "Monthly shortfall", value: `$${Math.round(shortfall).toLocaleString()}/mo`, highlight: true },
        { label: "Additional nest egg", value: `$${Math.round(additionalNestEggNeeded).toLocaleString()}` },
      ],
      action: "Use What-If modeling to find the contribution increase or retirement age that closes this gap.",
    });
  }

  // ── REC 8: Legacy Goal Funding ───────────────────────────────────────────
  if (legacyGoal > 0) {
    const projectedEstateSurplus = totalCapitalAtRetirement - (adjustedExpenses * 12 * 25);
    const legacyFunded = projectedEstateSurplus >= legacyGoal;
    if (!legacyFunded) {
      const legacyShortfall = legacyGoal - Math.max(0, projectedEstateSurplus);
      recs.push({
        id: "legacy-goal",
        priority: "low",
        category: "Legacy · Estate planning",
        title: `Legacy goal of $${legacyGoal.toLocaleString()} may not be fully funded`,
        subtitle: `Projected surplus after income needs: $${Math.round(Math.max(0, projectedEstateSurplus)).toLocaleString()} vs. $${legacyGoal.toLocaleString()} goal`,
        impact: `~$${Math.round(legacyShortfall).toLocaleString()} funding gap`,
        body: `Your $${legacyGoal.toLocaleString()} legacy goal requires nest egg assets beyond your income needs. Based on current projections, your estimated surplus after funding a 25-year retirement income need is $${Math.round(Math.max(0, projectedEstateSurplus)).toLocaleString()} — leaving a gap of ~$${Math.round(legacyShortfall).toLocaleString()}.\n\nOne approach: Roth conversion strategies reduce future estate tax exposure and maximize after-tax inheritance. Life insurance products can also provide a tax-efficient legacy transfer separate from retirement assets.`,
        numbers: [
          { label: "Legacy goal", value: `$${legacyGoal.toLocaleString()}` },
          { label: "Projected surplus", value: `$${Math.round(Math.max(0, projectedEstateSurplus)).toLocaleString()}` },
          { label: "Funding gap", value: `~$${Math.round(legacyShortfall).toLocaleString()}`, highlight: true },
        ],
        action: "Review estate planning strategies and Roth conversion options to fund legacy goal.",
      });
    }
  }

  // Sort: critical first, then high, medium, low
  const order = { critical: 0, high: 1, medium: 2, low: 3 };
  recs.sort((a, b) => order[a.priority] - order[b.priority]);

  return recs;
}

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  await setupAuth(app);
  registerAuthRoutes(app);
  registerUserEndpoint(app);
  registerChatRoutes(app);
  registerImageRoutes(app);

  // ── Trial + Stripe columns migration (idempotent) ───────────────────────
  try {
    await pool.query(`
      ALTER TABLE users
        ADD COLUMN IF NOT EXISTS trial_tier             VARCHAR,
        ADD COLUMN IF NOT EXISTS trial_ends_at          TIMESTAMPTZ,
        ADD COLUMN IF NOT EXISTS trial_used             BOOLEAN DEFAULT FALSE,
        ADD COLUMN IF NOT EXISTS stripe_customer_id     VARCHAR,
        ADD COLUMN IF NOT EXISTS stripe_subscription_id VARCHAR,
        ADD COLUMN IF NOT EXISTS stripe_tier            VARCHAR
    `);
  } catch (e) {
    console.warn("[migration] trial/stripe columns:", (e as any).message);
  }

  // ── Admin flag + Watchlist/Signals tables migration (idempotent) ────────
  try {
    await pool.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS is_admin BOOLEAN DEFAULT FALSE`);
    await pool.query(`
      ALTER TABLE portfolios ADD COLUMN IF NOT EXISTS available_cash NUMERIC(14, 2) NOT NULL DEFAULT 0
    `);
    await pool.query(`
      ALTER TABLE portfolios ADD COLUMN IF NOT EXISTS monitor_signals BOOLEAN NOT NULL DEFAULT FALSE
    `);
    await pool.query(`
      CREATE TABLE IF NOT EXISTS watchlist_items (
        id SERIAL PRIMARY KEY,
        user_id TEXT NOT NULL,
        portfolio_id INTEGER,
        symbol TEXT NOT NULL,
        target_buy_price NUMERIC(12, 2),
        target_sell_price NUMERIC(12, 2),
        notes TEXT,
        active BOOLEAN NOT NULL DEFAULT TRUE,
        created_at TIMESTAMP DEFAULT NOW()
      )
    `);
    await pool.query(`
      CREATE TABLE IF NOT EXISTS signal_settings (
        id SERIAL PRIMARY KEY,
        user_id TEXT NOT NULL UNIQUE,
        sma_short_period INTEGER NOT NULL DEFAULT 50,
        sma_long_period INTEGER NOT NULL DEFAULT 200,
        rsi_period INTEGER NOT NULL DEFAULT 14,
        rsi_overbought NUMERIC(5, 2) NOT NULL DEFAULT 70,
        rsi_oversold NUMERIC(5, 2) NOT NULL DEFAULT 30,
        trim_gain_pct NUMERIC(5, 2) NOT NULL DEFAULT 25,
        stop_loss_pct NUMERIC(5, 2) NOT NULL DEFAULT 15,
        email_notifications BOOLEAN NOT NULL DEFAULT TRUE,
        updated_at TIMESTAMP DEFAULT NOW()
      )
    `);
    await pool.query(`
      CREATE TABLE IF NOT EXISTS signal_alerts (
        id SERIAL PRIMARY KEY,
        user_id TEXT NOT NULL,
        symbol TEXT NOT NULL,
        signal_type TEXT NOT NULL,
        reason TEXT NOT NULL,
        price_at_trigger NUMERIC(12, 2) NOT NULL,
        read BOOLEAN NOT NULL DEFAULT FALSE,
        email_sent_at TIMESTAMP,
        active BOOLEAN NOT NULL DEFAULT TRUE,
        triggered_at TIMESTAMP DEFAULT NOW(),
        cleared_at TIMESTAMP
      )
    `);
    // Additional indicator toggles (MACD, Bollinger, Volume, ATR, ADX) — added after the
    // initial signal_settings table shipped, so these come in as an idempotent ALTER pass.
    await pool.query(`
      ALTER TABLE signal_settings
        ADD COLUMN IF NOT EXISTS macd_enabled                 BOOLEAN NOT NULL DEFAULT TRUE,
        ADD COLUMN IF NOT EXISTS macd_fast_period             INTEGER NOT NULL DEFAULT 12,
        ADD COLUMN IF NOT EXISTS macd_slow_period             INTEGER NOT NULL DEFAULT 26,
        ADD COLUMN IF NOT EXISTS macd_signal_period           INTEGER NOT NULL DEFAULT 9,
        ADD COLUMN IF NOT EXISTS bollinger_enabled            BOOLEAN NOT NULL DEFAULT TRUE,
        ADD COLUMN IF NOT EXISTS bollinger_period             INTEGER NOT NULL DEFAULT 20,
        ADD COLUMN IF NOT EXISTS bollinger_std_dev            NUMERIC(4, 2) NOT NULL DEFAULT 2,
        ADD COLUMN IF NOT EXISTS volume_confirmation_enabled  BOOLEAN NOT NULL DEFAULT TRUE,
        ADD COLUMN IF NOT EXISTS volume_spike_multiplier      NUMERIC(4, 2) NOT NULL DEFAULT 1.5,
        ADD COLUMN IF NOT EXISTS atr_stop_enabled              BOOLEAN NOT NULL DEFAULT TRUE,
        ADD COLUMN IF NOT EXISTS atr_period                   INTEGER NOT NULL DEFAULT 14,
        ADD COLUMN IF NOT EXISTS atr_multiplier                NUMERIC(4, 2) NOT NULL DEFAULT 2.5,
        ADD COLUMN IF NOT EXISTS adx_filter_enabled            BOOLEAN NOT NULL DEFAULT TRUE,
        ADD COLUMN IF NOT EXISTS adx_period                   INTEGER NOT NULL DEFAULT 14,
        ADD COLUMN IF NOT EXISTS adx_threshold                NUMERIC(5, 2) NOT NULL DEFAULT 20
    `);
    // Bootstrap: grant admin to the accounts this app was originally set up for, so the
    // gated Watchlist/Signals feature works immediately without a manual DB edit. Grant
    // additional admins later with: UPDATE users SET is_admin = true WHERE email = '...';
    await pool.query(
      `UPDATE users SET is_admin = TRUE WHERE email = ANY($1) AND is_admin IS NOT TRUE`,
      [["tswill0120@yahoo.com", "troy.sean.williams@gmail.com"]]
    );
  } catch (e) {
    console.warn("[migration] admin/signals tables:", (e as any).message);
  }

  // ── Stripe routes ────────────────────────────────────────────────────────
  const { registerStripeRoutes } = await import("./stripeRoutes");
  registerStripeRoutes(app);

  // ── T001: Tier info endpoint ─────────────────────────────────────────────
  app.get("/api/user/tier", isAuthenticated, async (req: any, res) => {
    try {
      const user = await authStorage.getUser(req.user.claims.sub);
      if (!user) return res.status(401).json({ message: "Unauthorized" });
      const { getFeaturesForTier, getEffectiveTier } = await import("./tiers");
      const now = new Date();
      const effectiveTier = await getEffectiveTier(user);
      const features = getFeaturesForTier(effectiveTier);
      const trialEndsAt = (user as any).trialEndsAt ? new Date((user as any).trialEndsAt) : null;
      const trialActive = !!(user as any).trialTier && !!trialEndsAt && trialEndsAt.getTime() > now.getTime();
      const trialDaysLeft = trialActive && trialEndsAt
        ? Math.max(0, Math.ceil((trialEndsAt.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)))
        : null;
      res.json({
        tier: effectiveTier,
        baseTier: user.tier ?? "free",
        features,
        trial: trialActive ? { active: true, tier: (user as any).trialTier, endsAt: trialEndsAt, daysLeft: trialDaysLeft }
          : { active: false, tier: (user as any).trialTier ?? undefined, endsAt: trialEndsAt ?? undefined },
        trialUsed: !!(user as any).trialUsed,
      });
    } catch (e: any) {
      res.status(500).json({ message: e.message });
    }
  });

  // ── Trial start ──────────────────────────────────────────────────────────
  app.post("/api/trial/start", isAuthenticated, async (req: any, res) => {
    try {
      const { tier } = req.body as { tier: string };
      if (!["plus", "pro"].includes(tier)) return res.status(400).json({ message: "Trial tier must be 'plus' or 'pro'." });
      const user = await authStorage.getUser(req.user.claims.sub);
      if (!user) return res.status(401).json({ message: "Unauthorized" });
      if (user.tier === "plus" || user.tier === "pro") return res.status(409).json({ message: "You already have an active paid plan." });
      if ((user as any).trialUsed) return res.status(409).json({ message: "Free trial has already been used on this account." });
      const now = new Date();
      if ((user as any).trialTier && (user as any).trialEndsAt && new Date((user as any).trialEndsAt) > now)
        return res.status(409).json({ message: "A free trial is already active on this account." });
      const trialEndsAt = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
      await pool.query(`UPDATE users SET trial_tier = $1, trial_ends_at = $2, trial_used = TRUE, updated_at = NOW() WHERE id = $3`, [tier, trialEndsAt, req.user.claims.sub]);
      res.json({ message: "Trial started", trial: { tier, endsAt: trialEndsAt, daysLeft: 7 } });
    } catch (e: any) {
      console.error("[trial/start]", e);
      res.status(500).json({ message: e.message });
    }
  });

  if (process.env.NODE_ENV !== "production") {
    app.patch("/api/user/tier", isAuthenticated, async (req: any, res) => {
      try {
        const { tier } = req.body;
        if (!["free", "plus", "pro"].includes(tier)) return res.status(400).json({ message: "Invalid tier." });
        const updated = await authStorage.upsertUser({ id: req.user.claims.sub, tier });
        const { password: _, ...safeUser } = updated;
        res.json(safeUser);
      } catch (e: any) {
        res.status(500).json({ message: e.message });
      }
    });
  }

  // ── Intake Routes ────────────────────────────────────────────────────────
  app.get(api.intake.get.path, isAuthenticated, async (req: any, res) => {
    const form = await storage.getIntakeForm(req.user.claims.sub);
    res.json(form);
  });

  app.post(api.intake.submit.path, isAuthenticated, async (req: any, res) => {
    try {
      const optionalIntOrNull = z.preprocess(
        (val) => (val === "" || val === null || val === undefined ? null : Number(val)),
        z.number().int().nullable().optional()
      );
      const optionalNumericOrNull = z.preprocess(
        (val) => (val === "" || val === null || val === undefined ? null : String(val)),
        z.string().nullable().optional()
      );
      const inputSchema = api.intake.submit.input.extend({
        age: z.preprocess((v) => { const n = Number(v); return isNaN(n) ? v : Math.round(n); }, z.coerce.number().int()),
        monthlyIncome: z.coerce.string().optional().default("0"),
        currentIncome: optionalNumericOrNull,
        currentIncomeFrequency: z.string().optional(),
        spouseCurrentIncome: optionalNumericOrNull,
        spouseCurrentIncomeFrequency: z.string().optional(),
        spouseAge: optionalIntOrNull,
        targetRetirementAge: z.preprocess((v) => { const n = Number(v); return isNaN(n) ? v : Math.round(n); }, z.coerce.number().int()),
        spouseTargetRetirementAge: optionalIntOrNull,
        planningType: z.string().optional(),
        yearsUntilSocialSecurity: optionalIntOrNull,
        spouseYearsUntilSocialSecurity: optionalIntOrNull,
        socialSecurityStartAge: optionalIntOrNull,
        spouseSocialSecurityStartAge: optionalIntOrNull,
        socialSecurityAmount: optionalNumericOrNull,
        spouseSocialSecurityAmount: optionalNumericOrNull,
        primaryHomeValue: optionalNumericOrNull,
        spouseMonthlyIncome: optionalNumericOrNull,
        monthlyExpenses: optionalNumericOrNull,
        monthlyRetirementExpenses: optionalNumericOrNull,
        monthlySavingsRate: optionalNumericOrNull,
        monthlyRetirementContribution: optionalNumericOrNull,
        currentRetirementSavings: optionalNumericOrNull,
        expectedAnnualReturn: optionalNumericOrNull,
        withdrawalRate: optionalNumericOrNull,
        inflationRate: optionalNumericOrNull,
        estimatedHealthcareCost: optionalNumericOrNull,
        medicareEligibilityAge: optionalIntOrNull,
        effectiveTaxRate: optionalNumericOrNull,
        hasRothAccounts: z.boolean().optional(),
        longTermCareCost: optionalNumericOrNull,
        longTermCareStartAge: optionalIntOrNull,
        legacyGoalAmount: optionalNumericOrNull,
      });
      const input = inputSchema.parse(req.body);
      const form = await storage.upsertIntakeForm(req.user.claims.sub, input);
      res.status(201).json(form);
    } catch (e: any) {
      res.status(400).json({ message: e.message });
    }
  });

  // ── ENHANCED Insights: Structured Recommendations ──────────────────────
  app.get("/api/insights/recommendations", isAuthenticated, requireTier("plus"), async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const [assets, debts, intake, portfolios] = await Promise.all([
        storage.getAssets(userId),
        storage.getDebts(userId),
        storage.getIntakeForm(userId),
        storage.getPortfolios(userId),
      ]);

      let portfolioValue = 0;
      const portfolioBreakdown: Record<string, number> = { "pre-tax": 0, "roth": 0, "taxable": 0 };
      const nwPortfolios = portfolios.filter((p) => p.includeInNetWorth);
      for (const p of nwPortfolios) {
        const holdings = await storage.getHoldings(p.id);
        const pVal = holdings.reduce((sum, h) => sum + Number(h.shares) * Number(h.currentPrice), 0);
        portfolioValue += pVal;
        portfolioBreakdown[p.taxType || "pre-tax"] = (portfolioBreakdown[p.taxType || "pre-tax"] || 0) + pVal;
      }

      const recs = await buildStructuredRecommendations(intake, assets, debts, portfolioValue, portfolioBreakdown);
      res.json({ recommendations: recs, generatedAt: new Date().toISOString() });
    } catch (error) {
      console.error("[insights/recommendations]", error);
      res.status(500).json({ message: "Failed to generate recommendations" });
    }
  });

  // POST /api/insights/generate — full AI narrative report
  app.post(api.insights.generate.path, isAuthenticated, requireTier("plus"), async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const [assets, debts, subs, intake, portfolios] = await Promise.all([
        storage.getAssets(userId),
        storage.getDebts(userId),
        storage.getSubscriptions(userId),
        storage.getIntakeForm(userId),
        storage.getPortfolios(userId),
      ]);

      let portfolioValue = 0;
      const portfolioBreakdown: Record<string, number> = { "pre-tax": 0, "roth": 0, "taxable": 0 };
      const nwPortfolios = portfolios.filter((p) => p.includeInNetWorth);
      for (const p of nwPortfolios) {
        const holdings = await storage.getHoldings(p.id);
        const pVal = holdings.reduce((sum, h) => sum + Number(h.shares) * Number(h.currentPrice), 0);
        portfolioValue += pVal;
        portfolioBreakdown[p.taxType || "pre-tax"] = (portfolioBreakdown[p.taxType || "pre-tax"] || 0) + pVal;
      }

      const currentAge = Number(intake?.age || 30);
      const targetAge = Number(intake?.targetRetirementAge || 65);
      const yearsToRetire = Math.max(0, targetAge - currentAge);
      const annualReturn = Number(intake?.expectedAnnualReturn || 7) / 100;
      const monthlyContrib = Number(intake?.monthlyRetirementContribution || 0);
      const currentSavings = Number(intake?.currentRetirementSavings || 0);
      const withdrawalRate = Number(intake?.withdrawalRate || 4) / 100;
      const inflationRate = Number(intake?.inflationRate || 3) / 100;
      const effectiveTaxRate = Number(intake?.effectiveTaxRate || 15) / 100;
      const ssAmount = Number(intake?.socialSecurityAmount || 0);
      const ssStartAge = intake?.socialSecurityStartAge
        ? Number(intake.socialSecurityStartAge)
        : currentAge + Number(intake?.yearsUntilSocialSecurity || 10);
      const monthlyRetirementExpenses = Number(intake?.monthlyRetirementExpenses || 0) || Number(intake?.monthlyExpenses || 0);
      const healthcareCost = Number(intake?.estimatedHealthcareCost || 0);
      const medicareAge = Number(intake?.medicareEligibilityAge || 65);
      const legacyGoal = Number(intake?.legacyGoalAmount || 0);

      const projectedNestEgg = projectNestEgg({ currentSavings, portfolioValue, monthlyContrib, annualReturn, yearsToRetire });
      const inflatedExpenses = monthlyRetirementExpenses * Math.pow(1 + inflationRate, yearsToRetire);
      const healthcareAtRetirement = targetAge < medicareAge ? healthcareCost : 0;
      const adjustedExpenses = inflatedExpenses + healthcareAtRetirement;
      const ssAtRetirement = targetAge >= ssStartAge ? ssAmount : 0;

      // Retirement Cash Buffer — part of the withdrawable nest egg (mirrors Dashboard.tsx)
      const cashBuffer = Number(intake?.monthlySavingsRate || 0);

      const totalCapitalAtRetirement = projectedNestEgg + cashBuffer;

      const totalWithdrawable = currentSavings + portfolioValue + cashBuffer;
      const preTaxFrac = totalWithdrawable > 0 ? (currentSavings + (portfolioBreakdown["pre-tax"] || 0)) / totalWithdrawable : 1;
      const rothFrac = totalWithdrawable > 0 ? (portfolioBreakdown["roth"] || 0) / totalWithdrawable : 0;
      const taxableFrac = totalWithdrawable > 0 ? ((portfolioBreakdown["taxable"] || 0) + cashBuffer) / totalWithdrawable : 0;
      const monthlyGross = (totalCapitalAtRetirement * withdrawalRate) / 12;
      const monthlyWithdrawal = monthlyGross * preTaxFrac * (1 - effectiveTaxRate)
        + monthlyGross * taxableFrac * (1 - effectiveTaxRate * 0.5)
        + monthlyGross * rothFrac;
      const totalRetirementIncome = monthlyWithdrawal + ssAtRetirement;
      const coverageRatio = adjustedExpenses > 0 ? (totalRetirementIncome / adjustedExpenses) : 1;

      const structuredRecs = await buildStructuredRecommendations(intake, assets, debts, portfolioValue, portfolioBreakdown);
      const criticalCount = structuredRecs.filter(r => r.priority === "critical").length;
      const highCount = structuredRecs.filter(r => r.priority === "high").length;

      const prompt = `You are a retirement planning analysis tool providing an educational "Retirement Glidepath" overview. Frame ALL output as educational observations, NOT financial advice. Use phrases like "based on these numbers, one approach could be..." or "this profile suggests..." rather than "you should" or "I recommend". For informational and educational purposes only.

IMPORTANT: The retirement calculator has already projected the following numbers — your narrative MUST be consistent with these pre-computed values. Do NOT re-derive or contradict them.

## Pre-Computed Calculator Results (use these exact numbers)
- Projected Nest Egg at Retirement (investments + cash buffer): $${Math.round(totalCapitalAtRetirement).toLocaleString()}
- Projected Monthly After-Tax Withdrawal: $${Math.round(monthlyWithdrawal).toLocaleString()}/mo
- Social Security at Retirement Start: $${Math.round(ssAtRetirement).toLocaleString()}/mo
- Total Monthly Retirement Income: $${Math.round(totalRetirementIncome).toLocaleString()}/mo
- Inflation-Adjusted Monthly Expenses: $${Math.round(adjustedExpenses).toLocaleString()}/mo
- Income Coverage Ratio: ${Math.round(coverageRatio * 100)}%
- Pre-Tax Portfolio %: ${Math.round(preTaxFrac * 100)}%
- Roth Portfolio %: ${Math.round(rothFrac * 100)}%
- Priority Issues Detected: ${criticalCount} critical, ${highCount} high-priority

## Client Profile
- Current Age: ${currentAge} | Target Retirement Age: ${targetAge} | Years to Retirement: ${yearsToRetire}
- Spouse: Age ${intake?.spouseAge || "N/A"}
- Lifestyle Goal: ${intake?.retirementLifestyle || "comfortable"}
- Current Income: $${Number(intake?.currentIncome || 0).toLocaleString()} ${intake?.currentIncomeFrequency || "monthly"}${intake?.spouseCurrentIncome ? ` + Spouse $${Number(intake.spouseCurrentIncome).toLocaleString()} ${intake.spouseCurrentIncomeFrequency || "monthly"}` : ""}
- Monthly Retirement Contribution: $${monthlyContrib.toLocaleString()}/mo
- Current Retirement Savings: $${currentSavings.toLocaleString()}
- Portfolio Value (net worth portfolios): $${Math.round(portfolioValue).toLocaleString()} (Pre-tax: $${Math.round(portfolioBreakdown["pre-tax"] || 0).toLocaleString()}, Roth: $${Math.round(portfolioBreakdown["roth"] || 0).toLocaleString()}, Taxable: $${Math.round(portfolioBreakdown["taxable"] || 0).toLocaleString()})
- Expected Annual Return: ${(annualReturn * 100).toFixed(1)}% | Withdrawal Rate: ${(withdrawalRate * 100).toFixed(1)}%
- SS Starts at Age ${ssStartAge} ($${ssAmount.toLocaleString()}/mo) | Spouse SS: Age ${intake?.spouseSocialSecurityStartAge || "N/A"} ($${Number(intake?.spouseSocialSecurityAmount || 0).toLocaleString()}/mo)
- Monthly Expenses: $${Number(intake?.monthlyExpenses || 0).toLocaleString()} | Retirement Expenses: $${monthlyRetirementExpenses.toLocaleString()}
- Inflation: ${(inflationRate * 100).toFixed(1)}% | Effective Tax Rate: ${(effectiveTaxRate * 100).toFixed(0)}%${intake?.hasRothAccounts ? " (has Roth)" : ""}
- Healthcare (pre-Medicare): $${healthcareCost.toLocaleString()}/mo | Medicare at ${medicareAge}
- Long-Term Care: $${Number(intake?.longTermCareCost || 0).toLocaleString()}/mo from age ${intake?.longTermCareStartAge || 80}
- Legacy Goal: $${legacyGoal.toLocaleString()}
- Primary Goal: ${intake?.primaryGoal} | Risk Tolerance: ${intake?.riskTolerance}
- Cash Buffer: $${Number(intake?.monthlySavingsRate || 0).toLocaleString()} (lump sum liquidity reserve)
- Assets: ${assets.map(a => `${a.name}: $${a.value}`).join(", ") || "None listed"}
- Debts: ${debts.map(d => `${d.name}: $${d.amount} at ${d.interestRate}%`).join(", ") || "None listed"}
- Subscriptions: ${subs.map(s => `${s.name}: $${s.amount}/${s.billingCycle}`).join(", ") || "None listed"}

## Output Format
Provide a Retirement Glidepath Report with these sections using ## and ### markdown headers:
1. ## Executive Summary (3-4 sentences using the exact pre-computed numbers above)
2. ## Retirement Income Analysis (income vs. expenses breakdown, coverage ratio analysis)
3. ## Key Planning Priorities (address the ${criticalCount + highCount} critical/high-priority items detected)
4. ## Portfolio & Tax Strategy (pre-tax vs Roth mix, withdrawal sequencing, RMD planning if relevant)
5. ## Healthcare & Longevity Planning (pre-Medicare gap, LTC, inflation impact)
6. ## Your ${yearsToRetire}-Year Glidepath (year-by-year narrative of key milestones)
7. ## Next Steps (3-5 actionable educational observations, specific to this profile)

Be specific — reference actual dollar amounts from the pre-computed results. Use the client's ${(withdrawalRate * 100).toFixed(1)}% withdrawal rate throughout, never default to 4% if different.`;

      const aiResponse = await aiClient.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [{ role: "user", content: prompt }],
        temperature: 0.6,
        max_tokens: 2000,
      });

      res.json({ insights: aiResponse.choices[0]?.message?.content || "Could not generate insights." });
    } catch (error) {
      console.error("[insights/generate]", error);
      res.status(500).json({ message: "Failed to generate insights" });
    }
  });

  // ── Goals guidance (Plus+) ───────────────────────────────────────────────
  app.post("/api/goals/guidance", isAuthenticated, requireTier("plus"), async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const [assets, debts, subs, intake, portfolios] = await Promise.all([
        storage.getAssets(userId),
        storage.getDebts(userId),
        storage.getSubscriptions(userId),
        storage.getIntakeForm(userId),
        storage.getPortfolios(userId),
      ]);

      let portfolioValue = 0;
      const portfolioBreakdown: Record<string, number> = { "pre-tax": 0, "roth": 0, "taxable": 0 };
      const nwPortfolios = portfolios.filter(p => p.includeInNetWorth);
      for (const p of nwPortfolios) {
        const holdings = await storage.getHoldings(p.id);
        const pVal = holdings.reduce((sum, h) => sum + Number(h.shares) * Number(h.currentPrice), 0);
        portfolioValue += pVal;
        portfolioBreakdown[p.taxType || "pre-tax"] = (portfolioBreakdown[p.taxType || "pre-tax"] || 0) + pVal;
      }

      const totalAssets = assets.reduce((sum, a) => sum + Number(a.value || 0), 0);
      const totalDebts = debts.reduce((sum, d) => sum + Number(d.amount || 0), 0);
      // Retirement Cash Buffer — a liquid asset, counted in both net worth and the withdrawable nest egg (mirrors Dashboard.tsx)
      const cashBuffer = Number(intake?.monthlySavingsRate || 0);
      const netWorth = totalAssets + Number(intake?.primaryHomeValue || 0) + Number(intake?.currentRetirementSavings || 0) + portfolioValue + cashBuffer - totalDebts;
      const monthlyExpenses = Number(intake?.monthlyExpenses || 0);
      const withdrawalRate = Number(intake?.withdrawalRate || 4) / 100;
      const annualReturn = Number(intake?.expectedAnnualReturn || 7) / 100;
      const yearsToRetire = Math.max(0, Number(intake?.targetRetirementAge || 65) - Number(intake?.age || 30));
      const projectedNestEgg = projectNestEgg({
        currentSavings: Number(intake?.currentRetirementSavings || 0),
        portfolioValue,
        monthlyContrib: Number(intake?.monthlyRetirementContribution || 0),
        annualReturn,
        yearsToRetire,
      });
      const totalCapitalAtRetirement = projectedNestEgg + cashBuffer;
      const monthlyWithdrawal = (totalCapitalAtRetirement * withdrawalRate) / 12;
      const ssAmount = Number(intake?.socialSecurityAmount || 0);
      const totalMonthlyIncome = monthlyWithdrawal + ssAmount;
      const readinessScore = monthlyExpenses > 0 ? Math.min(100, Math.round((totalMonthlyIncome / monthlyExpenses) * 100)) : 50;

      const prompt = `You are a retirement planning analysis tool. Based on this client profile, provide exactly 4 specific observations about their "${intake?.primaryGoal || "retirement"}" goal. Frame each as educational insight (e.g., "This profile suggests...", "Based on these numbers...", "One consideration is..."). NOT financial advice.

Client Profile:
- Age: ${intake?.age || "Unknown"}, Spouse: ${intake?.spouseAge || "N/A"} | Target Retirement: ${intake?.targetRetirementAge || 65}
- Primary Goal: ${intake?.primaryGoal || "Not set"} | Risk: ${intake?.riskTolerance || "Medium"} | Lifestyle: ${intake?.retirementLifestyle || "comfortable"}
- Projected Nest Egg (investments + cash buffer): $${Math.round(totalCapitalAtRetirement).toLocaleString()} | Monthly Retirement Income: $${Math.round(totalMonthlyIncome).toLocaleString()}
- Readiness Score: ${readinessScore}% | Withdrawal Rate: ${(withdrawalRate * 100).toFixed(1)}%
- Net Worth: $${Math.round(netWorth).toLocaleString()} | Portfolio: Pre-Tax $${Math.round(portfolioBreakdown["pre-tax"] || 0).toLocaleString()}, Roth $${Math.round(portfolioBreakdown["roth"] || 0).toLocaleString()}
- Monthly Expenses: $${monthlyExpenses.toLocaleString()} | Healthcare (pre-Medicare): $${Number(intake?.estimatedHealthcareCost || 0).toLocaleString()}/mo
- LTC: $${Number(intake?.longTermCareCost || 0).toLocaleString()}/mo from age ${intake?.longTermCareStartAge || 80}
- Legacy Goal: $${Number(intake?.legacyGoalAmount || 0).toLocaleString()}
- SS at age ${intake?.socialSecurityStartAge || "N/A"}: $${Number(intake?.socialSecurityAmount || 0).toLocaleString()}/mo
- Debts: ${debts.map(d => `${d.name}: $${d.amount} at ${d.interestRate}%`).join(", ") || "None"}

Respond ONLY with a JSON array of exactly 4 strings. Each string: 2-3 sentences, educational framing, specific dollar amounts where relevant. No markdown, no other text.`;

      const aiResponse = await aiClient.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [{ role: "user", content: prompt }],
        temperature: 0.7,
      });

      const content = aiResponse.choices[0]?.message?.content || "[]";
      let recommendations: string[];
      try {
        recommendations = JSON.parse(content);
        if (!Array.isArray(recommendations)) throw new Error("Not an array");
      } catch {
        recommendations = content.split("\n").filter((line: string) => line.trim().length > 10).slice(0, 4);
      }
      res.json({ recommendations });
    } catch (error) {
      console.error("[goals/guidance]", error);
      res.status(500).json({ message: "Failed to generate guidance" });
    }
  });

  // ── Market Indexes ───────────────────────────────────────────────────────
  const MARKET_INDEXES = [
    { symbol: "^GSPC", name: "S&P 500" },
    { symbol: "^DJI",  name: "Dow Jones" },
    { symbol: "^IXIC", name: "Nasdaq" },
    { symbol: "^RUT",  name: "Russell 2000" },
    { symbol: "VT",    name: "Global Markets" },
    { symbol: "TLT",   name: "20+ Yr Treasury" },
  ];

  let indexCache: { data: any[]; ts: number } = { data: [], ts: 0 };

  app.get("/api/market-indexes", async (_req, res) => {
    try {
      if (Date.now() - indexCache.ts < 30_000 && indexCache.data.length > 0) {
        return res.json(indexCache.data);
      }
      const results: any[] = [];
      for (const idx of MARKET_INDEXES) {
        const quote = await getStockQuote(idx.symbol);
        if (quote) {
          results.push({
            symbol: idx.symbol,
            name: idx.name,
            price: quote.price,
            change: quote.change,
            changePercent: quote.changePercent,
          });
        }
        await new Promise((r) => setTimeout(r, 250));
      }
      indexCache = { data: results, ts: Date.now() };
      res.json(results);
    } catch (e) {
      console.error("[market-indexes] Error:", e);
      res.status(500).json({ message: "Failed to fetch market indexes" });
    }
  });

  // ── Portfolio Routes ─────────────────────────────────────────────────────
  async function verifyPortfolioOwnership(userId: string, portfolioId: number) {
    const portfolio = await storage.getPortfolioById(portfolioId);
    if (!portfolio || portfolio.userId !== userId) return null;
    return portfolio;
  }

  app.get(api.portfolios.list.path, isAuthenticated, async (req: any, res) => {
    const result = await storage.getPortfolios(req.user.claims.sub);
    res.json(result);
  });

  app.get("/api/portfolios/all-holdings", isAuthenticated, async (req: any, res) => {
    const holdings = await storage.getAllUserHoldings(req.user.claims.sub);
    res.json(holdings);
  });

  app.get("/api/portfolios/ticker-quotes", isAuthenticated, async (req: any, res) => {
    try {
      const holdings = await storage.getAllUserHoldings(req.user.claims.sub);
      const symbols = [...new Set(holdings.map(h => h.symbol.toUpperCase()))];
      const quotes: StockQuote[] = [];
      for (const symbol of symbols) {
        const quote = await getStockQuote(symbol);
        if (quote) quotes.push(quote);
      }
      res.json(quotes);
    } catch (e: any) {
      res.status(500).json({ message: e.message });
    }
  });

  app.get("/api/portfolios/asset-allocation", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const portfolios = await storage.getPortfolios(userId);
      const nwPortfolios = portfolios.filter(p => p.includeInNetWorth);
      const allHoldings: any[] = [];
      for (const p of nwPortfolios) {
        const holdings = await storage.getHoldings(p.id);
        allHoldings.push(...holdings);
      }
      if (allHoldings.length === 0) return res.json([]);
      const allocation = await computeAssetAllocation(allHoldings);
      res.json(allocation);
    } catch (e: any) {
      res.status(500).json({ message: e.message });
    }
  });

  app.post(api.portfolios.create.path, isAuthenticated, enforceFreePortfolioLimit, async (req: any, res) => {
    try {
      const input = api.portfolios.create.input.parse(req.body);
      const portfolio = await storage.createPortfolio(req.user.claims.sub, input);
      res.status(201).json(portfolio);
    } catch (e: any) {
      res.status(400).json({ message: e.message });
    }
  });

  app.patch(api.portfolios.update.path, isAuthenticated, async (req: any, res) => {
    try {
      const id = Number(req.params.id);
      const portfolio = await verifyPortfolioOwnership(req.user.claims.sub, id);
      if (!portfolio) return res.status(404).json({ message: "Portfolio not found" });
      const { name, includeInNetWorth, taxType } = req.body;
      const updated = await storage.updatePortfolio(id, { name, includeInNetWorth, taxType });
      res.json(updated);
    } catch (e: any) {
      res.status(400).json({ message: e.message });
    }
  });

  app.delete(api.portfolios.delete.path, isAuthenticated, async (req: any, res) => {
    try {
      const id = Number(req.params.id);
      const portfolio = await verifyPortfolioOwnership(req.user.claims.sub, id);
      if (!portfolio) return res.status(404).json({ message: "Portfolio not found" });
      await storage.deletePortfolio(id);
      res.status(204).send();
    } catch (e: any) {
      res.status(400).json({ message: e.message });
    }
  });

  app.get(api.portfolios.holdings.path, isAuthenticated, async (req: any, res) => {
    try {
      const portfolioId = Number(req.params.id);
      const portfolio = await verifyPortfolioOwnership(req.user.claims.sub, portfolioId);
      if (!portfolio) return res.status(404).json({ message: "Portfolio not found" });
      const holdings = await storage.getHoldings(portfolioId);
      res.json(holdings);
    } catch (e: any) {
      res.status(400).json({ message: e.message });
    }
  });

  app.post(api.portfolios.addHolding.path, isAuthenticated, enforceFreeHoldingsLimit, async (req: any, res) => {
    try {
      const portfolioId = Number(req.params.id);
      const portfolio = await verifyPortfolioOwnership(req.user.claims.sub, portfolioId);
      if (!portfolio) return res.status(404).json({ message: "Portfolio not found" });
      const input = api.portfolios.addHolding.input.omit({ portfolioId: true }).parse(req.body);
      const holding = await storage.addHolding({ ...input, portfolioId });
      const price = await getStockPrice(input.symbol);
      if (price !== null) await storage.updateHoldingPrice(holding.id, price.toFixed(2));
      const updated = await storage.getHoldingById(holding.id);
      res.status(201).json(updated);
    } catch (e: any) {
      res.status(400).json({ message: e.message });
    }
  });

  app.patch(api.holdings.update.path, isAuthenticated, async (req: any, res) => {
    try {
      const id = Number(req.params.id);
      const holding = await storage.getHoldingById(id);
      if (!holding) return res.status(404).json({ message: "Holding not found" });
      const portfolio = await storage.getPortfolioById(holding.portfolioId);
      if (!portfolio || portfolio.userId !== req.user.claims.sub) return res.status(403).json({ message: "Forbidden" });
      const { shares, costBasis, symbol } = req.body;
      if (shares !== undefined && (isNaN(Number(shares)) || Number(shares) <= 0)) return res.status(400).json({ message: "Shares must be a positive number" });
      if (costBasis !== undefined && (isNaN(Number(costBasis)) || Number(costBasis) < 0)) return res.status(400).json({ message: "Cost basis must be a non-negative number" });
      if (symbol !== undefined && typeof symbol === "string" && symbol.trim().length === 0) return res.status(400).json({ message: "Symbol cannot be empty" });
      const updated = await storage.updateHolding(id, { shares, costBasis, symbol });
      res.json(updated);
    } catch (e: any) {
      res.status(400).json({ message: e.message });
    }
  });

  app.delete(api.holdings.delete.path, isAuthenticated, async (req: any, res) => {
    try {
      const id = Number(req.params.id);
      const holding = await storage.getHoldingById(id);
      if (!holding) return res.status(404).json({ message: "Holding not found" });
      const portfolio = await storage.getPortfolioById(holding.portfolioId);
      if (!portfolio || portfolio.userId !== req.user.claims.sub) return res.status(403).json({ message: "Forbidden" });
      await storage.deleteHolding(id);
      res.status(204).send();
    } catch (e: any) {
      res.status(400).json({ message: e.message });
    }
  });

  app.post(api.portfolios.refreshPrices.path, isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const userPortfolios = await storage.getPortfolios(userId);
      let updated = 0;
      for (const p of userPortfolios) {
        const holdings = await storage.getHoldings(p.id);
        for (const h of holdings) {
          const price = await getStockPrice(h.symbol);
          if (price !== null) { await storage.updateHoldingPrice(h.id, price.toFixed(2)); updated++; }
        }
      }
      res.json({ updated });
    } catch (e: any) {
      res.status(500).json({ message: e.message });
    }
  });

  app.post("/api/portfolios/:id/analyze", isAuthenticated, requireTier("plus"), async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const portfolioId = Number(req.params.id);
      const portfolio = await verifyPortfolioOwnership(userId, portfolioId);
      if (!portfolio) return res.status(404).json({ message: "Portfolio not found" });
      const holdings = await storage.getHoldings(portfolioId);
      if (holdings.length === 0) return res.status(400).json({ message: "Portfolio has no holdings to analyze" });
      const composition = await computeAssetAllocation(holdings);
      const intake = await storage.getIntakeForm(userId);
      const holdingsSummary = holdings.map((h: any) => {
        const value = Number(h.shares) * Number(h.currentPrice);
        const cost = Number(h.shares) * Number(h.costBasis);
        const gain = value - cost;
        const gainPct = cost > 0 ? ((gain / cost) * 100).toFixed(1) : "0";
        return `${h.symbol}: ${Number(h.shares).toFixed(2)} shares @ $${Number(h.currentPrice).toFixed(2)} (cost $${Number(h.costBasis).toFixed(2)}, gain ${gain >= 0 ? "+" : ""}${gainPct}%)`;
      }).join("\n");
      const totalValue = holdings.reduce((sum: number, h: any) => sum + Number(h.shares) * Number(h.currentPrice), 0);
      const sectorSummary = composition.map((s: any) => `${s.name}: $${s.value.toLocaleString()} (${((s.value / totalValue) * 100).toFixed(1)}%)`).join("\n");
      const currentAge = Number(intake?.age || 30);
      const retirementAge = Number(intake?.targetRetirementAge || 65);
      const yearsToRetirement = Math.max(0, retirementAge - currentAge);
      let targetStocks: number, targetBonds: number, phase: string, phaseGuidance: string;
      if (yearsToRetirement <= 0) { targetStocks = 40; targetBonds = 60; phase = "In Retirement"; phaseGuidance = "Capital preservation and income generation are the top priorities. A conservative 40/60 allocation protects against sequence-of-returns risk."; }
      else if (yearsToRetirement <= 2) { targetStocks = 50; targetBonds = 50; phase = "Near Retirement (0-2 years)"; phaseGuidance = "Shift toward 50/50 to reduce volatility. Begin building a 1-2 year cash reserve for withdrawals."; }
      else if (yearsToRetirement <= 5) { targetStocks = 60; targetBonds = 40; phase = "Approaching Retirement (3-5 years)"; phaseGuidance = "60/40 begins the transition toward capital preservation while maintaining growth."; }
      else if (yearsToRetirement <= 10) { targetStocks = 70; targetBonds = 30; phase = "Mid-Career (6-10 years)"; phaseGuidance = "70/30 balances growth with stability. Start reducing concentrated positions."; }
      else if (yearsToRetirement <= 20) { targetStocks = 80; targetBonds = 20; phase = "Growth Phase (11-20 years)"; phaseGuidance = "80/20 growth allocation — maximize returns through low-cost index funds."; }
      else { targetStocks = 90; targetBonds = 10; phase = "Early Career (20+ years)"; phaseGuidance = "90/10 aggressive allocation maximizes long-term compounding."; }
      const allocationLabel = `${targetStocks}/${targetBonds}`;
      const prompt = `You are a portfolio analysis tool evaluating holdings for retirement readiness. Frame all output as educational observations, NOT financial advice. Use language like "This portfolio appears to...", "Based on this allocation...", "One consideration might be...".

PORTFOLIO HOLDINGS:\n${holdingsSummary}
Total Value: $${totalValue.toLocaleString()}
SECTOR ALLOCATION:\n${sectorSummary}
INVESTOR: Age ${currentAge} | Retiring at ${retirementAge} | ${yearsToRetirement} years away | ${phase}
Risk: ${intake?.riskTolerance || "Medium"} | Withdrawal Rate: ${intake?.withdrawalRate || 4}% | Portfolio Tax Type: ${portfolio.taxType || "pre-tax"}
TARGET: ${allocationLabel} stocks/bonds — ${phaseGuidance}

Respond ONLY with a valid JSON object (no markdown, no explanation):
{
  "riskScore": <1-100>,
  "grade": "<A+ through F>",
  "gradeReason": "<one sentence referencing the retirement timeline>",
  "targetComparison": "<2-3 sentences comparing to ${allocationLabel} target for ${phase}>",
  "marketConditionNote": "<2-3 sentences on positioning for ${phase}>",
  "recommendations": ["<obs 1>","<obs 2>","<obs 3>","<obs 4>"]
}`;
      const response = await aiClient.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [{ role: "user", content: prompt }],
        temperature: 0.6,
      });
      const content = response.choices[0]?.message?.content || "{}";
      let analysis;
      try {
        const cleaned = content.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
        analysis = JSON.parse(cleaned);
      } catch {
        analysis = { riskScore: 50, grade: "N/A", gradeReason: "Analysis unavailable", targetComparison: content.slice(0, 200), marketConditionNote: "", recommendations: [] };
      }
      res.json(analysis);
    } catch (e: any) {
      console.error("[portfolios/analyze]", e);
      res.status(500).json({ message: "Failed to analyze portfolio" });
    }
  });

  // ── T009: PDF Report Export (Plus+) ──────────────────────────────────────
  app.get("/api/report/pdf", isAuthenticated, requireTier("plus"), async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const [assetsData, debtsData, subsData, intakeData, portfoliosList, userData] = await Promise.all([
        storage.getAssets(userId),
        storage.getDebts(userId),
        storage.getSubscriptions(userId),
        storage.getIntakeForm(userId),
        storage.getPortfolios(userId),
        authStorage.getUser(userId),
      ]);

      const portfoliosWithHoldings = await Promise.all(
        portfoliosList.map(async (p) => {
          const holdings = await storage.getHoldings(p.id);
          return { ...p, holdings };
        })
      );

      const payload = JSON.stringify({
        intake: intakeData,
        assets: assetsData,
        debts: debtsData,
        subscriptions: subsData,
        portfolios: portfoliosWithHoldings,
        user: userData ? { firstName: (userData as any).firstName, lastName: (userData as any).lastName } : {},
      });

      const { spawn } = await import("child_process");
      const pathMod = await import("path");
      const scriptPath = pathMod.join(process.cwd(), "server", "generate_report.py");

      const py = spawn("python3", [scriptPath], { stdio: ["pipe", "pipe", "pipe"] });
      const chunks: Buffer[] = [];
      const errChunks: Buffer[] = [];

      py.stdout.on("data", (d: Buffer) => chunks.push(d));
      py.stderr.on("data", (d: Buffer) => errChunks.push(d));
      py.stdin.write(payload);
      py.stdin.end();

      await new Promise<void>((resolve, reject) => {
        py.on("close", (code: number) => {
          if (code === 0) resolve();
          else reject(new Error(errChunks.map((b: Buffer) => b.toString()).join("")));
        });
      });

      const pdfBuffer = Buffer.concat(chunks);
      const firstName = (userData as any)?.firstName || "Member";
      const fn = `GlidePathway-Report-${firstName}-${new Date().toISOString().slice(0, 10)}.pdf`;
      res.setHeader("Content-Type", "application/pdf");
      res.setHeader("Content-Disposition", `attachment; filename="${fn}"`);
      res.setHeader("Content-Length", pdfBuffer.length);
      res.send(pdfBuffer);
    } catch (error: any) {
      console.error("[report/pdf]", error);
      res.status(500).json({ message: "Failed to generate PDF report", detail: error.message });
    }
  });

  // ── Assets ───────────────────────────────────────────────────────────────
  app.get(api.assets.list.path, isAuthenticated, async (req: any, res) => {
    res.json(await storage.getAssets(req.user.claims.sub));
  });
  app.post(api.assets.create.path, isAuthenticated, async (req: any, res) => {
    try {
      const input = api.assets.create.input.parse(req.body);
      res.status(201).json(await storage.createAsset(req.user.claims.sub, input));
    } catch (e: any) { res.status(400).json({ message: e.message }); }
  });
  app.patch(api.assets.update.path, isAuthenticated, async (req: any, res) => {
    try {
      const id = Number(req.params.id);
      const input = api.assets.update.input.parse(req.body);
      const updated = await storage.updateAsset(req.user.claims.sub, id, input);
      if (!updated) return res.status(404).json({ message: "Asset not found" });
      res.json(updated);
    } catch (e: any) { res.status(400).json({ message: e.message }); }
  });
  app.delete(api.assets.delete.path, isAuthenticated, async (req: any, res) => {
    try {
      const id = Number(req.params.id);
      const existing = await storage.getAssetById(id);
      if (!existing || existing.userId !== req.user.claims.sub) return res.status(404).json({ message: "Asset not found" });
      await storage.deleteAsset(id);
      res.status(204).send();
    } catch (e: any) { res.status(400).json({ message: e.message }); }
  });

  // ── Debts ────────────────────────────────────────────────────────────────
  app.get(api.debts.list.path, isAuthenticated, async (req: any, res) => {
    res.json(await storage.getDebts(req.user.claims.sub));
  });
  app.post(api.debts.create.path, isAuthenticated, async (req: any, res) => {
    try {
      const input = api.debts.create.input.parse(req.body);
      res.status(201).json(await storage.createDebt(req.user.claims.sub, input));
    } catch (e: any) { res.status(400).json({ message: e.message }); }
  });
  app.patch(api.debts.update.path, isAuthenticated, async (req: any, res) => {
    try {
      const id = Number(req.params.id);
      const input = api.debts.update.input.parse(req.body);
      const updated = await storage.updateDebt(req.user.claims.sub, id, input);
      if (!updated) return res.status(404).json({ message: "Debt not found" });
      res.json(updated);
    } catch (e: any) { res.status(400).json({ message: e.message }); }
  });
  app.delete(api.debts.delete.path, isAuthenticated, async (req: any, res) => {
    try {
      const id = Number(req.params.id);
      const existing = await storage.getDebtById(id);
      if (!existing || existing.userId !== req.user.claims.sub) return res.status(404).json({ message: "Debt not found" });
      await storage.deleteDebt(id);
      res.status(204).send();
    } catch (e: any) { res.status(400).json({ message: e.message }); }
  });

  // ── Subscriptions ────────────────────────────────────────────────────────
  app.get(api.subscriptions.list.path, isAuthenticated, async (req: any, res) => {
    res.json(await storage.getSubscriptions(req.user.claims.sub));
  });
  app.post(api.subscriptions.create.path, isAuthenticated, async (req: any, res) => {
    try {
      const input = api.subscriptions.create.input.parse(req.body);
      res.status(201).json(await storage.createSubscription(req.user.claims.sub, input));
    } catch (e: any) { res.status(400).json({ message: e.message }); }
  });
  app.delete(api.subscriptions.delete.path, isAuthenticated, async (req: any, res) => {
    try {
      const id = Number(req.params.id);
      const existing = await storage.getSubscriptionById(id);
      if (!existing || existing.userId !== req.user.claims.sub) return res.status(404).json({ message: "Subscription not found" });
      await storage.deleteSubscription(id);
      res.status(204).send();
    } catch (e: any) { res.status(400).json({ message: e.message }); }
  });

  // ═══════════════════════════════════════════════════════════════════════
  // Watchlist & Signals — ADMIN ONLY for now (see server/admin.ts)
  // Rule-based technical monitoring. Educational signals, not financial advice
  // or investment recommendations, and this never places trades.
  // ═══════════════════════════════════════════════════════════════════════

  function toSettingsWithDefaults(row: any) {
    if (!row) return DEFAULT_SIGNAL_SETTINGS;
    return {
      smaShortPeriod: row.smaShortPeriod ?? DEFAULT_SIGNAL_SETTINGS.smaShortPeriod,
      smaLongPeriod: row.smaLongPeriod ?? DEFAULT_SIGNAL_SETTINGS.smaLongPeriod,
      rsiPeriod: row.rsiPeriod ?? DEFAULT_SIGNAL_SETTINGS.rsiPeriod,
      rsiOverbought: row.rsiOverbought ?? DEFAULT_SIGNAL_SETTINGS.rsiOverbought,
      rsiOversold: row.rsiOversold ?? DEFAULT_SIGNAL_SETTINGS.rsiOversold,
      trimGainPct: row.trimGainPct ?? DEFAULT_SIGNAL_SETTINGS.trimGainPct,
      stopLossPct: row.stopLossPct ?? DEFAULT_SIGNAL_SETTINGS.stopLossPct,
      emailNotifications: row.emailNotifications ?? DEFAULT_SIGNAL_SETTINGS.emailNotifications,
      macdEnabled: row.macdEnabled ?? DEFAULT_SIGNAL_SETTINGS.macdEnabled,
      macdFastPeriod: row.macdFastPeriod ?? DEFAULT_SIGNAL_SETTINGS.macdFastPeriod,
      macdSlowPeriod: row.macdSlowPeriod ?? DEFAULT_SIGNAL_SETTINGS.macdSlowPeriod,
      macdSignalPeriod: row.macdSignalPeriod ?? DEFAULT_SIGNAL_SETTINGS.macdSignalPeriod,
      bollingerEnabled: row.bollingerEnabled ?? DEFAULT_SIGNAL_SETTINGS.bollingerEnabled,
      bollingerPeriod: row.bollingerPeriod ?? DEFAULT_SIGNAL_SETTINGS.bollingerPeriod,
      bollingerStdDev: row.bollingerStdDev ?? DEFAULT_SIGNAL_SETTINGS.bollingerStdDev,
      volumeConfirmationEnabled: row.volumeConfirmationEnabled ?? DEFAULT_SIGNAL_SETTINGS.volumeConfirmationEnabled,
      volumeSpikeMultiplier: row.volumeSpikeMultiplier ?? DEFAULT_SIGNAL_SETTINGS.volumeSpikeMultiplier,
      atrStopEnabled: row.atrStopEnabled ?? DEFAULT_SIGNAL_SETTINGS.atrStopEnabled,
      atrPeriod: row.atrPeriod ?? DEFAULT_SIGNAL_SETTINGS.atrPeriod,
      atrMultiplier: row.atrMultiplier ?? DEFAULT_SIGNAL_SETTINGS.atrMultiplier,
      adxFilterEnabled: row.adxFilterEnabled ?? DEFAULT_SIGNAL_SETTINGS.adxFilterEnabled,
      adxPeriod: row.adxPeriod ?? DEFAULT_SIGNAL_SETTINGS.adxPeriod,
      adxThreshold: row.adxThreshold ?? DEFAULT_SIGNAL_SETTINGS.adxThreshold,
    };
  }

  // ── Portfolio available cash ─────────────────────────────────────────────
  app.patch(api.portfolios.updateCash.path, isAuthenticated, requireSignalsAccess, async (req: any, res) => {
    try {
      const id = Number(req.params.id);
      const portfolio = await verifyPortfolioOwnership(req.user.claims.sub, id);
      if (!portfolio) return res.status(404).json({ message: "Portfolio not found" });
      const { availableCash } = req.body;
      if (availableCash === undefined || isNaN(Number(availableCash)) || Number(availableCash) < 0) {
        return res.status(400).json({ message: "availableCash must be a non-negative number" });
      }
      const updated = await storage.updatePortfolioCash(id, String(availableCash));
      res.json(updated);
    } catch (e: any) {
      res.status(400).json({ message: e.message });
    }
  });

  // ── Portfolio signal-monitoring assignment (which portfolios the Signals feature watches) ──
  app.patch(api.portfolios.updateMonitoring.path, isAuthenticated, requireSignalsAccess, async (req: any, res) => {
    try {
      const id = Number(req.params.id);
      const portfolio = await verifyPortfolioOwnership(req.user.claims.sub, id);
      if (!portfolio) return res.status(404).json({ message: "Portfolio not found" });
      const { monitorSignals } = req.body;
      if (typeof monitorSignals !== "boolean") {
        return res.status(400).json({ message: "monitorSignals must be a boolean" });
      }
      const updated = await storage.updatePortfolioMonitoring(id, monitorSignals);
      res.json(updated);
    } catch (e: any) {
      res.status(400).json({ message: e.message });
    }
  });

  // ── Watchlist CRUD ────────────────────────────────────────────────────────
  app.get(api.watchlist.list.path, isAuthenticated, requireSignalsAccess, async (req: any, res) => {
    res.json(await storage.getWatchlist(req.user.claims.sub));
  });
  app.post(api.watchlist.create.path, isAuthenticated, requireSignalsAccess, async (req: any, res) => {
    try {
      const tier = await getSignalsTier(req.fullUser);
      const limit = SIGNALS_TIER_LIMITS[tier].watchlistLimit;
      if (limit !== null) {
        const existing = await storage.getWatchlist(req.user.claims.sub);
        const activeCount = existing.filter((w) => w.active).length;
        if (activeCount >= limit) {
          return res.status(403).json({
            message: `Free accounts are limited to ${limit} watchlist symbols. Upgrade to Pro for unlimited watchlist tracking.`,
            limitReached: "watchlist",
            limit,
            current: activeCount,
            requiredTier: "pro",
            upgradeUrl: "/pricing",
          });
        }
      }
      const input = api.watchlist.create.input.parse({ ...req.body, symbol: String(req.body.symbol || "").toUpperCase() });
      const item = await storage.addWatchlistItem(req.user.claims.sub, input);
      res.status(201).json(item);
    } catch (e: any) {
      res.status(400).json({ message: e.message });
    }
  });
  app.patch(api.watchlist.update.path, isAuthenticated, requireSignalsAccess, async (req: any, res) => {
    try {
      const id = Number(req.params.id);
      const existing = await storage.getWatchlistItemById(id);
      if (!existing || existing.userId !== req.user.claims.sub) return res.status(404).json({ message: "Watchlist item not found" });
      const { symbol, targetBuyPrice, targetSellPrice, notes, active, portfolioId } = req.body;
      const data: any = {};
      if (symbol !== undefined) data.symbol = String(symbol).toUpperCase();
      if (targetBuyPrice !== undefined) data.targetBuyPrice = targetBuyPrice;
      if (targetSellPrice !== undefined) data.targetSellPrice = targetSellPrice;
      if (notes !== undefined) data.notes = notes;
      if (active !== undefined) data.active = active;
      if (portfolioId !== undefined) data.portfolioId = portfolioId;
      const updated = await storage.updateWatchlistItem(id, data);
      res.json(updated);
    } catch (e: any) {
      res.status(400).json({ message: e.message });
    }
  });
  app.delete(api.watchlist.delete.path, isAuthenticated, requireSignalsAccess, async (req: any, res) => {
    try {
      const id = Number(req.params.id);
      const existing = await storage.getWatchlistItemById(id);
      if (!existing || existing.userId !== req.user.claims.sub) return res.status(404).json({ message: "Watchlist item not found" });
      await storage.deleteWatchlistItem(id);
      res.status(204).send();
    } catch (e: any) {
      res.status(400).json({ message: e.message });
    }
  });

  // ── Signal settings (thresholds) ─────────────────────────────────────────
  app.get(api.signals.settings.path, isAuthenticated, requireSignalsAccess, async (req: any, res) => {
    const row = await storage.getSignalSettings(req.user.claims.sub);
    const tier = await getSignalsTier(req.fullUser);
    res.json({
      ...toSettingsWithDefaults(row),
      signalsTier: tier,
      watchlistLimit: SIGNALS_TIER_LIMITS[tier].watchlistLimit,
    });
  });
  app.patch(api.signals.updateSettings.path, isAuthenticated, requireSignalsAccess, async (req: any, res) => {
    try {
      const input = api.signals.updateSettings.input.parse(req.body);
      const updated = await storage.upsertSignalSettings(req.user.claims.sub, input);
      res.json(toSettingsWithDefaults(updated));
    } catch (e: any) {
      res.status(400).json({ message: e.message });
    }
  });

  // ── Recommendations (BUY candidates from the watchlist, ranked + cash-allocated) ──
  app.get(api.signals.recommendations.path, isAuthenticated, requireSignalsAccess, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const [watchlist, userPortfolios, settingsRow] = await Promise.all([
        storage.getWatchlist(userId),
        storage.getPortfolios(userId),
        storage.getSignalSettings(userId),
      ]);
      const tier = await getSignalsTier(req.fullUser);
      const settings = applyTierCaps(toSettingsWithDefaults(settingsRow), tier);
      const activeItems = watchlist.filter((w) => w.active);
      // Only portfolios explicitly assigned to be monitored contribute cash toward buy allocations.
      const monitoredPortfolios = userPortfolios.filter((p) => (p as any).monitorSignals);
      const totalAvailableCash = monitoredPortfolios.reduce((sum, p) => sum + Number((p as any).availableCash || 0), 0);

      const evaluated: Array<{ symbol: string; price: number; flags: any[]; indicators: any; targetBuyPrice: number | null }> = [];
      for (const item of activeItems) {
        const quote = await getStockQuote(item.symbol);
        if (!quote) continue;
        const bars = await getHistoricalBars(item.symbol);
        if (!bars) continue;
        const indicators = computeIndicators(bars, quote.price, settings);
        const targetBuyPrice = item.targetBuyPrice ? Number(item.targetBuyPrice) : null;
        const flags = evaluateCandidateSignals(indicators, settings, targetBuyPrice);
        evaluated.push({ symbol: item.symbol, price: quote.price, flags, indicators, targetBuyPrice });
      }

      const ranked = rankAndAllocate(evaluated, totalAvailableCash);
      res.json({
        availableCash: totalAvailableCash,
        monitoredPortfolioCount: monitoredPortfolios.length,
        signalsTier: tier,
        candidates: evaluated.map((e) => ({
          symbol: e.symbol,
          price: e.price,
          indicators: e.indicators,
          flags: e.flags,
          suggestedAllocation: ranked.find((r) => r.symbol === e.symbol)?.suggestedAllocation ?? 0,
        })),
        disclaimer: "Educational, rule-based technical signals only — not financial advice or a recommendation to buy any security. Verify independently before investing.",
      });
    } catch (e: any) {
      res.status(500).json({ message: e.message });
    }
  });

  // ── Holding signals (SELL/trim/stop-loss flags on what you already own) ──
  app.get(api.signals.holdingSignals.path, isAuthenticated, requireSignalsAccess, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const [userPortfolios, watchlist, settingsRow] = await Promise.all([
        storage.getPortfolios(userId),
        storage.getWatchlist(userId),
        storage.getSignalSettings(userId),
      ]);
      const tier = await getSignalsTier(req.fullUser);
      const settings = applyTierCaps(toSettingsWithDefaults(settingsRow), tier);
      const watchlistBySymbol = new Map(watchlist.map((w) => [w.symbol, w]));

      // Only scan holdings in portfolios the user has explicitly assigned to be monitored.
      const monitoredPortfolios = userPortfolios.filter((p) => (p as any).monitorSignals);

      const results: any[] = [];
      for (const p of monitoredPortfolios) {
        const holdings = await storage.getHoldings(p.id);
        for (const h of holdings) {
          const bars = await getHistoricalBars(h.symbol);
          const currentPrice = Number(h.currentPrice);
          if (!bars || !currentPrice) continue;
          const indicators = computeIndicators(bars, currentPrice, settings);
          const wl = watchlistBySymbol.get(h.symbol);
          const targetSellPrice = wl?.targetSellPrice ? Number(wl.targetSellPrice) : null;
          const flags = evaluateHoldingSignals(indicators, settings, Number(h.costBasis), targetSellPrice);
          results.push({
            holdingId: h.id,
            portfolioId: p.id,
            portfolioName: p.name,
            symbol: h.symbol,
            shares: Number(h.shares),
            costBasis: Number(h.costBasis),
            currentPrice,
            indicators,
            flags,
          });
        }
      }
      res.json({
        holdings: results,
        monitoredPortfolioCount: monitoredPortfolios.length,
        signalsTier: tier,
        disclaimer: "Educational, rule-based technical signals only — not financial advice or a recommendation to sell any security. Verify independently before acting.",
      });
    } catch (e: any) {
      res.status(500).json({ message: e.message });
    }
  });

  // ── Notification center ──────────────────────────────────────────────────
  app.get(api.signals.alerts.path, isAuthenticated, requireSignalsAccess, async (req: any, res) => {
    res.json(await storage.getSignalAlerts(req.user.claims.sub));
  });
  app.patch(api.signals.markAlertRead.path, isAuthenticated, requireSignalsAccess, async (req: any, res) => {
    try {
      const id = Number(req.params.id);
      await storage.markSignalAlertRead(id);
      res.json({ ok: true });
    } catch (e: any) {
      res.status(400).json({ message: e.message });
    }
  });
  app.post(api.signals.markAllAlertsRead.path, isAuthenticated, requireSignalsAccess, async (req: any, res) => {
    await storage.markAllSignalAlertsRead(req.user.claims.sub);
    res.json({ ok: true });
  });

  return httpServer;
}
