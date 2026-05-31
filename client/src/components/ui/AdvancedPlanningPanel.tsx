/**
 * T003 — Advanced Planning Panel (Plus tier)
 *
 * Three sub-sections:
 * 1. Tax Impact on Withdrawals  — shows gross vs net withdrawal breakdown by account type
 * 2. Healthcare Cost Trajectory — pre-Medicare vs post-Medicare monthly cost line
 * 3. Year-by-Year Breakdown     — scrollable table of every year from now to age 95
 */

import { useState } from "react";
import {
  AreaChart, Area, BarChart, Bar, LineChart, Line,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  ReferenceLine, Legend, Cell
} from "recharts";
import { ChevronDown, ChevronUp, ShieldCheck, HeartPulse, TableProperties, Info } from "lucide-react";
import { useTheme } from "@/components/ThemeProvider";

// ─── Types ───────────────────────────────────────────────────────────────────

interface AdvancedPlanningProps {
  intake: any;
  portfolioValuePreTax: number;
  portfolioValueRoth: number;
  portfolioValueTaxable: number;
  retirementSavings: number;
  totalAssets: number;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function fmt(n: number) {
  return `$${Math.round(n).toLocaleString()}`;
}
function fmtK(n: number) {
  if (Math.abs(n) >= 1_000_000) return `$${(n / 1_000_000).toFixed(1)}M`;
  if (Math.abs(n) >= 1_000) return `$${(n / 1_000).toFixed(0)}k`;
  return `$${Math.round(n)}`;
}

function SectionHeader({
  icon,
  title,
  subtitle,
  open,
  onToggle,
}: {
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  open: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      onClick={onToggle}
      className="w-full flex items-center justify-between p-4 rounded-xl bg-muted/40 hover:bg-muted/60 transition-colors text-left"
    >
      <div className="flex items-center gap-3">
        <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center text-primary shrink-0">
          {icon}
        </div>
        <div>
          <p className="font-display font-bold text-base text-foreground">{title}</p>
          <p className="text-xs text-muted-foreground">{subtitle}</p>
        </div>
      </div>
      {open ? <ChevronUp size={18} className="text-muted-foreground" /> : <ChevronDown size={18} className="text-muted-foreground" />}
    </button>
  );
}

// ─── Section 1: Tax Impact ────────────────────────────────────────────────────

function TaxImpactSection({ intake, portfolioValuePreTax, portfolioValueRoth, portfolioValueTaxable, retirementSavings, totalAssets }: AdvancedPlanningProps) {
  const { theme } = useTheme();
  const isDark = theme === "dark";

  const effectiveTaxRate = Number(intake?.effectiveTaxRate || 15) / 100;
  const withdrawalRatePct = Number(intake?.withdrawalRate || 4) / 100;
  const inflationRate = Number(intake?.inflationRate || 3) / 100;
  const currentAge = Number(intake?.age || 40);
  const targetAge = Number(intake?.targetRetirementAge || 65);
  const yearsToRetire = Math.max(0, targetAge - currentAge);
  const annualReturn = Number(intake?.expectedAnnualReturn || 7) / 100;
  const monthlyContrib = Number(intake?.monthlyRetirementContribution || 0);

  // Project nest egg at retirement
  const cashBuffer = Number(intake?.monthlySavingsRate || 0);
  const currentNestEgg = retirementSavings + portfolioValuePreTax + portfolioValueRoth + portfolioValueTaxable;
  let projectedNestEgg = currentNestEgg;
  for (let y = 0; y < yearsToRetire; y++) {
    projectedNestEgg = projectedNestEgg * (1 + annualReturn) + monthlyContrib * 12;
  }

  // Total liquid capital = projected nest egg + cash buffer (physical assets excluded)
  const totalWithdrawable = Math.max(projectedNestEgg + cashBuffer, 0);
  const grossMonthly = (totalWithdrawable * withdrawalRatePct) / 12;

  // Fractions by account type (use projected proportions)
  const projTotal = Math.max(projectedNestEgg, 1);
  const preTaxFrac = (retirementSavings + portfolioValuePreTax) / Math.max(currentNestEgg, 1);
  const rothFrac = portfolioValueRoth / Math.max(currentNestEgg, 1);
  const taxableFrac = portfolioValueTaxable / Math.max(currentNestEgg, 1);

  const preTaxGross = grossMonthly * preTaxFrac;
  const rothGross = grossMonthly * rothFrac;
  const taxableGross = grossMonthly * taxableFrac;

  const preTaxNet = preTaxGross * (1 - effectiveTaxRate);
  const rothNet = rothGross; // tax-free
  const taxableNet = taxableGross * (1 - effectiveTaxRate * 0.5); // preferential rate
  const totalNet = preTaxNet + rothNet + taxableNet;
  const totalTax = grossMonthly - totalNet;

  // Bar chart data: gross vs net by account type
  const barData = [
    { name: "Pre-Tax\n(401k/IRA)", gross: Math.round(preTaxGross), net: Math.round(preTaxNet), tax: Math.round(preTaxGross - preTaxNet) },
    { name: "Roth", gross: Math.round(rothGross), net: Math.round(rothNet), tax: 0 },
    { name: "Taxable", gross: Math.round(taxableGross), net: Math.round(taxableNet), tax: Math.round(taxableGross - taxableNet) },
  ].filter(d => d.gross > 0);

  // Future tax impact over years (growing withdrawals with inflation)
  const taxTrajectory: Array<{ age: number; gross: number; tax: number; net: number }> = [];
  for (let yr = 0; yr <= 30; yr++) {
    const age = targetAge + yr;
    const inflMult = Math.pow(1 + inflationRate, yr);
    const g = grossMonthly * inflMult;
    const n = totalNet * inflMult;
    const t = g - n;
    taxTrajectory.push({ age, gross: Math.round(g), tax: Math.round(t), net: Math.round(n) });
  }

  const tooltipStyle = {
    borderRadius: "12px",
    backgroundColor: isDark ? "hsl(224, 40%, 14%)" : "#fff",
    border: isDark ? "1px solid hsl(217.2, 32.6%, 22%)" : "1px solid #e5e7eb",
    color: isDark ? "hsl(210, 40%, 98%)" : "hsl(222, 47%, 11%)",
  };
  const tickColor = isDark ? "hsl(215, 20.2%, 65.1%)" : "hsl(215.4, 16.3%, 46.9%)";

  return (
    <div className="space-y-6 pt-2">
      {/* Summary cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: "Gross Monthly", value: fmt(grossMonthly), color: "text-foreground" },
          { label: "Estimated Tax", value: fmt(totalTax), color: "text-red-500" },
          { label: "Net Monthly", value: fmt(totalNet), color: "text-emerald-500" },
          { label: "Effective Rate", value: `${((totalTax / Math.max(grossMonthly, 1)) * 100).toFixed(1)}%`, color: "text-amber-500" },
        ].map(({ label, value, color }) => (
          <div key={label} className="p-4 bg-muted/50 rounded-xl text-center">
            <p className="text-[10px] font-bold uppercase text-muted-foreground mb-1">{label}</p>
            <p className={`text-2xl font-display font-bold ${color}`}>{value}</p>
          </div>
        ))}
      </div>

      {barData.length > 0 && (
        <div>
          <p className="text-xs font-bold uppercase text-muted-foreground mb-3">Monthly Gross vs Net by Account Type</p>
          <div className="h-[200px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={barData} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={isDark ? "hsl(217.2,32.6%,22%)" : "#e5e7eb"} />
                <XAxis dataKey="name" tick={{ fill: tickColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tickFormatter={fmtK} tick={{ fill: tickColor, fontSize: 11 }} axisLine={false} tickLine={false} width={55} />
                <Tooltip contentStyle={tooltipStyle} formatter={(val: number) => fmt(val)} />
                <Bar dataKey="gross" name="Gross" fill="#6366f1" opacity={0.4} radius={[4, 4, 0, 0]} />
                <Bar dataKey="net" name="After-Tax" fill="#10b981" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <p className="text-xs text-muted-foreground italic mt-1 text-center">
            Pre-Tax taxed at {(effectiveTaxRate * 100).toFixed(0)}% · Roth tax-free · Taxable at {(effectiveTaxRate * 50).toFixed(0)}% (preferential rate)
          </p>
        </div>
      )}

      <div>
        <p className="text-xs font-bold uppercase text-muted-foreground mb-3">30-Year Tax Drag Trajectory</p>
        <div className="h-[220px]">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={taxTrajectory} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
              <defs>
                <linearGradient id="netGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="taxGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#ef4444" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#ef4444" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={isDark ? "hsl(217.2,32.6%,22%)" : "#e5e7eb"} />
              <XAxis dataKey="age" tick={{ fill: tickColor, fontSize: 11 }} axisLine={false} tickLine={false} label={{ value: "Age", position: "insideBottom", offset: -3, fill: tickColor, fontSize: 11 }} />
              <YAxis tickFormatter={fmtK} tick={{ fill: tickColor, fontSize: 11 }} axisLine={false} tickLine={false} width={55} />
              <Tooltip contentStyle={tooltipStyle} formatter={(val: number) => fmt(val)} />
              <Area type="monotone" dataKey="net" name="After-Tax" stroke="#10b981" fill="url(#netGrad)" strokeWidth={2} />
              <Area type="monotone" dataKey="tax" name="Tax Drag" stroke="#ef4444" fill="url(#taxGrad)" strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="p-3 rounded-xl bg-indigo-500/5 border border-indigo-500/20 text-xs text-indigo-700 dark:text-indigo-300 flex items-start gap-2">
        <Info size={14} className="shrink-0 mt-0.5" />
        <span>Tax projections assume a constant {(effectiveTaxRate * 100).toFixed(0)}% effective rate. Roth conversions, RMDs, and IRMAA surcharges may alter your actual liability. Consult a tax professional for personalized planning.</span>
      </div>
    </div>
  );
}

// ─── Section 2: Healthcare Trajectory ────────────────────────────────────────

function HealthcareSection({ intake }: Pick<AdvancedPlanningProps, "intake">) {
  const { theme } = useTheme();
  const isDark = theme === "dark";

  const currentAge = Number(intake?.age || 40);
  const targetAge = Number(intake?.targetRetirementAge || 65);
  const medicareAge = Number(intake?.medicareEligibilityAge || 65);
  const preMedicareCost = Number(intake?.estimatedHealthcareCost || 0);
  const inflationRate = Number(intake?.inflationRate || 3) / 100;
  const ltcCost = Number(intake?.longTermCareCost || 0);
  const ltcStartAge = Number(intake?.longTermCareStartAge || 80);

  // Build age 60 → 90 trajectory
  const hcData: Array<{ age: number; preMedicare: number; medicare: number; ltc: number; total: number }> = [];
  const startAge = Math.max(targetAge - 5, currentAge);
  for (let age = startAge; age <= 90; age++) {
    const yearsFromNow = age - currentAge;
    const inflMult = Math.pow(1 + inflationRate, yearsFromNow);
    const isPreMedicare = age < medicareAge;
    const pre = isPreMedicare ? Math.round(preMedicareCost * inflMult) : 0;
    // Medicare premium (rough estimate: ~$175/mo at 65, growing 5%/yr)
    const medicarePremium = !isPreMedicare ? Math.round(175 * Math.pow(1.05, age - medicareAge)) : 0;
    const ltc = age >= ltcStartAge ? Math.round(ltcCost * inflMult) : 0;
    hcData.push({ age, preMedicare: pre, medicare: medicarePremium, ltc, total: pre + medicarePremium + ltc });
  }

  const tooltipStyle = {
    borderRadius: "12px",
    backgroundColor: isDark ? "hsl(224, 40%, 14%)" : "#fff",
    border: isDark ? "1px solid hsl(217.2, 32.6%, 22%)" : "1px solid #e5e7eb",
    color: isDark ? "hsl(210, 40%, 98%)" : "hsl(222, 47%, 11%)",
  };
  const tickColor = isDark ? "hsl(215, 20.2%, 65.1%)" : "hsl(215.4, 16.3%, 46.9%)";

  const peakCost = Math.max(...hcData.map(d => d.total));
  const medicareSavings = preMedicareCost > 0
    ? Math.round(preMedicareCost - 175) // rough monthly savings at Medicare
    : 0;

  return (
    <div className="space-y-6 pt-2">
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {[
          { label: "Pre-Medicare /mo", value: fmt(preMedicareCost), color: "text-red-500", note: `Today's dollars` },
          { label: "Medicare starts", value: `Age ${medicareAge}`, color: "text-emerald-500", note: medicareSavings > 0 ? `~${fmt(medicareSavings)}/mo savings` : "Mandatory enrollment" },
          { label: "Peak Projected Cost", value: fmt(peakCost), color: "text-amber-500", note: "Incl. LTC if set" },
        ].map(({ label, value, color, note }) => (
          <div key={label} className="p-4 bg-muted/50 rounded-xl text-center">
            <p className="text-[10px] font-bold uppercase text-muted-foreground mb-1">{label}</p>
            <p className={`text-2xl font-display font-bold ${color}`}>{value}</p>
            <p className="text-[10px] text-muted-foreground mt-0.5">{note}</p>
          </div>
        ))}
      </div>

      <div>
        <p className="text-xs font-bold uppercase text-muted-foreground mb-3">Monthly Healthcare Cost by Age</p>
        <div className="h-[240px]">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={hcData} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
              <defs>
                <linearGradient id="preGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#ef4444" stopOpacity={0.4} />
                  <stop offset="95%" stopColor="#ef4444" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="medGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10b981" stopOpacity={0.4} />
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="ltcGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.4} />
                  <stop offset="95%" stopColor="#f59e0b" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={isDark ? "hsl(217.2,32.6%,22%)" : "#e5e7eb"} />
              <XAxis dataKey="age" tick={{ fill: tickColor, fontSize: 11 }} axisLine={false} tickLine={false} label={{ value: "Age", position: "insideBottom", offset: -3, fill: tickColor, fontSize: 11 }} />
              <YAxis tickFormatter={(v) => `$${v}`} tick={{ fill: tickColor, fontSize: 11 }} axisLine={false} tickLine={false} width={55} />
              <Tooltip contentStyle={tooltipStyle} formatter={(val: number) => fmt(val)} />
              <ReferenceLine x={medicareAge} stroke="#10b981" strokeDasharray="5 5" label={{ value: `Medicare ${medicareAge}`, fill: "#10b981", fontSize: 10, position: "top" }} />
              {ltcCost > 0 && <ReferenceLine x={ltcStartAge} stroke="#f59e0b" strokeDasharray="5 5" label={{ value: `LTC ${ltcStartAge}`, fill: "#f59e0b", fontSize: 10, position: "top" }} />}
              <Area type="monotone" dataKey="preMedicare" name="Pre-Medicare" stroke="#ef4444" fill="url(#preGrad)" strokeWidth={2} stackId="1" />
              <Area type="monotone" dataKey="medicare" name="Medicare Premium" stroke="#10b981" fill="url(#medGrad)" strokeWidth={2} stackId="1" />
              {ltcCost > 0 && <Area type="monotone" dataKey="ltc" name="Long-Term Care" stroke="#f59e0b" fill="url(#ltcGrad)" strokeWidth={2} stackId="1" />}
            </AreaChart>
          </ResponsiveContainer>
        </div>
        <p className="text-xs text-muted-foreground italic mt-1 text-center">
          Inflation-adjusted at {(inflationRate * 100).toFixed(1)}% · Medicare premium estimated at ~$175/mo at {medicareAge}, +5%/yr
        </p>
      </div>

      {ltcCost === 0 && (
        <div className="p-3 rounded-xl bg-amber-500/5 border border-amber-500/20 text-xs text-amber-700 dark:text-amber-300 flex items-start gap-2">
          <Info size={14} className="shrink-0 mt-0.5" />
          <span>No long-term care cost is set. The average nursing home costs $7,700–$9,000/mo. Consider adding an LTC estimate in your profile to see its impact on your retirement plan.</span>
        </div>
      )}
    </div>
  );
}

// ─── Section 3: Year-by-Year Breakdown ───────────────────────────────────────

function YearByYearSection({ intake, portfolioValuePreTax, portfolioValueRoth, portfolioValueTaxable, retirementSavings, totalAssets }: AdvancedPlanningProps) {
  const currentAge = Number(intake?.age || 40);
  const targetAge = Number(intake?.targetRetirementAge || 65);
  const annualReturn = Number(intake?.expectedAnnualReturn || 7) / 100;
  const inflationRate = Number(intake?.inflationRate || 3) / 100;
  const withdrawalRate = Number(intake?.withdrawalRate || 4) / 100;
  const effectiveTaxRate = Number(intake?.effectiveTaxRate || 15) / 100;
  const monthlyContrib = Number(intake?.monthlyRetirementContribution || 0);
  const yourSS = Number(intake?.socialSecurityAmount || 0);
  const spouseSS = Number(intake?.spouseSocialSecurityAmount || 0);
  const ssStartAge = intake?.socialSecurityStartAge ? Number(intake.socialSecurityStartAge) : currentAge + Number(intake?.yearsUntilSocialSecurity || 10);
  const spouseSSStartAge = intake?.spouseSocialSecurityStartAge ? Number(intake.spouseSocialSecurityStartAge) : null;
  // Keep current vs retirement expenses separate — retirement expenses only apply post-retirement
  const retirementMonthlyExpenses = Number(intake?.monthlyRetirementExpenses || intake?.monthlyExpenses || 0);
  const medicareAge = Number(intake?.medicareEligibilityAge || 65);
  const preMedicareCost = Number(intake?.estimatedHealthcareCost || 0);
  const ltcCost = Number(intake?.longTermCareCost || 0);
  const ltcStartAge = Number(intake?.longTermCareStartAge || 80);

  // Build year-by-year table — liquid accounts + cash buffer (physical assets excluded)
  const cashBuf = Number(intake?.monthlySavingsRate || 0);
  let balance = retirementSavings + portfolioValuePreTax + portfolioValueRoth + portfolioValueTaxable + cashBuf;

  const rows: Array<{
    age: number;
    phase: string;
    balanceStart: number;
    contrib: number;
    withdrawal: number;
    socialSecurity: number;
    taxPaid: number;
    healthcare: number;
    expenses: number;
    balanceEnd: number;
    surplus: number;
  }> = [];

  for (let yr = 0; yr <= Math.min(95 - currentAge, 50); yr++) {
    const age = currentAge + yr;
    const isRetired = age >= targetAge;
    const phase = !isRetired ? "Accumulation" : age < ssStartAge ? "Bridge" : "Retirement";

    const balanceStart = balance;
    const inflMult = Math.pow(1 + inflationRate, yr);

    // Pre-retirement: expenses come from income, not the portfolio — show 0 for portfolio rows
    // Post-retirement: retirement expenses are drawn from the portfolio
    const annualExpenses = isRetired ? retirementMonthlyExpenses * 12 * inflMult : 0;
    const hcAnnual = isRetired && age < medicareAge ? preMedicareCost * 12 * inflMult : 0;
    const ltcAnnual = isRetired && age >= ltcStartAge ? ltcCost * 12 * inflMult : 0;
    const totalExpenses = annualExpenses + hcAnnual + ltcAnnual;

    const hasUserSS = age >= ssStartAge;
    const hasSpouseSS = spouseSSStartAge !== null && age >= spouseSSStartAge;
    const ssAnnual = isRetired ? ((hasUserSS ? yourSS : 0) + (hasSpouseSS ? spouseSS : 0)) * 12 * inflMult : 0;

    let contrib = 0;
    let withdrawal = 0;
    let taxPaid = 0;

    if (!isRetired) {
      contrib = monthlyContrib * 12;
      balance = balance * (1 + annualReturn) + contrib;
    } else {
      const grossWithdrawal = Math.max(0, totalExpenses - ssAnnual);
      withdrawal = grossWithdrawal * (1 - effectiveTaxRate * 0.7); // blended net
      taxPaid = grossWithdrawal - withdrawal;
      balance = Math.max(0, balance * (1 + annualReturn) - grossWithdrawal);
    }

    // Surplus only meaningful in retirement — 0 during accumulation (expenses covered by income)
    const surplus = isRetired ? ssAnnual + withdrawal - totalExpenses : 0;

    rows.push({
      age,
      phase,
      balanceStart: Math.round(balanceStart),
      contrib: Math.round(contrib),
      withdrawal: Math.round(withdrawal),
      socialSecurity: Math.round(ssAnnual),
      taxPaid: Math.round(taxPaid),
      healthcare: Math.round(hcAnnual + ltcAnnual),
      expenses: Math.round(totalExpenses),
      balanceEnd: Math.round(balance),
      surplus: Math.round(surplus),
    });
  }

  const phaseColors: Record<string, string> = {
    Accumulation: "text-indigo-500",
    Bridge: "text-amber-500",
    Retirement: "text-emerald-500",
  };

  return (
    <div className="space-y-4 pt-2">
      <div className="flex items-center gap-4 text-xs text-muted-foreground flex-wrap">
        {["Accumulation", "Bridge", "Retirement"].map(p => (
          <span key={p} className="flex items-center gap-1.5">
            <span className={`w-2 h-2 rounded-full inline-block ${phaseColors[p].replace("text-", "bg-")}`} />
            {p}
          </span>
        ))}
      </div>
      <div className="overflow-x-auto rounded-xl border border-border/50">
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-border bg-muted/40">
              {["Age", "Phase", "Balance (Start)", "Contrib", "Withdrawal", "SS Income", "Tax", "Healthcare", "Expenses", "Balance (End)", "Surplus"].map(h => (
                <th key={h} className="px-3 py-2.5 text-right first:text-left font-semibold text-muted-foreground uppercase tracking-wide whitespace-nowrap">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => (
              <tr
                key={row.age}
                className={`border-b border-border/30 hover:bg-muted/20 transition-colors ${row.age === targetAge ? "bg-primary/5 border-l-2 border-l-primary" : ""}`}
              >
                <td className="px-3 py-2 font-bold text-foreground">{row.age}</td>
                <td className={`px-3 py-2 font-semibold ${phaseColors[row.phase]}`}>{row.phase}</td>
                <td className="px-3 py-2 text-right text-foreground font-mono">{fmtK(row.balanceStart)}</td>
                <td className="px-3 py-2 text-right text-indigo-500 font-mono">{row.contrib > 0 ? `+${fmtK(row.contrib)}` : "—"}</td>
                <td className="px-3 py-2 text-right text-emerald-500 font-mono">{row.withdrawal > 0 ? fmtK(row.withdrawal) : "—"}</td>
                <td className="px-3 py-2 text-right text-emerald-400 font-mono">{row.socialSecurity > 0 ? fmtK(row.socialSecurity) : "—"}</td>
                <td className="px-3 py-2 text-right text-red-400 font-mono">{row.taxPaid > 0 ? `-${fmtK(row.taxPaid)}` : "—"}</td>
                <td className="px-3 py-2 text-right text-orange-400 font-mono">{row.healthcare > 0 ? `-${fmtK(row.healthcare)}` : "—"}</td>
                <td className="px-3 py-2 text-right text-muted-foreground font-mono">-{fmtK(row.expenses)}</td>
                <td className={`px-3 py-2 text-right font-mono font-bold ${row.balanceEnd <= 0 ? "text-red-500" : "text-foreground"}`}>
                  {row.balanceEnd <= 0 ? "Depleted" : fmtK(row.balanceEnd)}
                </td>
                <td className={`px-3 py-2 text-right font-mono font-semibold ${row.surplus >= 0 ? "text-emerald-500" : "text-red-500"}`}>
                  {row.surplus >= 0 ? `+${fmtK(row.surplus)}` : fmtK(row.surplus)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-muted-foreground italic text-center">
        All values inflation-adjusted at {(inflationRate * 100).toFixed(1)}%/yr · Balance row highlighted at retirement age {targetAge}
      </p>
    </div>
  );
}

// ─── Main Export ─────────────────────────────────────────────────────────────

export function AdvancedPlanningPanel(props: AdvancedPlanningProps) {
  const [taxOpen, setTaxOpen] = useState(true);
  const [hcOpen, setHcOpen] = useState(false);
  const [tableOpen, setTableOpen] = useState(false);

  return (
    <div className="glass-panel rounded-2xl overflow-hidden">
      {/* Header */}
      <div className="p-6 pb-4 border-b border-border/50">
        <div className="flex items-center gap-2 mb-1">
          <h3 className="font-display font-bold text-xl text-foreground">Advanced Planning</h3>
          <span className="text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20">Plus</span>
        </div>
        <p className="text-sm text-muted-foreground">Detailed tax impact, healthcare trajectory, and a year-by-year projection breakdown.</p>
      </div>

      <div className="p-6 space-y-3">
        {/* Tax Impact */}
        <div className="rounded-xl border border-border/50 overflow-hidden">
          <SectionHeader
            icon={<ShieldCheck size={18} />}
            title="Tax Impact on Withdrawals"
            subtitle="Gross vs net by account type · 30-year tax drag"
            open={taxOpen}
            onToggle={() => setTaxOpen(v => !v)}
          />
          {taxOpen && (
            <div className="p-4 border-t border-border/50">
              <TaxImpactSection {...props} />
            </div>
          )}
        </div>

        {/* Healthcare */}
        <div className="rounded-xl border border-border/50 overflow-hidden">
          <SectionHeader
            icon={<HeartPulse size={18} />}
            title="Healthcare Cost Trajectory"
            subtitle="Pre-Medicare vs Medicare premium · LTC overlay"
            open={hcOpen}
            onToggle={() => setHcOpen(v => !v)}
          />
          {hcOpen && (
            <div className="p-4 border-t border-border/50">
              <HealthcareSection intake={props.intake} />
            </div>
          )}
        </div>

        {/* Year-by-year table */}
        <div className="rounded-xl border border-border/50 overflow-hidden">
          <SectionHeader
            icon={<TableProperties size={18} />}
            title="Year-by-Year Breakdown"
            subtitle="Every year from now through age 95"
            open={tableOpen}
            onToggle={() => setTableOpen(v => !v)}
          />
          {tableOpen && (
            <div className="p-4 border-t border-border/50">
              <YearByYearSection {...props} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
