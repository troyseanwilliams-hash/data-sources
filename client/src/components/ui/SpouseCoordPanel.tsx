/**
 * T007 — Spousal Coordination Planning (Pro tier)
 *
 * Shows:
 *   1. Dual-timeline: side-by-side life events for both spouses
 *   2. SS claiming strategy optimizer (age 62 / FRA / 70 comparison)
 *   3. Income gap bridge — period between staggered retirements
 *   4. Survivor benefit analysis — what the surviving spouse receives
 *   5. Coordinated retirement income table
 */

import { useMemo, useState } from "react";
import {
  BarChart, Bar, LineChart, Line,
  XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, ReferenceLine, Cell, Legend,
} from "recharts";
import { Users, ChevronDown, ChevronUp, Info, Heart, AlertTriangle, TrendingUp } from "lucide-react";
import { useTheme } from "@/components/ThemeProvider";

// ─── Types ────────────────────────────────────────────────────────────────────

interface SpouseCoordProps {
  intake: any;
  portfolioValue: number;
  retirementSavings: number;
  totalAssets: number;
}

// ─── SS benefit adjustments ───────────────────────────────────────────────────
// FRA = 67 for born 1960+; adjust ±8%/yr from FRA
function ssBenefitAtAge(baseBenefit: number, claimAge: number, fra = 67): number {
  const diff = claimAge - fra;
  if (diff === 0) return baseBenefit;
  if (diff > 0) return baseBenefit * (1 + 0.08 * Math.min(diff, 3)); // max +24% at 70
  // Early: -5/9% per month for first 36 months, -5/12% per month beyond
  const months = Math.abs(diff) * 12;
  const earlyReduction = Math.min(months, 36) * (5 / 900) + Math.max(0, months - 36) * (5 / 1200);
  return baseBenefit * (1 - earlyReduction);
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function fmtK(n: number) {
  if (Math.abs(n) >= 1_000_000) return `$${(n / 1_000_000).toFixed(1)}M`;
  if (Math.abs(n) >= 1_000) return `$${(n / 1_000).toFixed(0)}k`;
  return `$${Math.round(n)}`;
}
function fmt(n: number) { return `$${Math.abs(Math.round(n)).toLocaleString()}`; }

function SectionHeader({ title, subtitle, icon, open, onToggle }: {
  title: string; subtitle: string; icon: React.ReactNode;
  open: boolean; onToggle: () => void;
}) {
  return (
    <button onClick={onToggle} className="w-full flex items-center justify-between p-4 rounded-xl bg-muted/40 hover:bg-muted/60 transition-colors text-left">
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

// ─── Timeline component ───────────────────────────────────────────────────────

function DualTimeline({
  yourAge, spouseAge, yourRetireAge, spouseRetireAge,
  yourSSAge, spouseSSAge, medicareAge,
}: {
  yourAge: number; spouseAge: number;
  yourRetireAge: number; spouseRetireAge: number;
  yourSSAge: number; spouseSSAge: number;
  medicareAge: number;
}) {
  const minAge = Math.min(yourAge, spouseAge);
  const maxAge = Math.max(yourRetireAge, spouseRetireAge, yourSSAge, spouseSSAge) + 5;

  const toX = (age: number, currentAge: number) => {
    const calendarYear = (age - currentAge); // years from now
    return ((calendarYear) / (maxAge - minAge)) * 100;
  };

  const yourEvents = [
    { age: yourRetireAge, label: "You Retire", color: "#6366f1", y: 30 },
    { age: yourSSAge, label: "Your SS", color: "#10b981", y: 30 },
    { age: medicareAge, label: "Medicare", color: "#f59e0b", y: 30 },
  ].filter(e => e.age >= yourAge);

  const spouseEvents = [
    { age: spouseRetireAge, label: "Spouse Retires", color: "#ec4899", y: 70 },
    { age: spouseSSAge, label: "Spouse SS", color: "#10b981", y: 70 },
    { age: medicareAge + (spouseAge - yourAge), label: "Spouse Medicare", color: "#f59e0b", y: 70 },
  ].filter(e => e.age >= spouseAge);

  return (
    <div className="bg-muted/30 rounded-xl p-4 border border-border/40">
      <div className="flex gap-4 mb-3 text-xs">
        <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-full bg-indigo-500 inline-block" /> You (age {yourAge})</span>
        <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-full bg-pink-500 inline-block" /> Spouse (age {spouseAge})</span>
      </div>
      <svg viewBox="0 0 100 100" className="w-full" style={{ height: "120px" }} preserveAspectRatio="none">
        {/* Your timeline */}
        <line x1="0" y1="30" x2="100" y2="30" stroke="#6366f1" strokeWidth="0.5" opacity="0.4" />
        {/* Spouse timeline */}
        <line x1="0" y1="70" x2="100" y2="70" stroke="#ec4899" strokeWidth="0.5" opacity="0.4" />

        {yourEvents.map(e => {
          const x = toX(e.age, yourAge);
          return (
            <g key={`y-${e.age}`}>
              <circle cx={x} cy={e.y} r="1.8" fill={e.color} />
              <line x1={x} y1={e.y + 2} x2={x} y2={e.y + 15} stroke={e.color} strokeWidth="0.5" strokeDasharray="1 1" />
              <text x={x} y={e.y + 22} textAnchor="middle" fontSize="3.5" fill={e.color} fontWeight="600">{e.label}</text>
              <text x={x} y={e.y + 26} textAnchor="middle" fontSize="3" fill="hsl(215,20%,55%)">{e.age}</text>
            </g>
          );
        })}

        {spouseEvents.map(e => {
          const x = toX(e.age, spouseAge);
          return (
            <g key={`s-${e.age}`}>
              <circle cx={x} cy={e.y} r="1.8" fill={e.color} />
              <line x1={x} y1={e.y - 2} x2={x} y2={e.y - 15} stroke={e.color} strokeWidth="0.5" strokeDasharray="1 1" />
              <text x={x} y={e.y - 18} textAnchor="middle" fontSize="3.5" fill={e.color} fontWeight="600">{e.label}</text>
              <text x={x} y={e.y - 14} textAnchor="middle" fontSize="3" fill="hsl(215,20%,55%)">{e.age}</text>
            </g>
          );
        })}
      </svg>
      <div className="flex justify-between text-[10px] text-muted-foreground mt-1">
        <span>Today</span>
        <span>→ Time →</span>
        <span>Future</span>
      </div>
    </div>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

export function SpouseCoordPanel({ intake, portfolioValue, retirementSavings, totalAssets }: SpouseCoordProps) {
  const { theme } = useTheme();
  const isDark = theme === "dark";

  const [timelineOpen, setTimelineOpen] = useState(true);
  const [ssOpen, setSsOpen]     = useState(false);
  const [gapOpen, setGapOpen]   = useState(false);
  const [survivorOpen, setSurvivorOpen] = useState(false);

  // ── Inputs ────────────────────────────────────────────────────────────────
  const yourAge           = Number(intake?.age || 45);
  const spouseAge         = Number(intake?.spouseAge || 43);
  const yourRetireAge     = Number(intake?.targetRetirementAge || 65);
  const spouseRetireAge   = Number(intake?.spouseTargetRetirementAge || yourRetireAge);
  const medicareAge       = Number(intake?.medicareEligibilityAge || 65);
  const inflationRate     = Number(intake?.inflationRate || 3) / 100;
  const annualReturn      = Number(intake?.expectedAnnualReturn || 7) / 100;
  const monthlyExpenses   = Number(intake?.monthlyRetirementExpenses || intake?.monthlyExpenses || 4000);

  // SS base benefits (at FRA)
  const yourSSBase   = Number(intake?.socialSecurityAmount || 0);
  const spouseSSBase = Number(intake?.spouseSocialSecurityAmount || 0);

  // Planned SS start ages
  const yourSSPlanned   = intake?.socialSecurityStartAge
    ? Number(intake.socialSecurityStartAge)
    : yourAge + Number(intake?.yearsUntilSocialSecurity || 10);
  const spouseSSPlanned = intake?.spouseSocialSecurityStartAge
    ? Number(intake.spouseSocialSecurityStartAge)
    : (intake?.spouseYearsUntilSocialSecurity != null
        ? spouseAge + Number(intake.spouseYearsUntilSocialSecurity)
        : yourSSPlanned);

  const FRA = 67;
  const hasSpouse = spouseAge > 0 && (spouseSSBase > 0 || spouseRetireAge > 0);

  // ── SS claiming strategy comparison ─────────────────────────────────────
  // Compare claiming at 62, FRA (67), and 70 for each spouse
  const ssOptions = [62, 67, 70];
  const breakEvenAge = (early: number, delayed: number, claimEarly: number, claimDelayed: number): number => {
    // months of lower benefit vs higher benefit
    const monthlyDiff = (delayed - early) / 12;
    const costOfWaiting = (claimDelayed - claimEarly) * early; // months * monthly benefit lost
    return claimDelayed + Math.ceil(costOfWaiting / monthlyDiff / 12);
  };

  const yourSSStrategies = ssOptions.map(age => ({
    claimAge: age,
    monthly: Math.round(ssBenefitAtAge(yourSSBase, age, FRA)),
    annual: Math.round(ssBenefitAtAge(yourSSBase, age, FRA) * 12),
    label: age === 62 ? "Early (62)" : age === 67 ? "FRA (67)" : "Max (70)",
  }));

  const spouseSSStrategies = ssOptions.map(age => ({
    claimAge: age,
    monthly: Math.round(ssBenefitAtAge(spouseSSBase, age, FRA)),
    annual: Math.round(ssBenefitAtAge(spouseSSBase, age, FRA) * 12),
    label: age === 62 ? "Early (62)" : age === 67 ? "FRA (67)" : "Max (70)",
  }));

  // Planned amounts
  const yourSSMonthly   = Math.round(ssBenefitAtAge(yourSSBase, yourSSPlanned, FRA));
  const spouseSSMonthly = Math.round(ssBenefitAtAge(spouseSSBase, spouseSSPlanned, FRA));

  // Break-even between FRA and 70 for each
  const yourBreakEven   = yourSSBase > 0 ? breakEvenAge(yourSSStrategies[1].monthly, yourSSStrategies[2].monthly, 67, 70) : null;
  const spouseBreakEven = spouseSSBase > 0 ? breakEvenAge(spouseSSStrategies[1].monthly, spouseSSStrategies[2].monthly, 67, 70) : null;

  // Cumulative SS chart: total household SS at each claim scenario
  const ssComparisonData = ssOptions.map(yourAge => ssOptions.map(spouseAge => ({
    yourAge, spouseAge,
    monthly: Math.round(ssBenefitAtAge(yourSSBase, yourAge, FRA) + ssBenefitAtAge(spouseSSBase, spouseAge, FRA)),
  }))).flat().map(d => ({
    name: `You ${d.yourAge} / Sp ${d.spouseAge}`,
    monthly: d.monthly,
    isPlanned: d.yourAge === yourSSPlanned && d.spouseAge === spouseSSPlanned,
  }));

  // ── Income gap analysis ──────────────────────────────────────────────────
  const earlierRetire  = Math.min(yourRetireAge, spouseRetireAge);
  const laterRetire    = Math.max(yourRetireAge, spouseRetireAge);
  const gapYears       = laterRetire - earlierRetire;
  const firstToRetireIsYou = yourRetireAge <= spouseRetireAge;

  const yourCurrentMonthly  = Number(intake?.currentIncome || 0);
  const spouseCurrentMonthly = Number(intake?.spouseCurrentIncome || 0);
  const incomeStillWorking  = firstToRetireIsYou ? spouseCurrentMonthly : yourCurrentMonthly;
  const monthlyExpInflated  = monthlyExpenses * Math.pow(1 + inflationRate, gapYears);

  const gapIncomeShortfall = Math.max(0, monthlyExpInflated - incomeStillWorking / 12);

  // Nest egg needed to cover gap
  const gapNestEgg = gapIncomeShortfall * 12 * gapYears;

  // ── Survivor benefit ─────────────────────────────────────────────────────
  // Survivor gets higher of their own benefit or 100% of deceased's benefit
  const survivorBenefitIfYouDie    = Math.max(spouseSSMonthly, yourSSMonthly); // spouse gets your higher amount
  const survivorBenefitIfSpouseDies = Math.max(yourSSMonthly, spouseSSMonthly);
  const expenseReductionSurvivor   = 0.75; // expenses drop ~25% for single person

  const survivorIncomeIfYouDie    = survivorBenefitIfYouDie;
  const survivorIncomeIfSpouseDies = survivorBenefitIfSpouseDies;
  const survivorExpenses           = monthlyExpenses * expenseReductionSurvivor;

  const survivorShortfallYouDie    = Math.max(0, survivorExpenses - survivorIncomeIfYouDie);
  const survivorShortfallSpouseDies = Math.max(0, survivorExpenses - survivorIncomeIfSpouseDies);

  // ── Coordinated income table ─────────────────────────────────────────────
  const coordRows = useMemo(() => {
    const rows: Array<{
      year: number; yourAge: number; spouseAge: number;
      yourWorking: boolean; spouseWorking: boolean;
      yourIncome: number; spouseIncome: number;
      yourSS: number; spouseSS: number;
      totalIncome: number; expenses: number; surplus: number;
    }> = [];

    for (let yr = 0; yr <= 25; yr++) {
      const ya = yourAge + yr;
      const sa = spouseAge + yr;
      const inflMult = Math.pow(1 + inflationRate, yr);
      const yourWorking  = ya < yourRetireAge;
      const spouseWorking = sa < spouseRetireAge;
      const yourInc  = yourWorking  ? yourCurrentMonthly / 12 * 12 : 0;
      const spouseInc = spouseWorking ? spouseCurrentMonthly / 12 * 12 : 0;
      const yourSSAmt   = ya >= yourSSPlanned   ? yourSSMonthly * 12   : 0;
      const spouseSSAmt = sa >= spouseSSPlanned ? spouseSSMonthly * 12 : 0;
      const totalIncome = yourInc + spouseInc + yourSSAmt + spouseSSAmt;
      const expenses    = monthlyExpenses * 12 * inflMult;
      rows.push({
        year: new Date().getFullYear() + yr,
        yourAge: ya, spouseAge: sa,
        yourWorking, spouseWorking,
        yourIncome: Math.round(yourInc), spouseIncome: Math.round(spouseInc),
        yourSS: Math.round(yourSSAmt), spouseSS: Math.round(spouseSSAmt),
        totalIncome: Math.round(totalIncome), expenses: Math.round(expenses),
        surplus: Math.round(totalIncome - expenses),
      });
    }
    return rows;
  }, [yourAge, spouseAge, yourRetireAge, spouseRetireAge, yourCurrentMonthly, spouseCurrentMonthly, yourSSPlanned, spouseSSPlanned, yourSSMonthly, spouseSSMonthly, monthlyExpenses, inflationRate]);

  // ── Chart styles ─────────────────────────────────────────────────────────
  const ts = {
    borderRadius: "12px",
    backgroundColor: isDark ? "hsl(224, 40%, 14%)" : "#fff",
    border: isDark ? "1px solid hsl(217.2, 32.6%, 22%)" : "1px solid #e5e7eb",
    color: isDark ? "hsl(210, 40%, 98%)" : "hsl(222, 47%, 11%)",
    fontSize: "12px",
  };
  const tc = isDark ? "hsl(215, 20.2%, 65.1%)" : "hsl(215.4, 16.3%, 46.9%)";

  if (!hasSpouse) {
    return (
      <div className="glass-panel rounded-2xl p-8 text-center">
        <Users size={40} className="mx-auto mb-4 text-muted-foreground opacity-40" />
        <h3 className="font-display font-bold text-xl mb-2">Spousal Coordination Planning</h3>
        <p className="text-muted-foreground text-sm max-w-md mx-auto">
          No spouse information detected in your profile. Update your profile with spouse age, retirement age, and Social Security details to unlock this feature.
        </p>
      </div>
    );
  }

  return (
    <div className="glass-panel rounded-2xl overflow-hidden">
      {/* Header */}
      <div className="p-6 pb-4 border-b border-border/50">
        <div className="flex items-center gap-2 mb-1">
          <Users size={18} className="text-primary" />
          <h3 className="font-display font-bold text-xl text-foreground">Spousal Coordination Planning</h3>
          <span className="text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 rounded-full bg-orange-500/10 text-orange-600 dark:text-orange-400 border border-orange-500/20">Pro</span>
        </div>
        <p className="text-sm text-muted-foreground">Coordinating two retirements, two Social Security strategies, and survivor protection for your household.</p>

        {/* Quick stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4">
          {[
            { label: "Age Gap", value: `${Math.abs(yourAge - spouseAge)} yrs`, sub: yourAge > spouseAge ? "You're older" : spouseAge > yourAge ? "Spouse is older" : "Same age" },
            { label: "Retirement Gap", value: gapYears === 0 ? "Same year" : `${gapYears} yrs`, sub: gapYears === 0 ? "Retiring together" : `${firstToRetireIsYou ? "You" : "Spouse"} retires first` },
            { label: "Combined SS at FRA", value: fmt((yourSSStrategies[1].monthly + spouseSSStrategies[1].monthly)), sub: "Per month at age 67" },
            { label: "Max Combined SS", value: fmt(yourSSStrategies[2].monthly + spouseSSStrategies[2].monthly), sub: "Both claim at 70" },
          ].map(({ label, value, sub }) => (
            <div key={label} className="p-3 bg-muted/40 rounded-xl border border-border/40">
              <p className="text-[10px] font-bold uppercase text-muted-foreground mb-1">{label}</p>
              <p className="text-lg font-display font-bold text-foreground">{value}</p>
              <p className="text-[10px] text-muted-foreground">{sub}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="p-6 space-y-4">

        {/* Section 1 — Timeline */}
        <div className="rounded-xl border border-border/50 overflow-hidden">
          <SectionHeader
            icon={<TrendingUp size={18} />}
            title="Dual Retirement Timeline"
            subtitle="Key milestones for both spouses plotted on the same axis"
            open={timelineOpen}
            onToggle={() => setTimelineOpen(v => !v)}
          />
          {timelineOpen && (
            <div className="p-4 border-t border-border/50 space-y-4">
              <DualTimeline
                yourAge={yourAge} spouseAge={spouseAge}
                yourRetireAge={yourRetireAge} spouseRetireAge={spouseRetireAge}
                yourSSAge={yourSSPlanned} spouseSSAge={spouseSSPlanned}
                medicareAge={medicareAge}
              />
              <div className="grid grid-cols-2 gap-4 text-xs">
                <div className="space-y-2">
                  <p className="font-bold text-indigo-500 uppercase tracking-wide text-[10px]">Your Schedule</p>
                  {[
                    { label: "Retire", value: `Age ${yourRetireAge} (${yourRetireAge - yourAge} yrs)` },
                    { label: "SS Starts", value: `Age ${yourSSPlanned} → ${fmt(yourSSMonthly)}/mo` },
                    { label: "Medicare", value: `Age ${medicareAge}` },
                  ].map(({ label, value }) => (
                    <div key={label} className="flex justify-between">
                      <span className="text-muted-foreground">{label}</span>
                      <span className="font-semibold text-foreground">{value}</span>
                    </div>
                  ))}
                </div>
                <div className="space-y-2">
                  <p className="font-bold text-pink-500 uppercase tracking-wide text-[10px]">Spouse Schedule</p>
                  {[
                    { label: "Retire", value: `Age ${spouseRetireAge} (${spouseRetireAge - spouseAge} yrs)` },
                    { label: "SS Starts", value: `Age ${spouseSSPlanned} → ${fmt(spouseSSMonthly)}/mo` },
                    { label: "Medicare", value: `Age ${medicareAge + (spouseAge - yourAge)}` },
                  ].map(({ label, value }) => (
                    <div key={label} className="flex justify-between">
                      <span className="text-muted-foreground">{label}</span>
                      <span className="font-semibold text-foreground">{value}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Section 2 — SS Strategy */}
        <div className="rounded-xl border border-border/50 overflow-hidden">
          <SectionHeader
            icon={<TrendingUp size={18} />}
            title="Social Security Claiming Strategy"
            subtitle="Compare claiming at 62, FRA (67), and 70 for maximum lifetime household benefit"
            open={ssOpen}
            onToggle={() => setSsOpen(v => !v)}
          />
          {ssOpen && (
            <div className="p-4 border-t border-border/50 space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Your SS */}
                {yourSSBase > 0 && (
                  <div>
                    <p className="text-xs font-bold uppercase text-muted-foreground mb-3 text-indigo-500">Your Social Security</p>
                    <div className="space-y-2">
                      {yourSSStrategies.map(s => (
                        <div key={s.claimAge} className={`flex items-center justify-between p-3 rounded-xl border ${s.claimAge === yourSSPlanned ? "border-indigo-500/50 bg-indigo-500/5" : "border-border/40 bg-muted/30"}`}>
                          <div>
                            <span className="text-sm font-bold text-foreground">{s.label}</span>
                            {s.claimAge === yourSSPlanned && <span className="ml-2 text-[10px] font-bold text-indigo-500 bg-indigo-500/10 px-1.5 py-0.5 rounded-full">Your Plan</span>}
                          </div>
                          <div className="text-right">
                            <p className="font-bold text-foreground">{fmt(s.monthly)}<span className="text-xs text-muted-foreground">/mo</span></p>
                            <p className="text-[10px] text-muted-foreground">{fmt(s.annual)}/yr</p>
                          </div>
                        </div>
                      ))}
                    </div>
                    {yourBreakEven && (
                      <p className="text-xs text-muted-foreground mt-2 p-2 bg-muted/30 rounded-lg">
                        Break-even (FRA vs 70): <span className="font-bold text-foreground">Age {yourBreakEven}</span> — worth delaying if you expect to live past this age.
                      </p>
                    )}
                  </div>
                )}

                {/* Spouse SS */}
                {spouseSSBase > 0 && (
                  <div>
                    <p className="text-xs font-bold uppercase text-muted-foreground mb-3 text-pink-500">Spouse Social Security</p>
                    <div className="space-y-2">
                      {spouseSSStrategies.map(s => (
                        <div key={s.claimAge} className={`flex items-center justify-between p-3 rounded-xl border ${s.claimAge === spouseSSPlanned ? "border-pink-500/50 bg-pink-500/5" : "border-border/40 bg-muted/30"}`}>
                          <div>
                            <span className="text-sm font-bold text-foreground">{s.label}</span>
                            {s.claimAge === spouseSSPlanned && <span className="ml-2 text-[10px] font-bold text-pink-500 bg-pink-500/10 px-1.5 py-0.5 rounded-full">Spouse Plan</span>}
                          </div>
                          <div className="text-right">
                            <p className="font-bold text-foreground">{fmt(s.monthly)}<span className="text-xs text-muted-foreground">/mo</span></p>
                            <p className="text-[10px] text-muted-foreground">{fmt(s.annual)}/yr</p>
                          </div>
                        </div>
                      ))}
                    </div>
                    {spouseBreakEven && (
                      <p className="text-xs text-muted-foreground mt-2 p-2 bg-muted/30 rounded-lg">
                        Break-even (FRA vs 70): <span className="font-bold text-foreground">Age {spouseBreakEven}</span> — worth delaying if spouse expects to live past this age.
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* Combo comparison bar chart */}
              <div>
                <p className="text-xs font-bold uppercase text-muted-foreground mb-3">Combined Monthly SS — All Claiming Combinations</p>
                <div className="h-[200px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={ssComparisonData} margin={{ top: 5, right: 10, left: 0, bottom: 30 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={isDark ? "hsl(217.2,32.6%,22%)" : "#e5e7eb"} />
                      <XAxis dataKey="name" tick={{ fill: tc, fontSize: 9 }} axisLine={false} tickLine={false} angle={-35} textAnchor="end" interval={0} />
                      <YAxis tickFormatter={(v) => `$${v}`} tick={{ fill: tc, fontSize: 11 }} axisLine={false} tickLine={false} width={55} />
                      <Tooltip contentStyle={ts} formatter={(v: number) => [fmt(v), "Combined Monthly"]} />
                      <Bar dataKey="monthly" radius={[4, 4, 0, 0]}>
                        {ssComparisonData.map((d, i) => (
                          <Cell key={i} fill={d.isPlanned ? "#6366f1" : "#94a3b8"} opacity={d.isPlanned ? 1 : 0.5} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <p className="text-[10px] text-muted-foreground italic text-center mt-1">Indigo bar = your planned claiming ages</p>
              </div>

              <div className="p-3 rounded-xl bg-indigo-500/5 border border-indigo-500/20 text-xs text-indigo-700 dark:text-indigo-300 flex items-start gap-2">
                <Info size={14} className="shrink-0 mt-0.5" />
                <span>A common strategy: higher earner delays to 70 (maximizing survivor benefit), lower earner claims earlier at FRA to cover bridge income. Spousal benefit = 50% of higher earner's FRA amount if higher than own benefit.</span>
              </div>
            </div>
          )}
        </div>

        {/* Section 3 — Income Gap */}
        {gapYears > 0 && (
          <div className="rounded-xl border border-border/50 overflow-hidden">
            <SectionHeader
              icon={<AlertTriangle size={18} />}
              title={`Staggered Retirement Gap — ${gapYears} Year${gapYears > 1 ? "s" : ""}`}
              subtitle={`${firstToRetireIsYou ? "You retire first" : "Spouse retires first"} — ${gapYears === 1 ? "1 year" : `${gapYears} years`} of reduced household income`}
              open={gapOpen}
              onToggle={() => setGapOpen(v => !v)}
            />
            {gapOpen && (
              <div className="p-4 border-t border-border/50 space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {[
                    { label: "Gap Duration", value: `${gapYears} yr${gapYears > 1 ? "s" : ""}`, color: "text-amber-500" },
                    { label: "Monthly Shortfall", value: gapIncomeShortfall > 0 ? fmt(gapIncomeShortfall) : "None", color: gapIncomeShortfall > 0 ? "text-red-500" : "text-emerald-500" },
                    { label: "Bridge Fund Needed", value: gapNestEgg > 0 ? fmtK(gapNestEgg) : "None", color: gapNestEgg > 0 ? "text-amber-500" : "text-emerald-500" },
                  ].map(({ label, value, color }) => (
                    <div key={label} className="p-3 bg-muted/40 rounded-xl border border-border/40">
                      <p className="text-[10px] font-bold uppercase text-muted-foreground mb-1">{label}</p>
                      <p className={`text-xl font-display font-bold ${color}`}>{value}</p>
                    </div>
                  ))}
                </div>
                <div className="p-3 rounded-xl bg-amber-500/5 border border-amber-500/20 text-xs text-amber-700 dark:text-amber-300 flex items-start gap-2">
                  <Info size={14} className="shrink-0 mt-0.5" />
                  <span>
                    {firstToRetireIsYou
                      ? `When you retire at ${yourRetireAge}, the household will have ${spouseAge + (yourRetireAge - yourAge)} years until your spouse retires at ${spouseRetireAge}. Consider drawing from taxable accounts or cash reserves during this window to avoid early pre-tax withdrawals.`
                      : `When your spouse retires at ${spouseRetireAge}, you'll still be working until ${yourRetireAge}. Plan how to distribute living expenses across both incomes during the overlap.`}
                  </span>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Section 4 — Survivor Benefit */}
        <div className="rounded-xl border border-border/50 overflow-hidden">
          <SectionHeader
            icon={<Heart size={18} />}
            title="Survivor Benefit Analysis"
            subtitle="Projected income for the surviving spouse — and any monthly shortfall to plan for"
            open={survivorOpen}
            onToggle={() => setSurvivorOpen(v => !v)}
          />
          {survivorOpen && (
            <div className="p-4 border-t border-border/50 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {[
                  {
                    title: "If You Pass First",
                    survivorIncome: survivorIncomeIfYouDie,
                    shortfall: survivorShortfallYouDie,
                    note: `Spouse receives ${yourSSMonthly > spouseSSMonthly ? "your higher SS benefit" : "their own SS benefit"} — ${fmt(survivorBenefitIfYouDie)}/mo`,
                    color: "border-indigo-500/30 bg-indigo-500/5",
                  },
                  {
                    title: "If Spouse Passes First",
                    survivorIncome: survivorIncomeIfSpouseDies,
                    shortfall: survivorShortfallSpouseDies,
                    note: `You receive ${spouseSSMonthly > yourSSMonthly ? "their higher SS benefit" : "your own SS benefit"} — ${fmt(survivorBenefitIfSpouseDies)}/mo`,
                    color: "border-pink-500/30 bg-pink-500/5",
                  },
                ].map(({ title, survivorIncome, shortfall, note, color }) => (
                  <div key={title} className={`p-4 rounded-xl border ${color}`}>
                    <p className="font-bold text-sm text-foreground mb-3">{title}</p>
                    <div className="space-y-2 text-xs">
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">SS Income</span>
                        <span className="font-semibold text-emerald-500">{fmt(survivorIncome)}/mo</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Est. Expenses (−25%)</span>
                        <span className="font-semibold text-foreground">{fmt(survivorExpenses)}/mo</span>
                      </div>
                      <div className={`flex justify-between pt-2 border-t border-border/40 font-bold ${shortfall > 0 ? "text-red-500" : "text-emerald-500"}`}>
                        <span>{shortfall > 0 ? "Monthly Shortfall" : "Monthly Surplus"}</span>
                        <span>{shortfall > 0 ? `-${fmt(shortfall)}` : `+${fmt(Math.abs(survivorIncome - survivorExpenses))}`}</span>
                      </div>
                    </div>
                    <p className="text-[10px] text-muted-foreground mt-3 italic">{note}</p>
                    {shortfall > 0 && (
                      <div className="mt-3 p-2 rounded-lg bg-red-500/5 border border-red-500/20 text-[10px] text-red-600 dark:text-red-400">
                        ⚠ A {fmt(shortfall)}/mo shortfall means portfolio withdrawals or additional life insurance coverage may be needed.
                      </div>
                    )}
                  </div>
                ))}
              </div>
              <div className="p-3 rounded-xl bg-pink-500/5 border border-pink-500/20 text-xs text-pink-700 dark:text-pink-300 flex items-start gap-2">
                <Info size={14} className="shrink-0 mt-0.5" />
                <span>Survivor SS benefit = the higher earner's benefit amount. The strategy of the higher earner delaying to 70 permanently maximizes the survivor's benefit. Expenses assumed to drop 25% for a single-person household.</span>
              </div>
            </div>
          )}
        </div>

        {/* Coordinated income table */}
        <div className="rounded-xl border border-border/50 overflow-hidden">
          <div className="p-4 bg-muted/20">
            <p className="font-display font-bold text-base text-foreground">Household Income Coordination — 25 Year View</p>
            <p className="text-xs text-muted-foreground">Annual income by source for both spouses through transition years</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-border bg-muted/40">
                  {["Year", "Your Age", "Sp. Age", "Your Work", "Sp. Work", "Your SS", "Sp. SS", "Total Income", "Expenses", "Surplus"].map(h => (
                    <th key={h} className="px-3 py-2 text-right first:text-left font-semibold text-muted-foreground uppercase tracking-wide whitespace-nowrap text-[10px]">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {coordRows.map(r => {
                  const bothRetired = !r.yourWorking && !r.spouseWorking;
                  const oneRetired  = r.yourWorking !== r.spouseWorking;
                  return (
                    <tr key={r.year} className={`border-b border-border/30 hover:bg-muted/20 transition-colors ${bothRetired ? "bg-emerald-500/5" : oneRetired ? "bg-amber-500/5" : ""}`}>
                      <td className="px-3 py-2 font-bold text-foreground">{r.year}</td>
                      <td className="px-3 py-2 text-right text-indigo-400">{r.yourAge}</td>
                      <td className="px-3 py-2 text-right text-pink-400">{r.spouseAge}</td>
                      <td className="px-3 py-2 text-right font-mono">{r.yourIncome > 0 ? fmtK(r.yourIncome) : <span className="text-muted-foreground">—</span>}</td>
                      <td className="px-3 py-2 text-right font-mono">{r.spouseIncome > 0 ? fmtK(r.spouseIncome) : <span className="text-muted-foreground">—</span>}</td>
                      <td className="px-3 py-2 text-right font-mono text-emerald-500">{r.yourSS > 0 ? fmtK(r.yourSS) : "—"}</td>
                      <td className="px-3 py-2 text-right font-mono text-emerald-400">{r.spouseSS > 0 ? fmtK(r.spouseSS) : "—"}</td>
                      <td className="px-3 py-2 text-right font-mono font-bold text-foreground">{fmtK(r.totalIncome)}</td>
                      <td className="px-3 py-2 text-right font-mono text-muted-foreground">{fmtK(r.expenses)}</td>
                      <td className={`px-3 py-2 text-right font-mono font-bold ${r.surplus >= 0 ? "text-emerald-500" : "text-red-500"}`}>
                        {r.surplus >= 0 ? `+${fmtK(r.surplus)}` : fmtK(r.surplus)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="text-[10px] text-muted-foreground italic text-center p-2">Amber rows = staggered retirement · Green rows = both retired · Expenses inflation-adjusted</p>
        </div>
      </div>
    </div>
  );
}
