/**
 * T005 — Monte Carlo Simulation (Pro tier)
 *
 * Runs N=1000 simulations using log-normal annual returns
 * derived from the user's expected return + risk tolerance volatility.
 *
 * Displays:
 *   1. Percentile fan chart (10th / 25th / 50th / 75th / 90th)
 *   2. Success rate gauge (% of sims ending with $1+ at age 95)
 *   3. Outcome histogram at retirement age
 *   4. Key risk metrics: Median, worst-10%, best-10%, median depletion age
 */

import { useState, useMemo } from "react";
import {
  AreaChart, Area, BarChart, Bar,
  XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, ReferenceLine, Cell,
} from "recharts";
import { Dices, RefreshCw, Info } from "lucide-react";
import { useTheme } from "@/components/ThemeProvider";

// ─── Types ────────────────────────────────────────────────────────────────────

interface MonteCarloProps {
  intake: any;
  portfolioValue: number;
  retirementSavings: number;
  totalAssets: number;
}

// ─── Simulation engine ────────────────────────────────────────────────────────

const SIMS = 1000;

/** Box-Muller transform: standard normal */
function randn(): number {
  let u = 0, v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
}

/** Annualised volatility from risk tolerance */
function sigmaFromRisk(risk: string): number {
  switch (risk?.toLowerCase()) {
    case "conservative": return 0.08;
    case "aggressive":   return 0.20;
    default:             return 0.14; // moderate
  }
}

interface SimResult {
  /** Balance at each age from currentAge to 95 */
  path: number[];
  success: boolean;
  depletionAge: number | null;
  balanceAtRetirement: number;
}

function runSimulations(
  startBalance: number,
  currentAge: number,
  retirementAge: number,
  mu: number,           // mean annual return (decimal)
  sigma: number,        // annual std dev (decimal)
  monthlyContrib: number,
  monthlyExpenses: number,
  inflationRate: number,
  withdrawalRate: number,
  yourSS: number,
  spouseSS: number,
  ssStartAge: number,
  spouseSSStartAge: number | null,
): SimResult[] {
  const endAge = 95;
  const years = endAge - currentAge;
  const results: SimResult[] = [];

  // Pre-compute log-normal params
  const logMu = Math.log(1 + mu) - 0.5 * sigma * sigma;
  const logSigma = sigma;

  for (let s = 0; s < SIMS; s++) {
    let balance = startBalance;
    let depletionAge: number | null = null;
    let balanceAtRetirement = 0;
    const path: number[] = [];

    for (let yr = 0; yr <= years; yr++) {
      const age = currentAge + yr;
      path.push(Math.max(0, Math.round(balance)));

      if (age === retirementAge) balanceAtRetirement = balance;
      if (balance <= 0 && depletionAge === null) depletionAge = age;

      // Draw annual return
      const annualReturn = Math.exp(logMu + logSigma * randn()) - 1;
      const inflMult = Math.pow(1 + inflationRate, yr);

      if (age < retirementAge) {
        balance = balance * (1 + annualReturn) + monthlyContrib * 12;
      } else {
        if (balance <= 0) { balance = 0; continue; }
        const annualExp = monthlyExpenses * 12 * inflMult;
        const hasUserSS = age >= ssStartAge;
        const hasSpouseSS = spouseSSStartAge !== null && age >= spouseSSStartAge;
        const ssAnnual = ((hasUserSS ? yourSS : 0) + (hasSpouseSS ? spouseSS : 0)) * 12;
        const expensesToCover = Math.max(0, annualExp - ssAnnual);
        balance = Math.max(0, balance * (1 + annualReturn) - expensesToCover);
      }
    }

    results.push({
      path,
      success: balance > 0,
      depletionAge,
      balanceAtRetirement,
    });
  }
  return results;
}

/** Get percentile value from sorted array */
function pct(sorted: number[], p: number): number {
  const idx = Math.max(0, Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length)));
  return sorted[idx];
}

// ─── Gauge component ──────────────────────────────────────────────────────────

function SuccessGauge({ rate }: { rate: number }) {
  const angle = -135 + (rate / 100) * 270;
  const color = rate >= 90 ? "#10b981" : rate >= 75 ? "#f59e0b" : rate >= 60 ? "#f97316" : "#ef4444";
  const label = rate >= 90 ? "Excellent" : rate >= 75 ? "Good" : rate >= 60 ? "Fair" : "At Risk";

  // SVG arc
  const cx = 100, cy = 100, r = 75;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const arcPath = (startDeg: number, endDeg: number, radius: number) => {
    const s = toRad(startDeg);
    const e = toRad(endDeg);
    return `M ${cx + radius * Math.cos(s)} ${cy + radius * Math.sin(s)} A ${radius} ${radius} 0 ${endDeg - startDeg > 180 ? 1 : 0} 1 ${cx + radius * Math.cos(e)} ${cy + radius * Math.sin(e)}`;
  };

  return (
    <div className="flex flex-col items-center">
      <svg viewBox="0 0 200 130" className="w-48">
        {/* Track */}
        <path d={arcPath(-225, 45, r)} fill="none" stroke="hsl(var(--muted))" strokeWidth={14} strokeLinecap="round" />
        {/* Fill */}
        <path
          d={arcPath(-225, -225 + (rate / 100) * 270, r)}
          fill="none"
          stroke={color}
          strokeWidth={14}
          strokeLinecap="round"
        />
        {/* Needle */}
        <line
          x1={cx}
          y1={cy}
          x2={cx + 60 * Math.cos(toRad(-225 + (rate / 100) * 270))}
          y2={cy + 60 * Math.sin(toRad(-225 + (rate / 100) * 270))}
          stroke={color}
          strokeWidth={3}
          strokeLinecap="round"
        />
        <circle cx={cx} cy={cy} r={5} fill={color} />
        {/* Labels */}
        <text x={cx} y={cy + 28} textAnchor="middle" fontSize={28} fontWeight="700" fill={color}>{rate}%</text>
        <text x={cx} y={cy + 44} textAnchor="middle" fontSize={11} fill="hsl(var(--muted-foreground))">{label}</text>
        <text x={34} y={116} textAnchor="middle" fontSize={10} fill="hsl(var(--muted-foreground))">0%</text>
        <text x={166} y={116} textAnchor="middle" fontSize={10} fill="hsl(var(--muted-foreground))">100%</text>
      </svg>
      <p className="text-xs text-muted-foreground -mt-2 text-center">
        Success Rate — funds lasting to age 95
      </p>
    </div>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

export function MonteCarloPanel({ intake, portfolioValue, retirementSavings, totalAssets }: MonteCarloProps) {
  const { theme } = useTheme();
  const isDark = theme === "dark";
  const [runKey, setRunKey] = useState(0); // bump to re-run

  const currentAge      = Number(intake?.age || 40);
  const retirementAge   = Number(intake?.targetRetirementAge || 65);
  const mu              = Number(intake?.expectedAnnualReturn || 7) / 100;
  const inflationRate   = Number(intake?.inflationRate || 3) / 100;
  const monthlyContrib  = Number(intake?.monthlyRetirementContribution || 0);
  const monthlyExpenses = Number(intake?.monthlyRetirementExpenses || intake?.monthlyExpenses || 4000);
  const withdrawalRate  = Number(intake?.withdrawalRate || 4) / 100;
  const yourSS          = Number(intake?.socialSecurityAmount || 0);
  const spouseSS        = Number(intake?.spouseSocialSecurityAmount || 0);
  const ssStartAge      = intake?.socialSecurityStartAge
    ? Number(intake.socialSecurityStartAge)
    : currentAge + Number(intake?.yearsUntilSocialSecurity || 10);
  const spouseSSStartAge: number | null = intake?.spouseSocialSecurityStartAge
    ? Number(intake.spouseSocialSecurityStartAge)
    : null;
  const sigma = sigmaFromRisk(intake?.riskTolerance);

  // Simulations use liquid assets: investments + cash buffer (physical assets excluded)
  const cashBuffer = Number(intake?.monthlySavingsRate || 0);
  const startBalance = portfolioValue + retirementSavings + cashBuffer;

  // ── Run simulations ───────────────────────────────────────────────────────
  const { fanData, histogram, successRate, metrics } = useMemo(() => {
    const results = runSimulations(
      startBalance, currentAge, retirementAge,
      mu, sigma,
      monthlyContrib, monthlyExpenses, inflationRate, withdrawalRate,
      yourSS, spouseSS, ssStartAge, spouseSSStartAge,
    );

    const endAge = 95;
    const years = endAge - currentAge;

    // Build per-year percentile arrays
    const fanData: Array<{
      age: number;
      p10: number; p25: number; p50: number; p75: number; p90: number;
    }> = [];
    const step = Math.max(1, Math.floor((years + 1) / 25));
    for (let yr = 0; yr <= years; yr += step) {
      const age = currentAge + yr;
      const vals = results.map(r => r.path[yr] ?? 0).sort((a, b) => a - b);
      fanData.push({
        age,
        p10: pct(vals, 10),
        p25: pct(vals, 25),
        p50: pct(vals, 50),
        p75: pct(vals, 75),
        p90: pct(vals, 90),
      });
    }

    // Histogram of balances at retirement
    const atRetire = results.map(r => r.balanceAtRetirement).filter(v => v > 0);
    const maxVal = Math.max(...atRetire);
    const binCount = 20;
    const binSize = maxVal / binCount;
    const bins = Array.from({ length: binCount }, (_, i) => ({
      label: Math.round((i + 0.5) * binSize),
      count: 0,
    }));
    atRetire.forEach(v => {
      const idx = Math.min(binCount - 1, Math.floor(v / binSize));
      bins[idx].count++;
    });

    // Metrics
    const successRate = Math.round((results.filter(r => r.success).length / SIMS) * 100);
    const finalBalances = results.map(r => r.path[years] ?? 0).sort((a, b) => a - b);
    const depletionAges = results.filter(r => r.depletionAge !== null).map(r => r.depletionAge!);

    const metrics = {
      median: pct(finalBalances, 50),
      worst10: pct(finalBalances, 10),
      best10:  pct(finalBalances, 90),
      medianAtRetire: pct(atRetire.sort((a, b) => a - b), 50),
      depletionPct: Math.round((depletionAges.length / SIMS) * 100),
      medianDepletion: depletionAges.length > 0
        ? pct(depletionAges.sort((a, b) => a - b), 50)
        : null,
    };

    return { fanData, histogram: bins, successRate, metrics };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runKey, startBalance, currentAge, retirementAge, mu, sigma, monthlyContrib, monthlyExpenses, inflationRate, withdrawalRate, yourSS, spouseSS, ssStartAge]);

  // ── Chart styles ──────────────────────────────────────────────────────────
  const tooltipStyle = {
    borderRadius: "12px",
    backgroundColor: isDark ? "hsl(224, 40%, 14%)" : "#fff",
    border: isDark ? "1px solid hsl(217.2, 32.6%, 22%)" : "1px solid #e5e7eb",
    color: isDark ? "hsl(210, 40%, 98%)" : "hsl(222, 47%, 11%)",
    fontSize: "12px",
  };
  const tickColor = isDark ? "hsl(215, 20.2%, 65.1%)" : "hsl(215.4, 16.3%, 46.9%)";

  const fmtK = (n: number) => {
    if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(1)}M`;
    if (n >= 1_000) return `$${(n / 1_000).toFixed(0)}k`;
    return `$${Math.round(n)}`;
  };

  return (
    <div className="glass-panel rounded-2xl overflow-hidden">
      {/* Header */}
      <div className="p-6 pb-4 border-b border-border/50 flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Dices size={18} className="text-primary" />
            <h3 className="font-display font-bold text-xl text-foreground">Monte Carlo Simulation</h3>
            <span className="text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 rounded-full bg-orange-500/10 text-orange-600 dark:text-orange-400 border border-orange-500/20">Pro</span>
          </div>
          <p className="text-sm text-muted-foreground">
            {SIMS.toLocaleString()} simulations using randomized annual returns ({(mu * 100).toFixed(1)}% mean ± {(sigma * 100).toFixed(0)}% volatility based on your risk profile).
          </p>
        </div>
        <button
          onClick={() => setRunKey(k => k + 1)}
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-border text-muted-foreground hover:text-foreground hover:bg-muted transition-colors shrink-0"
          title="Re-run simulations"
        >
          <RefreshCw size={12} />
          Re-run
        </button>
      </div>

      <div className="p-6 space-y-8">
        {/* Success gauge + metrics */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
          <SuccessGauge rate={successRate} />

          <div className="grid grid-cols-2 gap-3">
            {[
              { label: "Median at Age 95", value: fmtK(metrics.median), sub: "50th percentile outcome", color: "text-foreground" },
              { label: "Worst 10% Outcome", value: fmtK(metrics.worst10), sub: "10th percentile", color: "text-red-500" },
              { label: "Best 10% Outcome", value: fmtK(metrics.best10), sub: "90th percentile", color: "text-emerald-500" },
              {
                label: metrics.medianDepletion ? "Median Depletion Age" : "Depletion Risk",
                value: metrics.medianDepletion ? `Age ${metrics.medianDepletion}` : "None",
                sub: `${metrics.depletionPct}% of simulations depleted`,
                color: metrics.depletionPct > 25 ? "text-red-500" : metrics.depletionPct > 10 ? "text-amber-500" : "text-emerald-500",
              },
            ].map(({ label, value, sub, color }) => (
              <div key={label} className="p-3 bg-muted/40 rounded-xl border border-border/40">
                <p className="text-[10px] font-bold uppercase text-muted-foreground mb-1">{label}</p>
                <p className={`text-xl font-display font-bold ${color}`}>{value}</p>
                <p className="text-[10px] text-muted-foreground mt-0.5">{sub}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Percentile fan chart */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <p className="text-xs font-bold uppercase text-muted-foreground">Percentile Fan Chart</p>
            <div className="flex items-center gap-3 text-[10px] text-muted-foreground flex-wrap justify-end">
              {[
                { label: "90th", color: "#10b981" },
                { label: "75th", color: "#6366f1" },
                { label: "50th (median)", color: "#f59e0b" },
                { label: "25th", color: "#f97316" },
                { label: "10th", color: "#ef4444" },
              ].map(({ label, color }) => (
                <span key={label} className="flex items-center gap-1">
                  <span className="w-4 h-0.5 inline-block rounded" style={{ backgroundColor: color }} />
                  {label}
                </span>
              ))}
            </div>
          </div>
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={fanData} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
                <defs>
                  {[
                    { id: "g90", color: "#10b981" },
                    { id: "g75", color: "#6366f1" },
                    { id: "g50", color: "#f59e0b" },
                    { id: "g25", color: "#f97316" },
                    { id: "g10", color: "#ef4444" },
                  ].map(({ id, color }) => (
                    <linearGradient key={id} id={id} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={color} stopOpacity={0.18} />
                      <stop offset="95%" stopColor={color} stopOpacity={0} />
                    </linearGradient>
                  ))}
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
                  formatter={(val: number, name: string) => {
                    const labels: Record<string, string> = { p90: "90th pct", p75: "75th pct", p50: "Median", p25: "25th pct", p10: "10th pct" };
                    return [fmtK(val), labels[name] ?? name];
                  }}
                  labelFormatter={(age) => `Age ${age}`}
                />
                <ReferenceLine
                  x={retirementAge}
                  stroke="hsl(var(--muted-foreground))"
                  strokeDasharray="5 5"
                  label={{ value: `Retire ${retirementAge}`, fill: tickColor, fontSize: 10, position: "top" }}
                />
                <Area type="monotone" dataKey="p90" stroke="#10b981" strokeWidth={1.5} fill="url(#g90)" dot={false} />
                <Area type="monotone" dataKey="p75" stroke="#6366f1" strokeWidth={1.5} fill="url(#g75)" dot={false} />
                <Area type="monotone" dataKey="p50" stroke="#f59e0b" strokeWidth={2.5} fill="url(#g50)" dot={false} />
                <Area type="monotone" dataKey="p25" stroke="#f97316" strokeWidth={1.5} fill="url(#g25)" dot={false} />
                <Area type="monotone" dataKey="p10" stroke="#ef4444" strokeWidth={1.5} fill="url(#g10)" dot={false} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Histogram of balances at retirement */}
        <div>
          <p className="text-xs font-bold uppercase text-muted-foreground mb-3">
            Distribution of Nest Egg at Retirement (Age {retirementAge})
          </p>
          <div className="h-[200px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={histogram} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={isDark ? "hsl(217.2,32.6%,22%)" : "#e5e7eb"} />
                <XAxis
                  dataKey="label"
                  tickFormatter={fmtK}
                  tick={{ fill: tickColor, fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                  interval="preserveStartEnd"
                />
                <YAxis
                  tick={{ fill: tickColor, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  label={{ value: "# of sims", angle: -90, position: "insideLeft", fill: tickColor, fontSize: 10 }}
                />
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(val: number) => [`${val} simulations`, "Count"]}
                  labelFormatter={(v) => `~${fmtK(Number(v))}`}
                />
                {histogram.map((entry, i) => {
                  const pct = i / histogram.length;
                  const color = pct < 0.2 ? "#ef4444" : pct < 0.4 ? "#f97316" : pct < 0.6 ? "#f59e0b" : pct < 0.8 ? "#6366f1" : "#10b981";
                  return <Cell key={i} fill={color} opacity={0.8} />;
                })}
                <Bar dataKey="count" radius={[3, 3, 0, 0]}>
                  {histogram.map((_, i) => {
                    const p = i / histogram.length;
                    const color = p < 0.2 ? "#ef4444" : p < 0.4 ? "#f97316" : p < 0.6 ? "#f59e0b" : p < 0.8 ? "#6366f1" : "#10b981";
                    return <Cell key={i} fill={color} opacity={0.85} />;
                  })}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <p className="text-xs text-muted-foreground italic mt-1 text-center">
            Distribution of {SIMS.toLocaleString()} simulated nest egg values at age {retirementAge} — left tail = poor outcomes, right = strong
          </p>
        </div>

        {/* Methodology note */}
        <div className="p-3 rounded-xl bg-indigo-500/5 border border-indigo-500/20 text-xs text-indigo-700 dark:text-indigo-300 flex items-start gap-2">
          <Info size={14} className="shrink-0 mt-0.5" />
          <span>
            Simulations use log-normal annual returns with μ={( (mu - 0.5 * sigma * sigma) * 100).toFixed(1)}% and σ={( sigma * 100).toFixed(0)}% (derived from your {intake?.riskTolerance || "moderate"} risk tolerance). Each run draws an independent random return for every year of every simulation. Results are for educational illustration only — actual returns will differ. Click Re-run to see a new set of {SIMS.toLocaleString()} simulations.
          </span>
        </div>
      </div>
    </div>
  );
}
