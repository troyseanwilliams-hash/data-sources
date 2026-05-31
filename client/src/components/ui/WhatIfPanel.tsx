/**
 * T004 — What-If Scenario Modeling (Pro tier)
 *
 * Interactive sliders let the user tweak:
 *   - Retirement age
 *   - Annual return rate
 *   - Inflation rate
 *   - Monthly expenses in retirement
 *   - Monthly contribution
 *   - Social Security start age
 *
 * The panel shows a dual-line chart: Baseline vs Scenario glidepath,
 * plus a delta summary showing what changed.
 */

import { useState, useMemo } from "react";
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, ReferenceLine, Legend,
} from "recharts";
import { RotateCcw, TrendingUp, TrendingDown, Minus, SlidersHorizontal } from "lucide-react";
import { useTheme } from "@/components/ThemeProvider";

// ─── Types ───────────────────────────────────────────────────────────────────

interface ScenarioProps {
  intake: any;
  portfolioValue: number;
  retirementSavings: number;
  totalAssets: number;
}

interface ScenarioParams {
  retirementAge: number;
  annualReturn: number;
  inflationRate: number;
  monthlyExpenses: number;
  monthlyContrib: number;
  ssStartAge: number;
  withdrawalRate: number;
}

// ─── Projection engine ───────────────────────────────────────────────────────

function projectGlidepath(
  params: ScenarioParams,
  startBalance: number,
  currentAge: number,
  yourSS: number,
  spouseSS: number,
  spouseSSStartAge: number | null,
  endAge = 95,
): Array<{ age: number; value: number }> {
  const { retirementAge, annualReturn, inflationRate, monthlyExpenses, monthlyContrib, ssStartAge, withdrawalRate } = params;
  const r = annualReturn / 100;
  const inf = inflationRate / 100;
  let balance = startBalance;
  const data: Array<{ age: number; value: number }> = [];

  for (let yr = 0; yr <= endAge - currentAge; yr++) {
    const age = currentAge + yr;
    data.push({ age, value: Math.max(0, Math.round(balance)) });

    const isRetired = age >= retirementAge;
    const inflMult = Math.pow(1 + inf, yr);
    const annualExp = monthlyExpenses * 12 * inflMult;
    const hasUserSS = age >= ssStartAge;
    const hasSpouseSS = spouseSSStartAge !== null && age >= spouseSSStartAge;
    const ssAnnual = ((hasUserSS ? yourSS : 0) + (hasSpouseSS ? spouseSS : 0)) * 12;

    if (!isRetired) {
      balance = balance * (1 + r) + monthlyContrib * 12;
    } else {
      const nestEggAtRetirement = balance;
      const grossWithdrawal = Math.max(0, (nestEggAtRetirement * withdrawalRate / 100) / 12 * 12);
      const expensesToCover = Math.max(0, annualExp - ssAnnual);
      const drawn = Math.min(balance, expensesToCover);
      balance = Math.max(0, balance * (1 + r) - drawn);
    }
  }
  return data;
}

// ─── Slider component ─────────────────────────────────────────────────────────

function ScenarioSlider({
  label,
  value,
  min,
  max,
  step,
  format,
  baselineValue,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  format: (v: number) => string;
  baselineValue: number;
  onChange: (v: number) => void;
}) {
  const diff = value - baselineValue;
  const diffLabel = diff === 0 ? null : `${diff > 0 ? "+" : ""}${format(diff).replace("$", diff > 0 ? "+$" : "-$").replace("+-", "+").replace("--", "-")}`;

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">{label}</label>
        <div className="flex items-center gap-2">
          {diff !== 0 && (
            <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${diff > 0 ? "bg-emerald-500/10 text-emerald-600" : "bg-red-500/10 text-red-500"}`}>
              {diff > 0 ? "+" : ""}{format(diff)}
            </span>
          )}
          <span className="text-sm font-bold text-foreground tabular-nums min-w-[56px] text-right">{format(value)}</span>
        </div>
      </div>
      <div className="relative">
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={e => onChange(Number(e.target.value))}
          className="w-full h-2 rounded-full appearance-none cursor-pointer accent-primary bg-muted"
        />
        {/* Baseline tick */}
        <div
          className="absolute top-1/2 -translate-y-1/2 w-0.5 h-4 bg-border pointer-events-none"
          style={{ left: `${((baselineValue - min) / (max - min)) * 100}%` }}
          title={`Baseline: ${format(baselineValue)}`}
        />
      </div>
      <div className="flex justify-between text-[10px] text-muted-foreground">
        <span>{format(min)}</span>
        <span className="text-muted-foreground/50">baseline: {format(baselineValue)}</span>
        <span>{format(max)}</span>
      </div>
    </div>
  );
}

// ─── Delta Card ───────────────────────────────────────────────────────────────

function DeltaCard({ label, baseline, scenario, format }: { label: string; baseline: number; scenario: number; format: (v: number) => string }) {
  const diff = scenario - baseline;
  const pct = baseline !== 0 ? (diff / Math.abs(baseline)) * 100 : 0;
  const up = diff > 0;
  const neutral = diff === 0;

  return (
    <div className="p-4 bg-muted/40 rounded-xl border border-border/40">
      <p className="text-[10px] font-bold uppercase text-muted-foreground mb-1">{label}</p>
      <p className="text-lg font-display font-bold text-foreground">{format(scenario)}</p>
      <div className={`flex items-center gap-1 mt-1 text-xs font-semibold ${neutral ? "text-muted-foreground" : up ? "text-emerald-500" : "text-red-500"}`}>
        {neutral ? <Minus size={12} /> : up ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
        {neutral ? "No change" : `${up ? "+" : ""}${format(diff)} (${up ? "+" : ""}${pct.toFixed(1)}%)`}
      </div>
    </div>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

export function WhatIfPanel({ intake, portfolioValue, retirementSavings, totalAssets }: ScenarioProps) {
  const { theme } = useTheme();
  const isDark = theme === "dark";

  // ── Baseline from intake ────────────────────────────────────────────────
  const currentAge = Number(intake?.age || 40);
  const baseline: ScenarioParams = {
    retirementAge: Number(intake?.targetRetirementAge || 65),
    annualReturn: Number(intake?.expectedAnnualReturn || 7),
    inflationRate: Number(intake?.inflationRate || 3),
    monthlyExpenses: Number(intake?.monthlyRetirementExpenses || intake?.monthlyExpenses || 4000),
    monthlyContrib: Number(intake?.monthlyRetirementContribution || 500),
    ssStartAge: intake?.socialSecurityStartAge
      ? Number(intake.socialSecurityStartAge)
      : currentAge + Number(intake?.yearsUntilSocialSecurity || 10),
    withdrawalRate: Number(intake?.withdrawalRate || 4),
  };

  const yourSS = Number(intake?.socialSecurityAmount || 0);
  const spouseSS = Number(intake?.spouseSocialSecurityAmount || 0);
  const spouseSSStartAge: number | null = intake?.spouseSocialSecurityStartAge
    ? Number(intake.spouseSocialSecurityStartAge)
    : null;

  // ── Scenario state (starts equal to baseline) ───────────────────────────
  const [scenario, setScenario] = useState<ScenarioParams>({ ...baseline });

  const update = (key: keyof ScenarioParams) => (val: number) =>
    setScenario(s => ({ ...s, [key]: val }));

  const reset = () => setScenario({ ...baseline });

  const hasChanges = Object.keys(baseline).some(
    k => scenario[k as keyof ScenarioParams] !== baseline[k as keyof ScenarioParams]
  );

  // ── Project both paths ──────────────────────────────────────────────────
  // Liquid capital: investments + cash buffer (physical assets excluded)
  const cashBuffer = Number(intake?.monthlySavingsRate || 0);
  const startBalance = portfolioValue + retirementSavings + cashBuffer;

  const baselineData = useMemo(() =>
    projectGlidepath(baseline, startBalance, currentAge, yourSS, spouseSS, spouseSSStartAge),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [startBalance, currentAge]
  );

  const scenarioData = useMemo(() =>
    projectGlidepath(scenario, startBalance, currentAge, yourSS, spouseSS, spouseSSStartAge),
    [scenario, startBalance, currentAge]
  );

  // Merge for chart
  const chartData = baselineData.map((b, i) => ({
    age: b.age,
    baseline: b.value,
    scenario: scenarioData[i]?.value ?? 0,
  })).filter((_, i, arr) => {
    const step = Math.max(1, Math.floor(arr.length / 24));
    return i % step === 0 || i === arr.length - 1;
  });

  // ── Summary metrics ─────────────────────────────────────────────────────
  const baselineAt95 = baselineData[baselineData.length - 1]?.value ?? 0;
  const scenarioAt95 = scenarioData[scenarioData.length - 1]?.value ?? 0;

  const baselinePeak = Math.max(...baselineData.map(d => d.value));
  const scenarioPeak = Math.max(...scenarioData.map(d => d.value));

  const baselineDeplete = baselineData.find(d => d.value === 0)?.age ?? null;
  const scenarioDeplete = scenarioData.find(d => d.value === 0)?.age ?? null;

  // Nest egg at retirement
  const baselineAtRetire = baselineData.find(d => d.age === baseline.retirementAge)?.value ?? 0;
  const scenarioAtRetire = scenarioData.find(d => d.age === scenario.retirementAge)?.value ?? 0;

  // ── Chart styles ────────────────────────────────────────────────────────
  const tooltipStyle = {
    borderRadius: "12px",
    backgroundColor: isDark ? "hsl(224, 40%, 14%)" : "#fff",
    border: isDark ? "1px solid hsl(217.2, 32.6%, 22%)" : "1px solid #e5e7eb",
    color: isDark ? "hsl(210, 40%, 98%)" : "hsl(222, 47%, 11%)",
    fontSize: "12px",
  };
  const tickColor = isDark ? "hsl(215, 20.2%, 65.1%)" : "hsl(215.4, 16.3%, 46.9%)";

  const fmtK = (n: number) => {
    if (Math.abs(n) >= 1_000_000) return `$${(n / 1_000_000).toFixed(1)}M`;
    if (Math.abs(n) >= 1_000) return `$${(n / 1_000).toFixed(0)}k`;
    return `$${Math.round(n)}`;
  };
  const fmtDollar = (n: number) => `$${Math.abs(Math.round(n)).toLocaleString()}`;
  const fmtAge = (n: number) => `Age ${Math.round(n)}`;
  const fmtPct = (n: number) => `${n.toFixed(1)}%`;
  const fmtMo = (n: number) => `$${Math.abs(Math.round(n)).toLocaleString()}/mo`;

  return (
    <div className="glass-panel rounded-2xl overflow-hidden">
      {/* Header */}
      <div className="p-6 pb-4 border-b border-border/50 flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <SlidersHorizontal size={18} className="text-primary" />
            <h3 className="font-display font-bold text-xl text-foreground">What-If Scenario Modeling</h3>
            <span className="text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 rounded-full bg-orange-500/10 text-orange-600 dark:text-orange-400 border border-orange-500/20">Pro</span>
          </div>
          <p className="text-sm text-muted-foreground">Adjust the sliders to see how changes affect your retirement glidepath in real time.</p>
        </div>
        {hasChanges && (
          <button
            onClick={reset}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-border text-muted-foreground hover:text-foreground hover:bg-muted transition-colors shrink-0"
          >
            <RotateCcw size={12} />
            Reset
          </button>
        )}
      </div>

      <div className="p-6 space-y-8">
        {/* Sliders */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-6">
          <ScenarioSlider
            label="Retirement Age"
            value={scenario.retirementAge}
            min={50} max={75} step={1}
            format={fmtAge}
            baselineValue={baseline.retirementAge}
            onChange={update("retirementAge")}
          />
          <ScenarioSlider
            label="Annual Return Rate"
            value={scenario.annualReturn}
            min={2} max={14} step={0.5}
            format={fmtPct}
            baselineValue={baseline.annualReturn}
            onChange={update("annualReturn")}
          />
          <ScenarioSlider
            label="Inflation Rate"
            value={scenario.inflationRate}
            min={0} max={8} step={0.5}
            format={fmtPct}
            baselineValue={baseline.inflationRate}
            onChange={update("inflationRate")}
          />
          <ScenarioSlider
            label="Monthly Retirement Expenses"
            value={scenario.monthlyExpenses}
            min={500} max={20000} step={250}
            format={fmtMo}
            baselineValue={baseline.monthlyExpenses}
            onChange={update("monthlyExpenses")}
          />
          <ScenarioSlider
            label="Monthly Contribution"
            value={scenario.monthlyContrib}
            min={0} max={10000} step={100}
            format={fmtMo}
            baselineValue={baseline.monthlyContrib}
            onChange={update("monthlyContrib")}
          />
          <ScenarioSlider
            label="Social Security Start Age"
            value={scenario.ssStartAge}
            min={62} max={70} step={1}
            format={fmtAge}
            baselineValue={baseline.ssStartAge}
            onChange={update("ssStartAge")}
          />
          <ScenarioSlider
            label="Withdrawal Rate"
            value={scenario.withdrawalRate}
            min={2} max={8} step={0.25}
            format={fmtPct}
            baselineValue={baseline.withdrawalRate}
            onChange={update("withdrawalRate")}
          />
        </div>

        {/* Delta summary */}
        <div>
          <p className="text-xs font-bold uppercase text-muted-foreground mb-3">Impact Summary</p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <DeltaCard label="Nest Egg at Retirement" baseline={baselineAtRetire} scenario={scenarioAtRetire} format={fmtK} />
            <DeltaCard label="Peak Balance" baseline={baselinePeak} scenario={scenarioPeak} format={fmtK} />
            <DeltaCard label="Balance at Age 95" baseline={baselineAt95} scenario={scenarioAt95} format={fmtK} />
            <div className="p-4 bg-muted/40 rounded-xl border border-border/40">
              <p className="text-[10px] font-bold uppercase text-muted-foreground mb-1">Funds Depleted</p>
              <p className="text-lg font-display font-bold text-foreground">
                {scenarioDeplete ? `Age ${scenarioDeplete}` : "Never"}
              </p>
              {baselineDeplete !== scenarioDeplete && (
                <p className={`text-xs font-semibold mt-1 flex items-center gap-1 ${
                  !scenarioDeplete ? "text-emerald-500" :
                  !baselineDeplete ? "text-red-500" :
                  scenarioDeplete > baselineDeplete ? "text-emerald-500" : "text-red-500"
                }`}>
                  {!scenarioDeplete ? "✓ Funds last lifetime" :
                   !baselineDeplete ? "⚠ Now depletes" :
                   scenarioDeplete > baselineDeplete
                     ? `+${scenarioDeplete - baselineDeplete} yrs later`
                     : `${scenarioDeplete - baselineDeplete} yrs earlier`}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Chart */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <p className="text-xs font-bold uppercase text-muted-foreground">Glidepath Comparison</p>
            <div className="flex items-center gap-4 text-xs text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <span className="w-6 h-0.5 bg-border inline-block rounded" style={{ borderTop: "2px dashed hsl(var(--muted-foreground))" }} />
                Baseline
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-6 h-0.5 bg-primary inline-block rounded" />
                Scenario
              </span>
            </div>
          </div>
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="scenGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="baseGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#94a3b8" stopOpacity={0.15} />
                    <stop offset="95%" stopColor="#94a3b8" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={isDark ? "hsl(217.2,32.6%,22%)" : "#e5e7eb"} />
                <XAxis
                  dataKey="age"
                  tick={{ fill: tickColor, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  label={{ value: "Age", position: "insideBottom", offset: -3, fill: tickColor, fontSize: 11 }}
                />
                <YAxis
                  tickFormatter={fmtK}
                  tick={{ fill: tickColor, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  width={58}
                />
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(val: number, name: string) => [fmtK(val), name === "baseline" ? "Baseline" : "Scenario"]}
                  labelFormatter={(age) => `Age ${age}`}
                />
                {/* Baseline retirement age line */}
                <ReferenceLine
                  x={baseline.retirementAge}
                  stroke="#94a3b8"
                  strokeDasharray="4 4"
                  label={{ value: `Retire ${baseline.retirementAge}`, fill: tickColor, fontSize: 10, position: "top" }}
                />
                {/* Scenario retirement age line (only if different) */}
                {scenario.retirementAge !== baseline.retirementAge && (
                  <ReferenceLine
                    x={scenario.retirementAge}
                    stroke="hsl(var(--primary))"
                    strokeDasharray="4 4"
                    label={{ value: `Retire ${scenario.retirementAge}`, fill: "hsl(var(--primary))", fontSize: 10, position: "insideTopRight" }}
                  />
                )}
                <Area
                  type="monotone"
                  dataKey="baseline"
                  stroke="#94a3b8"
                  strokeWidth={2}
                  strokeDasharray="6 3"
                  fill="url(#baseGrad)"
                  dot={false}
                />
                <Area
                  type="monotone"
                  dataKey="scenario"
                  stroke="hsl(var(--primary))"
                  strokeWidth={2.5}
                  fill="url(#scenGrad)"
                  dot={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <p className="text-xs text-muted-foreground italic mt-1 text-center">
            Dashed line = your baseline profile · Solid line = scenario adjustments
          </p>
        </div>
      </div>
    </div>
  );
}
