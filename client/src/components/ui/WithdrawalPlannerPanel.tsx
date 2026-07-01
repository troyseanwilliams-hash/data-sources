/**
 * T006 — Tax-Optimized Withdrawal Strategy Planner (Pro tier)
 *
 * Shows:
 *   1. Account bucket summary (pre-tax / Roth / taxable)
 *   2. Optimal withdrawal order rationale + strategy card
 *   3. 30-year stacked area — which bucket is drawn each year
 *   4. RMD schedule starting age 73
 *   5. Roth conversion opportunity window (pre-SS, low-income years)
 *   6. Tax bracket impact year-by-year table
 */

import { useMemo, useState } from "react";
import {
  AreaChart, Area, BarChart, Bar, LineChart, Line,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  ReferenceLine, Cell, Legend,
} from "recharts";
import { ChevronDown, ChevronUp, Landmark, ArrowRightLeft, Info, AlertTriangle } from "lucide-react";
import { useTheme } from "@/components/ThemeProvider";

// ─── Types ────────────────────────────────────────────────────────────────────

interface WithdrawalPlannerProps {
  intake: any;
  portfolioValuePreTax: number;
  portfolioValueRoth: number;
  portfolioValueTaxable: number;
  retirementSavings: number;   // currentRetirementSavings (always pre-tax)
}

// ─── 2024 Federal Tax Brackets (MFJ — conservative, use for illustration) ────

const BRACKETS_MFJ = [
  { rate: 0.10, upTo: 23_200 },
  { rate: 0.12, upTo: 94_300 },
  { rate: 0.22, upTo: 201_050 },
  { rate: 0.24, upTo: 383_900 },
  { rate: 0.32, upTo: 487_450 },
  { rate: 0.35, upTo: 731_200 },
  { rate: 0.37, upTo: Infinity },
];

function marginalRate(taxableIncome: number): number {
  for (const b of BRACKETS_MFJ) {
    if (taxableIncome <= b.upTo) return b.rate;
  }
  return 0.37;
}

function effectiveRate(taxableIncome: number): number {
  if (taxableIncome <= 0) return 0;
  let tax = 0;
  let prev = 0;
  for (const b of BRACKETS_MFJ) {
    const chunk = Math.min(taxableIncome, b.upTo) - prev;
    if (chunk <= 0) break;
    tax += chunk * b.rate;
    prev = b.upTo;
  }
  return tax / taxableIncome;
}

// ─── RMD divisors (IRS Uniform Lifetime Table 2022) ─────────────────────────

const RMD_DIVISORS: Record<number, number> = {
  73: 26.5, 74: 25.5, 75: 24.6, 76: 23.7, 77: 22.9, 78: 22.0,
  79: 21.1, 80: 20.2, 81: 19.4, 82: 18.5, 83: 17.7, 84: 16.8,
  85: 16.0, 86: 15.2, 87: 14.4, 88: 13.7, 89: 12.9, 90: 12.2,
};

function rmdDivisor(age: number): number | null {
  if (age < 73) return null;
  return RMD_DIVISORS[age] ?? 10.0; // fallback for 90+
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function fmt(n: number) { return `$${Math.abs(Math.round(n)).toLocaleString()}`; }
function fmtK(n: number) {
  if (Math.abs(n) >= 1_000_000) return `$${(n / 1_000_000).toFixed(1)}M`;
  if (Math.abs(n) >= 1_000) return `$${(n / 1_000).toFixed(0)}k`;
  return `$${Math.round(n)}`;
}
function pct(n: number) { return `${(n * 100).toFixed(1)}%`; }

// ─── Section header ───────────────────────────────────────────────────────────

function SectionHeader({ title, subtitle, icon, open, onToggle }: {
  title: string; subtitle: string; icon: React.ReactNode;
  open: boolean; onToggle: () => void;
}) {
  return (
    <button
      onClick={onToggle}
      className="w-full flex items-center justify-between p-4 rounded-xl bg-muted/40 hover:bg-muted/60 transition-colors text-left"
    >
      <div className="flex items-center gap-3">
        <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center text-primary shrink-0">{icon}</div>
        <div>
          <p className="font-display font-bold text-base text-foreground">{title}</p>
          <p className="text-xs text-muted-foreground">{subtitle}</p>
        </div>
      </div>
      {open ? <ChevronUp size={18} className="text-muted-foreground" /> : <ChevronDown size={18} className="text-muted-foreground" />}
    </button>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

export function WithdrawalPlannerPanel({
  intake,
  portfolioValuePreTax,
  portfolioValueRoth,
  portfolioValueTaxable,
  retirementSavings,
}: WithdrawalPlannerProps) {
  const { theme } = useTheme();
  const isDark = theme === "dark";

  const [stratOpen, setStratOpen] = useState(true);
  const [rmdOpen, setRmdOpen]   = useState(false);
  const [rothOpen, setRothOpen] = useState(false);
  const [tableOpen, setTableOpen] = useState(false);

  // ── Core inputs ─────────────────────────────────────────────────────────
  const currentAge    = Number(intake?.age || 45);
  const retireAge     = Number(intake?.targetRetirementAge || 65);
  const annualReturn  = Number(intake?.expectedAnnualReturn || 7) / 100;
  const inflationRate = Number(intake?.inflationRate || 3) / 100;
  const userTaxRate   = Number(intake?.effectiveTaxRate || 15) / 100;
  const withdrawalPct = Number(intake?.withdrawalRate || 4) / 100;
  const monthlyExp    = Number(intake?.monthlyRetirementExpenses || intake?.monthlyExpenses || 4000);
  const annualExp     = monthlyExp * 12;
  const yourSS        = Number(intake?.socialSecurityAmount || 0);
  const spouseSS      = Number(intake?.spouseSocialSecurityAmount || 0);
  const ssStartAge    = intake?.socialSecurityStartAge
    ? Number(intake.socialSecurityStartAge)
    : currentAge + Number(intake?.yearsUntilSocialSecurity || 10);
  const legacyGoal    = Number(intake?.legacyGoalAmount || 0);

  // Account buckets (current values; project to retirement)
  const yearsToRetire = Math.max(0, retireAge - currentAge);
  const monthlyContrib = Number(intake?.monthlyRetirementContribution || 0);

  // Project each bucket to retirement
  const project = (v: number) => {
    let b = v;
    for (let y = 0; y < yearsToRetire; y++) b = b * (1 + annualReturn) + (monthlyContrib * 12) / 3;
    return Math.max(0, b);
  };
  // Retirement Cash Buffer — liquid cash reserve, taxable-equivalent (same treatment as
  // Dashboard.tsx's taxableBase / MonteCarloPanel & WhatIfPanel's startBalance)
  const cashBuffer = Number(intake?.monthlySavingsRate || 0);
  const preTaxAtRetire  = project(retirementSavings + portfolioValuePreTax);
  const rothAtRetire    = project(portfolioValueRoth);
  const taxableAtRetire = project(portfolioValueTaxable + cashBuffer);
  const totalAtRetire   = preTaxAtRetire + rothAtRetire + taxableAtRetire;

  const hasTaxable = taxableAtRetire > 0;
  const hasRoth    = rothAtRetire > 0;

  // ── Withdrawal order strategy ────────────────────────────────────────────
  // Optimal order: taxable → pre-tax (up to bracket top) → Roth for remainder
  // If no taxable: pre-tax to fill 12% bracket, Roth above
  const standardDeduction = 29_200; // 2024 MFJ
  const annualSSIncome    = (yourSS + spouseSS) * 12;
  const taxableSSIncome   = annualSSIncome * 0.85; // 85% inclusion
  const incomeFromTaxable  = hasTaxable ? Math.min(taxableAtRetire * 0.05, annualExp * 0.3) : 0;
  const netExpenses        = Math.max(0, annualExp - annualSSIncome);
  const preTaxFillRoom     = Math.max(0, 94_300 - standardDeduction - taxableSSIncome - incomeFromTaxable); // fill to top of 12% bracket
  const preTaxDraw         = Math.min(preTaxAtRetire * withdrawalPct, preTaxFillRoom, netExpenses);
  const rothDraw           = Math.max(0, netExpenses - preTaxDraw - incomeFromTaxable);

  // ── 30-year withdrawal schedule ─────────────────────────────────────────
  const scheduleData = useMemo(() => {
    let preTax  = preTaxAtRetire;
    let roth    = rothAtRetire;
    let taxable = taxableAtRetire;
    const rows: Array<{
      age: number;
      preTax: number; roth: number; taxable: number;
      rmd: number; rothConversion: number; taxPaid: number;
      marginal: number; netIncome: number;
    }> = [];

    for (let yr = 0; yr <= 30; yr++) {
      const age = retireAge + yr;
      const inflMult   = Math.pow(1 + inflationRate, yr);
      const expYear    = annualExp * inflMult;
      const ssYear     = age >= ssStartAge ? annualSSIncome : 0;
      const needed     = Math.max(0, expYear - ssYear);
      const div        = rmdDivisor(age);

      // RMD
      let rmd = 0;
      if (div !== null && preTax > 0) {
        rmd = Math.round(preTax / div);
        preTax = Math.max(0, preTax - rmd);
      }

      // Draw from taxable first (long-term cap gains)
      const fromTaxable = Math.min(taxable, needed * 0.4);
      taxable = Math.max(0, taxable * (1 + annualReturn) - fromTaxable);

      // Draw from pre-tax (if RMD < needed)
      const fromPreTax = div !== null ? rmd : Math.min(preTax, Math.max(0, needed - fromTaxable) * 0.7);
      if (div === null) preTax = Math.max(0, preTax * (1 + annualReturn) - fromPreTax);
      else preTax = Math.max(0, preTax * (1 + annualReturn)); // already deducted above

      // Draw remainder from Roth
      const fromRoth = Math.max(0, needed - fromTaxable - fromPreTax);
      roth = Math.max(0, roth * (1 + annualReturn) - fromRoth);

      // Roth conversion opportunity: ages before SS start with headroom
      const rothConversion = (!ssYear && age < ssStartAge && preTax > 0)
        ? Math.min(preTax * 0.05, preTaxFillRoom * 0.5)
        : 0;
      if (rothConversion > 0) {
        preTax = Math.max(0, preTax - rothConversion);
        roth  += rothConversion * 0.85; // tax haircut on conversion
      }

      const taxableIncome = fromPreTax + (rmd > 0 ? rmd : 0) + taxableSSIncome * inflMult + rothConversion - standardDeduction;
      const mr = marginalRate(Math.max(0, taxableIncome));
      const taxPaid = Math.max(0, taxableIncome) * effectiveRate(Math.max(0, taxableIncome));
      const netIncome = fromPreTax + fromRoth + fromTaxable + ssYear - taxPaid;

      rows.push({
        age,
        preTax:  Math.round(fromPreTax),
        roth:    Math.round(fromRoth),
        taxable: Math.round(fromTaxable),
        rmd:     Math.round(rmd),
        rothConversion: Math.round(rothConversion),
        taxPaid: Math.round(taxPaid),
        marginal: mr,
        netIncome: Math.round(netIncome),
      });
    }
    return rows;
  }, [preTaxAtRetire, rothAtRetire, taxableAtRetire, retireAge, annualExp, inflationRate, ssStartAge, annualSSIncome, annualReturn, preTaxFillRoom, withdrawalPct]);

  const rmdRows = scheduleData.filter(r => r.rmd > 0);
  const rothWindowRows = scheduleData.filter(r => r.rothConversion > 0);

  // ── Chart styles ─────────────────────────────────────────────────────────
  const ts = {
    borderRadius: "12px",
    backgroundColor: isDark ? "hsl(224, 40%, 14%)" : "#fff",
    border: isDark ? "1px solid hsl(217.2, 32.6%, 22%)" : "1px solid #e5e7eb",
    color: isDark ? "hsl(210, 40%, 98%)" : "hsl(222, 47%, 11%)",
    fontSize: "12px",
  };
  const tc = isDark ? "hsl(215, 20.2%, 65.1%)" : "hsl(215.4, 16.3%, 46.9%)";

  return (
    <div className="glass-panel rounded-2xl overflow-hidden">
      {/* Header */}
      <div className="p-6 pb-4 border-b border-border/50">
        <div className="flex items-center gap-2 mb-1">
          <Landmark size={18} className="text-primary" />
          <h3 className="font-display font-bold text-xl text-foreground">Tax-Optimized Withdrawal Strategy</h3>
          <span className="text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 rounded-full bg-orange-500/10 text-orange-600 dark:text-orange-400 border border-orange-500/20">Pro</span>
        </div>
        <p className="text-sm text-muted-foreground">Optimal draw-down sequencing across pre-tax, Roth, and taxable accounts to minimize lifetime tax drag.</p>
      </div>

      <div className="p-6 space-y-6">

        {/* Bucket Summary */}
        <div>
          <p className="text-xs font-bold uppercase text-muted-foreground mb-3">Projected Account Buckets at Retirement (Age {retireAge})</p>
          <div className="grid grid-cols-3 gap-3">
            {[
              { label: "Pre-Tax", sub: "401k / IRA / retirement savings", value: preTaxAtRetire, color: "bg-red-500", textColor: "text-red-500", pctOf: totalAtRetire },
              { label: "Roth", sub: "Tax-free growth & withdrawals", value: rothAtRetire, color: "bg-emerald-500", textColor: "text-emerald-500", pctOf: totalAtRetire },
              { label: "Taxable", sub: "Brokerage / investment accounts + cash buffer", value: taxableAtRetire, color: "bg-indigo-500", textColor: "text-indigo-500", pctOf: totalAtRetire },
            ].map(({ label, sub, value, color, textColor, pctOf }) => (
              <div key={label} className="p-4 bg-muted/40 rounded-xl border border-border/40">
                <div className="flex items-center gap-2 mb-2">
                  <span className={`w-2.5 h-2.5 rounded-full ${color}`} />
                  <span className="text-xs font-bold text-muted-foreground uppercase tracking-wide">{label}</span>
                </div>
                <p className={`text-2xl font-display font-bold ${textColor}`}>{fmtK(value)}</p>
                <p className="text-[10px] text-muted-foreground mt-0.5">{sub}</p>
                <div className="mt-2 h-1.5 rounded-full bg-muted overflow-hidden">
                  <div className={`h-full ${color} opacity-70 rounded-full`} style={{ width: `${pctOf > 0 ? (value / pctOf) * 100 : 0}%` }} />
                </div>
                <p className="text-[10px] text-muted-foreground mt-1">{pctOf > 0 ? ((value / pctOf) * 100).toFixed(1) : 0}% of total</p>
              </div>
            ))}
          </div>
        </div>

        {/* Section 1 — Strategy */}
        <div className="rounded-xl border border-border/50 overflow-hidden">
          <SectionHeader
            icon={<ArrowRightLeft size={18} />}
            title="Optimal Withdrawal Order"
            subtitle="Year-by-year sequencing strategy across your buckets"
            open={stratOpen}
            onToggle={() => setStratOpen(v => !v)}
          />
          {stratOpen && (
            <div className="p-4 border-t border-border/50 space-y-5">
              {/* Strategy cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {[
                  {
                    step: "1",
                    title: "Taxable First",
                    description: hasTaxable
                      ? `Draw ~${fmt(incomeFromTaxable)}/yr from taxable accounts. Long-term capital gains taxed at 0–20%, far below ordinary income rates.`
                      : "No taxable brokerage assets detected. Consider opening one for tax-diversification flexibility.",
                    color: "border-indigo-500/30 bg-indigo-500/5",
                    badge: hasTaxable ? "Active" : "Not Available",
                    badgeColor: hasTaxable ? "bg-emerald-500/10 text-emerald-600" : "bg-muted text-muted-foreground",
                  },
                  {
                    step: "2",
                    title: "Pre-Tax to Bracket",
                    description: `Draw up to ${fmt(preTaxFillRoom)}/yr from pre-tax accounts to fill the 12% bracket. Taxable income above standard deduction (${fmt(standardDeduction)}) is taxed at ordinary rates.`,
                    color: "border-red-500/30 bg-red-500/5",
                    badge: `Fill to 12% bracket`,
                    badgeColor: "bg-amber-500/10 text-amber-600",
                  },
                  {
                    step: "3",
                    title: "Roth for Remainder",
                    description: hasRoth
                      ? `Use tax-free Roth withdrawals (~${fmtK(rothAtRetire)} projected) for any expenses above the pre-tax bracket limit. Preserves Roth for later years when RMDs push income higher.`
                      : "No Roth assets detected. Consider Roth conversions (see below) to build tax-free reserves.",
                    color: "border-emerald-500/30 bg-emerald-500/5",
                    badge: hasRoth ? `${fmtK(rothAtRetire)} available` : "Build via conversion",
                    badgeColor: hasRoth ? "bg-emerald-500/10 text-emerald-600" : "bg-amber-500/10 text-amber-600",
                  },
                ].map(({ step, title, description, color, badge, badgeColor }) => (
                  <div key={step} className={`p-4 rounded-xl border ${color}`}>
                    <div className="flex items-center gap-2 mb-2">
                      <span className="w-6 h-6 rounded-full bg-primary/10 text-primary text-xs font-bold flex items-center justify-center shrink-0">{step}</span>
                      <span className="font-bold text-sm text-foreground">{title}</span>
                    </div>
                    <p className="text-xs text-muted-foreground leading-relaxed mb-3">{description}</p>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${badgeColor}`}>{badge}</span>
                  </div>
                ))}
              </div>

              {/* Withdrawal source stacked area */}
              <div>
                <p className="text-xs font-bold uppercase text-muted-foreground mb-3">Annual Withdrawal Source Mix (Age {retireAge}–{retireAge + 30})</p>
                <div className="h-[240px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={scheduleData} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
                      <defs>
                        {[["preTaxGrad","#ef4444"],["rothGrad","#10b981"],["taxableGrad","#6366f1"]].map(([id, c]) => (
                          <linearGradient key={id} id={id} x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor={c} stopOpacity={0.6} />
                            <stop offset="95%" stopColor={c} stopOpacity={0.2} />
                          </linearGradient>
                        ))}
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={isDark ? "hsl(217.2,32.6%,22%)" : "#e5e7eb"} />
                      <XAxis dataKey="age" tick={{ fill: tc, fontSize: 11 }} axisLine={false} tickLine={false} label={{ value: "Age", position: "insideBottom", offset: -3, fill: tc, fontSize: 11 }} />
                      <YAxis tickFormatter={fmtK} tick={{ fill: tc, fontSize: 11 }} axisLine={false} tickLine={false} width={58} />
                      <Tooltip contentStyle={ts} formatter={(val: number, name: string) => [fmtK(val), name === "preTax" ? "Pre-Tax" : name === "roth" ? "Roth" : "Taxable"]} labelFormatter={(a) => `Age ${a}`} />
                      <ReferenceLine x={ssStartAge} stroke="#10b981" strokeDasharray="5 5" label={{ value: `SS ${ssStartAge}`, fill: "#10b981", fontSize: 10, position: "top" }} />
                      <Area type="monotone" dataKey="taxable" name="taxable" stroke="#6366f1" fill="url(#taxableGrad)" strokeWidth={1.5} stackId="1" />
                      <Area type="monotone" dataKey="preTax"  name="preTax"  stroke="#ef4444" fill="url(#preTaxGrad)"  strokeWidth={1.5} stackId="1" />
                      <Area type="monotone" dataKey="roth"    name="roth"    stroke="#10b981" fill="url(#rothGrad)"    strokeWidth={1.5} stackId="1" />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Section 2 — RMDs */}
        <div className="rounded-xl border border-border/50 overflow-hidden">
          <SectionHeader
            icon={<AlertTriangle size={18} />}
            title="Required Minimum Distributions (RMDs)"
            subtitle="Mandatory pre-tax withdrawals starting age 73 — could push you into higher brackets"
            open={rmdOpen}
            onToggle={() => setRmdOpen(v => !v)}
          />
          {rmdOpen && (
            <div className="p-4 border-t border-border/50 space-y-4">
              {rmdRows.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-4">RMDs begin at age 73. No RMD data in the 30-year window yet.</p>
              ) : (
                <>
                  <div>
                    <p className="text-xs font-bold uppercase text-muted-foreground mb-3">RMD Amount by Age</p>
                    <div className="h-[200px]">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={rmdRows} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={isDark ? "hsl(217.2,32.6%,22%)" : "#e5e7eb"} />
                          <XAxis dataKey="age" tick={{ fill: tc, fontSize: 11 }} axisLine={false} tickLine={false} />
                          <YAxis tickFormatter={fmtK} tick={{ fill: tc, fontSize: 11 }} axisLine={false} tickLine={false} width={58} />
                          <Tooltip contentStyle={ts} formatter={(val: number) => [fmtK(val), "RMD"]} labelFormatter={(a) => `Age ${a}`} />
                          <Bar dataKey="rmd" name="RMD" radius={[4, 4, 0, 0]}>
                            {rmdRows.map((r, i) => (
                              <Cell key={i} fill={r.marginal >= 0.22 ? "#ef4444" : r.marginal >= 0.12 ? "#f59e0b" : "#10b981"} opacity={0.85} />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                    <p className="text-[10px] text-muted-foreground italic mt-1 text-center">Green = 10% bracket · Amber = 12% · Red = 22%+</p>
                  </div>
                  <div className="overflow-x-auto rounded-xl border border-border/50">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="border-b border-border bg-muted/40">
                          {["Age", "Est. Pre-Tax Balance", "RMD Amount", "Marginal Rate", "Tax Paid"].map(h => (
                            <th key={h} className="px-3 py-2 text-right first:text-left font-semibold text-muted-foreground uppercase tracking-wide whitespace-nowrap">{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {rmdRows.map(r => (
                          <tr key={r.age} className="border-b border-border/30 hover:bg-muted/20">
                            <td className="px-3 py-2 font-bold text-foreground">{r.age}</td>
                            <td className="px-3 py-2 text-right font-mono text-foreground">{fmtK(preTaxAtRetire)}</td>
                            <td className="px-3 py-2 text-right font-mono text-amber-500">{fmt(r.rmd)}</td>
                            <td className={`px-3 py-2 text-right font-bold ${r.marginal >= 0.22 ? "text-red-500" : r.marginal >= 0.12 ? "text-amber-500" : "text-emerald-500"}`}>{(r.marginal * 100).toFixed(0)}%</td>
                            <td className="px-3 py-2 text-right font-mono text-red-400">{fmt(r.taxPaid)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div className="p-3 rounded-xl bg-amber-500/5 border border-amber-500/20 text-xs text-amber-700 dark:text-amber-300 flex items-start gap-2">
                    <Info size={14} className="shrink-0 mt-0.5" />
                    <span>RMDs can stack on top of Social Security income, potentially triggering higher brackets and Medicare IRMAA surcharges. Roth conversions before age 73 can reduce the pre-tax balance subject to RMDs.</span>
                  </div>
                </>
              )}
            </div>
          )}
        </div>

        {/* Section 3 — Roth Conversion Window */}
        <div className="rounded-xl border border-border/50 overflow-hidden">
          <SectionHeader
            icon={<ArrowRightLeft size={18} />}
            title="Roth Conversion Opportunity"
            subtitle={`Low-income window between retirement and Social Security (age ${retireAge}–${ssStartAge})`}
            open={rothOpen}
            onToggle={() => setRothOpen(v => !v)}
          />
          {rothOpen && (
            <div className="p-4 border-t border-border/50 space-y-4">
              {ssStartAge <= retireAge ? (
                <p className="text-sm text-muted-foreground text-center py-4">Social Security starts at or before retirement — limited low-income conversion window.</p>
              ) : (
                <>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {[
                      { label: "Conversion Window", value: `${ssStartAge - retireAge} years`, sub: `Age ${retireAge}–${ssStartAge}` },
                      { label: "Annual Conversion Budget", value: fmtK(preTaxFillRoom * 0.5), sub: "To stay in 12% bracket" },
                      { label: "Total Conversion Potential", value: fmtK(preTaxFillRoom * 0.5 * (ssStartAge - retireAge)), sub: "Over the full window" },
                      { label: "Tax Rate on Conversion", value: "12%", sub: "Ordinary income rate" },
                    ].map(({ label, value, sub }) => (
                      <div key={label} className="p-3 bg-muted/40 rounded-xl border border-border/40">
                        <p className="text-[10px] font-bold uppercase text-muted-foreground mb-1">{label}</p>
                        <p className="text-xl font-display font-bold text-foreground">{value}</p>
                        <p className="text-[10px] text-muted-foreground mt-0.5">{sub}</p>
                      </div>
                    ))}
                  </div>

                  {rothWindowRows.length > 0 && (
                    <div>
                      <p className="text-xs font-bold uppercase text-muted-foreground mb-3">Suggested Annual Roth Conversion Amounts</p>
                      <div className="h-[180px]">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={rothWindowRows} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={isDark ? "hsl(217.2,32.6%,22%)" : "#e5e7eb"} />
                            <XAxis dataKey="age" tick={{ fill: tc, fontSize: 11 }} axisLine={false} tickLine={false} />
                            <YAxis tickFormatter={fmtK} tick={{ fill: tc, fontSize: 11 }} axisLine={false} tickLine={false} width={55} />
                            <Tooltip contentStyle={ts} formatter={(val: number) => [fmtK(val), "Conversion"]} labelFormatter={(a) => `Age ${a}`} />
                            <Bar dataKey="rothConversion" name="Roth Conversion" fill="#10b981" opacity={0.8} radius={[4, 4, 0, 0]} />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    </div>
                  )}

                  <div className="p-3 rounded-xl bg-emerald-500/5 border border-emerald-500/20 text-xs text-emerald-700 dark:text-emerald-300 flex items-start gap-2">
                    <Info size={14} className="shrink-0 mt-0.5" />
                    <span>Converting pre-tax dollars to Roth during the low-income window pays tax at today's lower rate, grows tax-free, and reduces future RMDs. Consult a tax advisor to determine the optimal annual conversion amount for your situation.</span>
                  </div>
                </>
              )}
            </div>
          )}
        </div>

        {/* Section 4 — Year-by-Year Tax Table */}
        <div className="rounded-xl border border-border/50 overflow-hidden">
          <SectionHeader
            icon={<Landmark size={18} />}
            title="Year-by-Year Tax Impact Table"
            subtitle="Marginal bracket, sources drawn, and net after-tax income"
            open={tableOpen}
            onToggle={() => setTableOpen(v => !v)}
          />
          {tableOpen && (
            <div className="p-4 border-t border-border/50">
              <div className="overflow-x-auto rounded-xl border border-border/50">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-border bg-muted/40">
                      {["Age", "Taxable Draw", "Roth Draw", "Pre-Tax Draw", "SS Income", "Roth Conv.", "Tax Paid", "Marginal", "Net Income"].map(h => (
                        <th key={h} className="px-3 py-2.5 text-right first:text-left font-semibold text-muted-foreground uppercase tracking-wide whitespace-nowrap text-[10px]">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {scheduleData.map(r => (
                      <tr key={r.age} className={`border-b border-border/30 hover:bg-muted/20 ${r.rmd > 0 ? "bg-amber-500/5" : ""}`}>
                        <td className="px-3 py-2 font-bold text-foreground">{r.age}</td>
                        <td className="px-3 py-2 text-right font-mono text-indigo-500">{r.taxable > 0 ? fmtK(r.taxable) : "—"}</td>
                        <td className="px-3 py-2 text-right font-mono text-emerald-500">{r.roth > 0 ? fmtK(r.roth) : "—"}</td>
                        <td className="px-3 py-2 text-right font-mono text-red-400">{r.preTax > 0 ? fmtK(r.preTax) : "—"}</td>
                        <td className="px-3 py-2 text-right font-mono text-emerald-400">{r.age >= ssStartAge ? fmtK((yourSS + spouseSS) * 12) : "—"}</td>
                        <td className="px-3 py-2 text-right font-mono text-purple-400">{r.rothConversion > 0 ? fmtK(r.rothConversion) : "—"}</td>
                        <td className="px-3 py-2 text-right font-mono text-red-400">-{fmtK(r.taxPaid)}</td>
                        <td className={`px-3 py-2 text-right font-bold ${r.marginal >= 0.22 ? "text-red-500" : r.marginal >= 0.12 ? "text-amber-500" : "text-emerald-500"}`}>{(r.marginal * 100).toFixed(0)}%</td>
                        <td className="px-3 py-2 text-right font-mono font-bold text-foreground">{fmtK(r.netIncome)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="text-xs text-muted-foreground italic mt-2 text-center">
                Amber rows = RMD years · Based on 2024 MFJ brackets · Educational illustration only
              </p>
            </div>
          )}
        </div>

        {/* Disclaimer */}
        <div className="p-3 rounded-xl bg-indigo-500/5 border border-indigo-500/20 text-xs text-indigo-700 dark:text-indigo-300 flex items-start gap-2">
          <Info size={14} className="shrink-0 mt-0.5" />
          <span>This analysis uses 2024 MFJ federal tax brackets and the IRS Uniform Lifetime RMD table. State taxes, IRMAA, Affordable Care Act subsidies, and other factors are not included. Consult a financial advisor or CPA before making withdrawal strategy decisions.</span>
        </div>
      </div>
    </div>
  );
}
