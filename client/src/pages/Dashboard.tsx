import { useAssets, useDebts, useSubscriptions, useIntake, usePortfolios, useRecommendations } from "@/hooks/use-finance";
import { AppLayout } from "@/components/layout/AppLayout";
import { StatCard } from "@/components/ui/StatCard";
import { StockTicker } from "@/components/StockTicker";
import { CreditCard, TrendingUp, Target, PiggyBank, AlertCircle, DollarSign, AlertTriangle } from "lucide-react";
import { Link } from "wouter";
import { RetirementReadinessChart } from "@/components/ui/RetirementReadinessChart";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis, CartesianGrid, AreaChart, Area, ReferenceLine } from "recharts";
import { useQuery } from "@tanstack/react-query";
import { useTheme } from "@/components/ThemeProvider";
import { ReportDownloadButton } from "@/components/ui/ReportDownloadButton";
import { TrialBanner } from "@/components/ui/TrialBanner";

function useChartStyles() {
  const { theme } = useTheme();
  const isDark = theme === "dark";
  return {
    tooltipStyle: {
      borderRadius: '12px',
      border: isDark ? '1px solid hsl(217.2, 32.6%, 22%)' : 'none',
      boxShadow: isDark ? '0 10px 15px -3px rgb(0 0 0 / 0.4)' : '0 10px 15px -3px rgb(0 0 0 / 0.1)',
      backgroundColor: isDark ? 'hsl(224, 40%, 14%)' : '#fff',
      color: isDark ? 'hsl(210, 40%, 98%)' : 'hsl(222, 47%, 11%)',
    },
    tickColor: isDark ? 'hsl(215, 20.2%, 65.1%)' : 'hsl(215.4, 16.3%, 46.9%)',
    labelColor: isDark ? 'hsl(210, 40%, 98%)' : 'hsl(222, 47%, 11%)',
  };
}

function useAllUserHoldings() {
  return useQuery({
    queryKey: ["/api/portfolios/all-holdings"],
    queryFn: async () => {
      const res = await fetch("/api/portfolios/all-holdings", { credentials: "include" });
      if (!res.ok) return [];
      return res.json();
    },
  });
}

function useAssetAllocation() {
  return useQuery({
    queryKey: ["/api/portfolios/asset-allocation"],
    queryFn: async () => {
      const res = await fetch("/api/portfolios/asset-allocation", { credentials: "include" });
      if (!res.ok) return [];
      return res.json();
    },
  });
}

export default function Dashboard() {
  const { data: assets = [], isLoading: loadingAssets } = useAssets();
  const { data: debts = [], isLoading: loadingDebts } = useDebts();
  const { data: subscriptions = [], isLoading: loadingSubs } = useSubscriptions();
  const { data: intake, isLoading: loadingIntake } = useIntake();
  const { data: portfoliosList = [], isLoading: loadingPortfolios } = usePortfolios();
  const { data: allHoldings = [], isLoading: loadingHoldings } = useAllUserHoldings();
  const { data: assetAllocation = [], isLoading: loadingAllocation } = useAssetAllocation();
  const { data: recsData } = useRecommendations();
  const chartStyles = useChartStyles();

  const retirementSavings = Number(intake?.currentRetirementSavings || 0);

  const netWorthPortfolios = portfoliosList.filter((p: any) => p.includeInNetWorth);
  const netWorthPortfolioIds = new Set(netWorthPortfolios.map((p: any) => p.id));
  const portfolioTaxTypes: Record<number, string> = {};
  portfoliosList.forEach((p: any) => { portfolioTaxTypes[p.id] = p.taxType || "pre-tax"; });

  let portfolioValue = 0;
  let portfolioValuePreTax = 0;
  let portfolioValueRoth = 0;
  let portfolioValueTaxable = 0;
  (allHoldings as any[]).forEach((h: any) => {
    if (netWorthPortfolioIds.has(h.portfolioId)) {
      const val = Number(h.shares) * Number(h.currentPrice);
      portfolioValue += val;
      const tt = portfolioTaxTypes[h.portfolioId] || "pre-tax";
      if (tt === "roth") portfolioValueRoth += val;
      else if (tt === "taxable") portfolioValueTaxable += val;
      else portfolioValuePreTax += val;
    }
  });

  const totalAssets = assets.reduce((sum, a) => sum + Number(a.value), 0) + Number(intake?.primaryHomeValue || 0);
  const totalDebts = debts.reduce((sum, d) => sum + Number(d.amount), 0);
  const totalSubs = subscriptions.reduce((sum, s) => sum + Number(s.amount), 0);

  // Retirement Cash Buffer — a liquid asset, so it counts toward net worth just like
  // any other cash/investment holding (in addition to being part of the nest egg below).
  const monthlySavings = Number(intake?.monthlySavingsRate || 0);

  const netWorth = totalAssets + retirementSavings + portfolioValue + monthlySavings - totalDebts;

  const currentAge = intake?.age || 30;
  const targetAge = intake?.targetRetirementAge || 65;
  const yearsToRetire = Math.max(0, targetAge - currentAge);

  const annualReturn = Number(intake?.expectedAnnualReturn || 7) / 100;
  const monthlyRetirementContribution = Number(intake?.monthlyRetirementContribution || 0);
  const monthlyExpenses = Number(intake?.monthlyExpenses || 0);
  const monthlyRetirementExpenses = Number(intake?.monthlyRetirementExpenses || 0) || monthlyExpenses;
  const toMonthly = (amount: number, freq: string) => {
    switch (freq) {
      case 'weekly': return amount * 52 / 12;
      case 'biweekly': return amount * 26 / 12;
      case 'yearly': return amount / 12;
      default: return amount;
    }
  };
  const currentMonthlyIncome = toMonthly(Number(intake?.currentIncome || 0), intake?.currentIncomeFrequency || 'monthly');
  const spouseCurrentMonthlyIncome = toMonthly(Number(intake?.spouseCurrentIncome || 0), intake?.spouseCurrentIncomeFrequency || 'monthly');
  const totalCurrentMonthlyIncome = currentMonthlyIncome + spouseCurrentMonthlyIncome;
  const totalMinimumPayments = debts.reduce((sum, d) => sum + Number(d.minimumPayment || 0), 0);
  const monthlyCashFlow = totalCurrentMonthlyIncome - monthlyExpenses - totalMinimumPayments;
  const monthlyIncome = Number(intake?.monthlyIncome || 0);
  const spouseIncome = Number(intake?.spouseMonthlyIncome || 0);
  const householdIncome = monthlyIncome + spouseIncome;
  const inflationRate = Number(intake?.inflationRate || 3) / 100;
  const healthcareCost = Number(intake?.estimatedHealthcareCost || 0);
  const medicareAge = Number(intake?.medicareEligibilityAge || 65);
  const effectiveTaxRate = Number(intake?.effectiveTaxRate || 15) / 100;
  const ltcCost = Number(intake?.longTermCareCost || 0);
  const ltcStartAge = Number(intake?.longTermCareStartAge || 80);
  const legacyGoal = Number(intake?.legacyGoalAmount || 0);

  const yourSS = Number(intake?.socialSecurityAmount || 0);
  const spouseSS = Number(intake?.spouseSocialSecurityAmount || 0);
  const withdrawalRatePct = Number(intake?.withdrawalRate || 4) / 100;

  const userSSStartAge = intake?.socialSecurityStartAge
    ? Number(intake.socialSecurityStartAge)
    : currentAge + Number(intake?.yearsUntilSocialSecurity || 10);
  const spouseSSStartAge = intake?.spouseSocialSecurityStartAge
    ? Number(intake.spouseSocialSecurityStartAge)
    : intake?.spouseYearsUntilSocialSecurity != null
      ? currentAge + Number(intake.spouseYearsUntilSocialSecurity)
      : null;

  let projectedNestEgg = portfolioValue + retirementSavings;
  for (let y = 0; y < yearsToRetire; y++) {
    projectedNestEgg = projectedNestEgg * (1 + annualReturn) + (monthlyRetirementContribution * 12);
  }

  // Total liquid capital at retirement = projected investment nest egg + cash buffer lump sum.
  // Physical assets (home value) are still excluded — those are not withdrawable at a 4% rate.
  const totalCapitalAtRetirement = projectedNestEgg + monthlySavings;

  // Other post-retirement income (pension, part-time work, annuity, etc.)
  const otherRetirementIncome = Number(intake?.monthlyIncome || 0) + Number(intake?.spouseMonthlyIncome || 0);

  const inflatedExpensesAtRetirement = monthlyRetirementExpenses * Math.pow(1 + inflationRate, yearsToRetire);
  const healthcareAtRetirement = targetAge < medicareAge ? healthcareCost : 0;
  const adjustedRetirementExpenses = inflatedExpensesAtRetirement + healthcareAtRetirement;

  // SS active at retirement date (respects start ages)
  // SS is entered in today's dollars (the glidepath below inflates it from year 0), so the retirement-date
  // figure must be inflated too, or it is compared against inflated expenses unadjusted.
  const ssInflator = Math.pow(1 + inflationRate, yearsToRetire);
  const ssAtRetirement = ((targetAge >= userSSStartAge ? yourSS : 0) + (spouseSSStartAge !== null && targetAge >= spouseSSStartAge ? spouseSS : 0)) * ssInflator;
  // Full SS once all benefits phase in (for "eventual" income display)
  const ssFullyActive = (yourSS + (spouseSSStartAge !== null ? spouseSS : 0)) * ssInflator;

  // ── Cash-buffer-first withdrawal sequencing ─────────────────────────────
  // The cash buffer is a bridge fund: it's spent down dollar-for-dollar (NOT at the
  // withdrawal rate) to cover whatever expenses aren't already met by Social Security /
  // other income. Only once the buffer would be exhausted does 401k/portfolio withdrawal
  // begin — so the "withdrawal rate" only applies to the residual gap, at whatever age
  // that turns out to be, not automatically at the retirement date.
  const monthlyIncomeGapAtRetirement = Math.max(0, adjustedRetirementExpenses - ssAtRetirement - otherRetirementIncome);
  const cashBufferMonthlyDraw = Math.min(monthlySavings, monthlyIncomeGapAtRetirement);
  const remainingIncomeGap = monthlyIncomeGapAtRetirement - cashBufferMonthlyDraw;

  // Age the buffer is projected to run dry at this draw rate — this is the effective
  // "withdrawal start age" for the 401k/portfolio (informational; ignores inflation drift
  // and any SS that starts mid-bridge, same approximation used for the buffer StatCard below).
  const bufferMonthlyDraw = cashBufferMonthlyDraw;
  const healthcareForBuffer = healthcareAtRetirement;
  const totalCashBuffer = Math.round(monthlySavings);
  const bufferMonths = bufferMonthlyDraw > 0 ? Math.ceil(totalCashBuffer / bufferMonthlyDraw) : 0;
  const bufferRunsOutAge = bufferMonthlyDraw > 0 ? targetAge + Math.floor(bufferMonths / 12) : targetAge;
  const withdrawalStartAge = monthlySavings > 0 && bufferMonthlyDraw > 0 ? bufferRunsOutAge : targetAge;

  // 401k/portfolio withdrawal only kicks in once the cash buffer alone can't cover the gap.
  // When it does kick in, it draws the full sustainable amount the withdrawal rate provides
  // (not capped to the exact dollar need) — same "how much can I safely withdraw" meaning as
  // before, just deferred until the buffer is actually insufficient.
  const nestEggSustainableMonthly = (projectedNestEgg * withdrawalRatePct) / 12;
  const monthlyWithdrawalGross = remainingIncomeGap > 0 ? nestEggSustainableMonthly : 0;
  // Tax fractions apply to investment accounts only — the cash buffer draw-down isn't taxed
  // (it's already-taxed savings being spent, not investment income).
  const totalWithdrawable = retirementSavings + portfolioValue;
  const preTaxBase = retirementSavings + portfolioValuePreTax;
  const taxableBase = portfolioValueTaxable;
  const rothBase = portfolioValueRoth;
  const preTaxFraction = totalWithdrawable > 0 ? preTaxBase / totalWithdrawable : 1;
  const taxableFraction = totalWithdrawable > 0 ? taxableBase / totalWithdrawable : 0;
  const rothFraction = totalWithdrawable > 0 ? rothBase / totalWithdrawable : 0;
  const preTaxWithdrawal = monthlyWithdrawalGross * preTaxFraction * (1 - effectiveTaxRate);
  const taxableWithdrawal = monthlyWithdrawalGross * taxableFraction * (1 - effectiveTaxRate * 0.5);
  const rothWithdrawal = monthlyWithdrawalGross * rothFraction;
  const monthlyWithdrawal = preTaxWithdrawal + taxableWithdrawal + rothWithdrawal;
  const effectiveTaxPaid = monthlyWithdrawalGross - monthlyWithdrawal;

  // At-retirement income: cash bridge draw + 401k/portfolio withdrawal (net of tax) + SS
  // that has already started + other income (pension etc.)
  const totalRetirementIncomeAtStart = cashBufferMonthlyDraw + monthlyWithdrawal + ssAtRetirement + otherRetirementIncome;
  // Eventual full income once all SS phases in (buffer assumed exhausted by then)
  const totalRetirementIncome = monthlyWithdrawal + ssFullyActive + otherRetirementIncome;

  const incomeCoverageScore = adjustedRetirementExpenses > 0
    ? Math.min((totalRetirementIncomeAtStart / adjustedRetirementExpenses) * 100, 100)
    : 0;

  const inflatedAnnualExpenses = inflatedExpensesAtRetirement * 12;
  const targetNestEgg = inflatedAnnualExpenses * 25 + legacyGoal;
  const nestEggScore = targetNestEgg > 0
    ? Math.min((totalCapitalAtRetirement / targetNestEgg) * 100, 100)
    : 0;

  const savingsRateScore = householdIncome > 0
    ? Math.min((monthlyRetirementContribution / householdIncome) * 100, 100)
    : monthlyRetirementContribution > 0 ? 100 : 0;

  const timeHorizonScore = Math.min((yearsToRetire / 30) * 100, 100);

  const retirementReadiness = Math.round(
    incomeCoverageScore * 0.4 +
    nestEggScore * 0.3 +
    savingsRateScore * 0.15 +
    timeHorizonScore * 0.15
  );

  const COLORS = ['#4f46e5', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6'];

  const assetData = (assetAllocation as Array<{ name: string; value: number; stocks?: Array<{ name: string; ticker: string; value: number }> }>);

  const glidepathEndAge = 95;
  const liquidStartBalance = portfolioValue + retirementSavings + monthlySavings;
  const glidepathData: Array<{ age: number; value: number }> = [];
  let gpBalance = liquidStartBalance;
  let gpBuffer = monthlySavings;
  for (let year = 0; year <= glidepathEndAge - currentAge; year++) {
    const age = currentAge + year;
    glidepathData.push({ age, value: Math.round(gpBalance) });

    const isRetired = age >= targetAge;
    const baseExpenses = isRetired ? monthlyRetirementExpenses : monthlyExpenses;
    const inflatedExpensesAnnual = baseExpenses * Math.pow(1 + inflationRate, year) * 12;
    const healthcareAnnual = (isRetired && age < medicareAge) ? healthcareCost * Math.pow(1 + inflationRate, year) * 12 : 0;
    const ltcAnnual = age >= ltcStartAge ? ltcCost * Math.pow(1 + inflationRate, year) * 12 : 0;
    const totalExpensesAnnual = inflatedExpensesAnnual + healthcareAnnual + ltcAnnual;

    const hasUserSS = age >= userSSStartAge;
    const hasSpouseSS = spouseSSStartAge !== null && age >= spouseSSStartAge;
    const ssAnnual = ((hasUserSS ? yourSS : 0) + (hasSpouseSS ? spouseSS : 0)) * Math.pow(1 + inflationRate, year) * 12;
    // Other retirement income (pension, part-time, annuity) — COLA-adjusted
    const otherIncomeAnnual = isRetired ? otherRetirementIncome * Math.pow(1 + inflationRate, year) * 12 : 0;

    if (!isRetired) {
      const contributionAnnual = monthlyRetirementContribution * 12;
      gpBalance = gpBalance * (1 + annualReturn) + contributionAnnual;
    } else {
      let expensesToCover = Math.max(0, totalExpensesAnnual - ssAnnual - otherIncomeAnnual);
      if (gpBuffer > 0 && expensesToCover > 0) {
        const bufferUsed = Math.min(gpBuffer, expensesToCover);
        gpBuffer -= bufferUsed;
        gpBalance -= bufferUsed;
        expensesToCover -= bufferUsed;
      }
      const investable = gpBalance - gpBuffer;
      gpBalance = (investable > 0 ? investable * (1 + annualReturn) : investable) + gpBuffer - expensesToCover;
    }
    if (gpBalance < 0) gpBalance = 0;
  }
  const filteredGlidepathData = glidepathData.filter((_, i, arr) => {
    if (arr.length <= 20) return true;
    const step = Math.max(1, Math.floor(arr.length / 19));
    return i % step === 0 || i === arr.length - 1;
  });

  // Pie chart shows income at retirement date — SS only included if it has started by then
  const retirementIncomeData = [
    { name: 'Cash Buffer', value: Math.round(cashBufferMonthlyDraw), fill: '#f97316' },
    { name: withdrawalStartAge > targetAge ? `${Number(intake?.withdrawalRate || 4)}% Withdrawal (starts ~${withdrawalStartAge})` : `${Number(intake?.withdrawalRate || 4)}% Withdrawal`, value: Math.round(monthlyWithdrawal), fill: '#4f46e5' },
    { name: targetAge >= userSSStartAge ? 'Your SS' : `Your SS (starts ${userSSStartAge})`, value: Math.round(targetAge >= userSSStartAge ? yourSS : 0), fill: '#10b981' },
    { name: spouseSSStartAge !== null && targetAge >= spouseSSStartAge ? 'Spouse SS' : `Spouse SS (starts ${spouseSSStartAge ?? '—'})`, value: Math.round(spouseSSStartAge !== null && targetAge >= spouseSSStartAge ? spouseSS : 0), fill: '#f59e0b' },
    { name: 'Other Income', value: Math.round(otherRetirementIncome), fill: '#8b5cf6' },
  ].filter(d => d.value > 0);

  if (loadingAssets || loadingDebts || loadingSubs || loadingIntake || loadingPortfolios) {
    return (
      <AppLayout>
        <div className="flex items-center justify-center h-full min-h-[60vh]">
          <div className="w-12 h-12 border-4 border-primary/20 border-t-primary rounded-full animate-spin" />
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="space-y-8">
        <StockTicker />
        <TrialBanner />

        {/* Recommendations alert banner */}
        {recsData && recsData.recommendations && (() => {
          const critical = recsData.recommendations.filter((r: any) => r.priority === "critical").length;
          const high = recsData.recommendations.filter((r: any) => r.priority === "high").length;
          const urgent = critical + high;
          if (urgent === 0) return null;
          return (
            <Link href="/insights">
              <div className="flex items-center gap-3 p-3.5 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800/50 cursor-pointer hover:bg-red-100 dark:hover:bg-red-950/50 transition-colors">
                <AlertTriangle size={16} className="text-red-600 dark:text-red-400 shrink-0" />
                <p className="text-sm text-red-800 dark:text-red-300 flex-1">
                  <strong>{urgent} planning item{urgent > 1 ? "s" : ""}</strong> need{urgent === 1 ? "s" : ""} attention —
                  {critical > 0 ? ` ${critical} critical` : ""}{critical > 0 && high > 0 ? " and" : ""}{high > 0 ? ` ${high} high-priority` : ""}.
                  <span className="underline ml-1">View recommendations →</span>
                </p>
              </div>
            </Link>
          );
        })()}

        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <h1 className="text-3xl font-display font-bold text-foreground tracking-tight" data-testid="text-page-title">Financial Overview</h1>
            <p className="text-muted-foreground mt-1">Tracking your glidepath to age {targetAge}.</p>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 px-4 py-2 bg-primary/10 rounded-full text-primary font-semibold text-sm" data-testid="text-years-to-retirement">
              <Target size={16} />
              {yearsToRetire} Years to Retirement
            </div>
            <RetirementReadinessChart score={retirementReadiness} breakdown={{ incomeCoverage: incomeCoverageScore, nestEgg: nestEggScore, savingsRate: savingsRateScore, timeHorizon: timeHorizonScore }} />
            <ReportDownloadButton />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard 
            title="Net Worth" 
            value={`$${netWorth.toLocaleString()}`} 
            icon={<TrendingUp />} 
            delay={0.1}
            tooltip="Your net worth is calculated as total assets plus retirement savings plus stock portfolio value (for portfolios marked 'Include in Net Worth') minus total debts."
          />
          <StatCard 
            title="Est. Monthly Retirement Income" 
            value={`$${Math.round(totalRetirementIncomeAtStart).toLocaleString()}`} 
            icon={<Target />} 
            delay={0.2}
            tooltip={`Income at retirement (age ${targetAge}): your $${Math.round(monthlySavings).toLocaleString()} cash buffer is drawn first, dollar-for-dollar, covering $${Math.round(cashBufferMonthlyDraw).toLocaleString()}/mo of the expense gap${remainingIncomeGap > 0 ? ` — since that's not quite enough, a ${Number(intake?.withdrawalRate || 4)}% withdrawal from your $${Math.round(projectedNestEgg).toLocaleString()} invested nest egg (401k/portfolio) also begins right away` : `, which fully covers the gap — no 401k/portfolio withdrawal needed yet`}. ${withdrawalStartAge > targetAge ? `If the buffer alone keeps covering things, 401k/portfolio withdrawals aren't projected to start until ~age ${withdrawalStartAge}, once the cash buffer runs out.` : ''} Gross withdrawal $${Math.round(monthlyWithdrawalGross).toLocaleString()} − $${Math.round(effectiveTaxPaid).toLocaleString()} tax = $${Math.round(monthlyWithdrawal).toLocaleString()} net${ssAtRetirement > 0 ? ` + SS $${Math.round(ssAtRetirement).toLocaleString()}/mo` : ""}${otherRetirementIncome > 0 ? ` + other income $${Math.round(otherRetirementIncome).toLocaleString()}/mo` : ""}${ssFullyActive > ssAtRetirement ? `. Rises to $${Math.round(totalRetirementIncome).toLocaleString()}/mo once all SS phases in.` : ""}${rothBase > 0 ? ` Roth accounts ($${Math.round(rothBase).toLocaleString()}) are tax-free.` : ''}${taxableBase > 0 ? ` Taxable accounts taxed at reduced rate.` : ''} Home equity and physical assets excluded.`}
          />
          <StatCard
            title="Retirement Cash Buffer"
            value={`$${totalCashBuffer.toLocaleString()}`}
            icon={<PiggyBank />}
            delay={0.3}
            tooltip={`Your saved cash buffer supports you from retirement at age ${targetAge}. At ~$${Math.round(bufferMonthlyDraw).toLocaleString()}/mo draw (expenses net of Social Security/other income), it lasts ~${bufferMonths} months (until ~age ${bufferRunsOutAge}). 401k/portfolio withdrawals don't start until then — the ${Number(intake?.withdrawalRate || 4)}% withdrawal rate only applies once the buffer is depleted.`}
          />
          <StatCard 
            title="Retirement Monthly Expenses" 
            value={`$${Math.round(monthlyRetirementExpenses).toLocaleString()}`} 
            icon={<CreditCard />} 
            delay={0.4}
            tooltip={`Your expected monthly expenses in retirement ($${monthlyRetirementExpenses.toLocaleString()}/mo)${monthlyRetirementExpenses !== monthlyExpenses ? ` vs $${monthlyExpenses.toLocaleString()}/mo current` : ''}. After ${(inflationRate * 100).toFixed(1)}% annual inflation over ${yearsToRetire} years, this becomes ~$${Math.round(inflatedExpensesAtRetirement).toLocaleString()}/mo in future dollars.${healthcareAtRetirement > 0 ? ` Plus $${healthcareCost.toLocaleString()}/mo healthcare (until Medicare at ${medicareAge}).` : ''}${ltcCost > 0 ? ` Long-term care of $${ltcCost.toLocaleString()}/mo starts at age ${ltcStartAge}.` : ''}${legacyGoal > 0 ? ` Legacy goal: $${legacyGoal.toLocaleString()}.` : ''}`}
          />
          {totalCurrentMonthlyIncome > 0 && (
            <StatCard 
              title="Monthly Cash Flow" 
              value={`${monthlyCashFlow >= 0 ? '+' : '-'}$${Math.abs(Math.round(monthlyCashFlow)).toLocaleString()}`} 
              icon={<DollarSign />} 
              delay={0.5}
              tooltip={`Current household income: $${Math.round(totalCurrentMonthlyIncome).toLocaleString()}/mo − expenses: $${Math.round(monthlyExpenses).toLocaleString()}/mo${totalMinimumPayments > 0 ? ` − debt payments: $${Math.round(totalMinimumPayments).toLocaleString()}/mo` : ''} = ${monthlyCashFlow >= 0 ? '+' : '-'}$${Math.abs(Math.round(monthlyCashFlow)).toLocaleString()}/mo net cash flow.${monthlyRetirementContribution > 0 ? ` Of this, $${monthlyRetirementContribution.toLocaleString()}/mo goes to retirement contributions.` : ''}`}
            />
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="glass-panel p-6 rounded-2xl lg:col-span-2">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display font-bold text-lg" data-testid="text-glidepath-title">Liquid Holdings Projection</h3>
              <span className="text-xs font-bold px-3 py-1 bg-primary/10 rounded-full text-primary">{(annualReturn * 100).toFixed(1)}% return</span>
            </div>
            <div className="h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={filteredGlidepathData} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorValue" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                  <XAxis 
                    dataKey="age" 
                    axisLine={false} 
                    tickLine={false} 
                    tick={{ fill: chartStyles.tickColor }}
                    label={{ value: 'Age', position: 'insideBottom', offset: -5, fill: chartStyles.tickColor }}
                  />
                  <YAxis 
                    axisLine={false} 
                    tickLine={false} 
                    tick={{ fill: chartStyles.tickColor }}
                    tickFormatter={(value) => `$${value >= 1000000 ? (value/1000000).toFixed(1) + 'M' : (value/1000).toFixed(0) + 'k'}`}
                  />
                  <Tooltip
                    content={({ active, payload, label }) => {
                      if (!active || !payload?.length) return null;
                      const val = payload[0].value as number;
                      const age = label as number;
                      const phase = age < targetAge ? 'Working' : 'Retired';
                      const hasSS = age >= userSSStartAge || (spouseSSStartAge !== null && age >= spouseSSStartAge);
                      return (
                        <div style={chartStyles.tooltipStyle} className="rounded-lg p-3 shadow-lg border border-border min-w-[180px]">
                          <p className="font-semibold text-sm mb-1">Age {age} — {phase}</p>
                          <p className="text-sm">Liquid Holdings: <span className="font-bold">${val.toLocaleString()}</span></p>
                          {hasSS && <p className="text-xs text-emerald-500 mt-1">Social Security active</p>}
                          {age >= targetAge && age < (spouseSSStartAge ?? userSSStartAge) && <p className="text-xs text-amber-500 mt-1">Drawing from cash buffer</p>}
                        </div>
                      );
                    }}
                  />
                  <ReferenceLine x={targetAge} stroke="hsl(var(--destructive))" strokeDasharray="5 5" label={{ value: `Retire ${targetAge}`, fill: chartStyles.tickColor, fontSize: 11, position: 'top' }} />
                  <ReferenceLine x={userSSStartAge} stroke="#10b981" strokeDasharray="5 5" label={{ value: `SS ${userSSStartAge}`, fill: '#10b981', fontSize: 11, position: 'insideTopRight' }} />
                  <Area type="monotone" dataKey="value" stroke="hsl(var(--primary))" fillOpacity={1} fill="url(#colorValue)" strokeWidth={3} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
            <p className="text-xs text-muted-foreground mt-4 text-center italic">
              *Liquid holdings projected to age {glidepathEndAge}. {(annualReturn * 100).toFixed(1)}% return{monthlyRetirementContribution > 0 ? ` + $${monthlyRetirementContribution.toLocaleString()}/mo contributions until retirement` : ''}. Post-retirement: expenses (${(inflationRate * 100).toFixed(1)}% inflation) offset by SS (COLA-adjusted). Cash buffer drawn first, then nest egg.{healthcareCost > 0 ? ` Healthcare until Medicare (${medicareAge}).` : ''}{ltcCost > 0 ? ` LTC from ${ltcStartAge}.` : ''}
            </p>
          </div>

          <div className="glass-panel p-6 rounded-2xl lg:col-span-1">
            <h3 className="font-display font-bold text-lg mb-4">Retirement Income Breakdown</h3>
            {retirementIncomeData.length > 0 ? (
              <div className="h-[300px] flex flex-col items-center">
                <div className="w-full h-[200px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={retirementIncomeData}
                        cx="50%"
                        cy="50%"
                        innerRadius={40}
                        outerRadius={65}
                        paddingAngle={3}
                        dataKey="value"
                      >
                        {retirementIncomeData.map((entry, index) => (
                          <Cell key={`cell-ri-${index}`} fill={entry.fill} />
                        ))}
                      </Pie>
                      <Tooltip 
                        formatter={(value: number) => `$${value.toLocaleString()}/mo`}
                        contentStyle={{ ...chartStyles.tooltipStyle, padding: '8px 12px' }}
                        itemStyle={{ color: chartStyles.tooltipStyle.color, fontSize: '12px' }}
                        labelStyle={{ color: chartStyles.tooltipStyle.color, fontSize: '13px', fontWeight: 600 }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="w-full space-y-2 mt-2">
                  {retirementIncomeData.map((item) => (
                    <div key={item.name} className="flex items-center gap-2">
                      <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: item.fill }} />
                      <div className="flex items-baseline gap-2">
                        <p className="text-xs text-muted-foreground">{item.name}</p>
                        <p className="text-sm font-bold">${item.value.toLocaleString()}/mo</p>
                      </div>
                    </div>
                  ))}
                  <div className="pt-2 mt-2 border-t border-border">
                    <p className="text-xs text-muted-foreground">Total Monthly</p>
                    <p className="text-lg font-display font-bold text-primary">${Math.round(totalRetirementIncome).toLocaleString()}</p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="h-[300px] flex flex-col items-center justify-center text-muted-foreground">
                <Target className="mb-2 opacity-50" size={32} />
                <p className="text-sm">Add assets and Social Security data to see income projections.</p>
              </div>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6">
          <div className="glass-panel p-6 rounded-2xl">
            <h3 className="font-display font-bold text-lg mb-4">Asset Allocation</h3>
            {loadingAllocation ? (
              <div className="h-[300px] flex flex-col items-center justify-center text-muted-foreground">
                <div className="w-8 h-8 border-3 border-primary/20 border-t-primary rounded-full animate-spin mb-3" />
                <p className="text-sm">Analyzing sector composition...</p>
              </div>
            ) : assetData.length > 0 ? (
              <>
                <div className="h-[260px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={assetData}
                        cx="50%"
                        cy="50%"
                        innerRadius={50}
                        outerRadius={85}
                        paddingAngle={3}
                        dataKey="value"
                        label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                        labelLine={{ stroke: 'hsl(var(--muted-foreground))', strokeWidth: 1 }}
                        fontSize={12}
                      >
                        {assetData.map((_, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip 
                        content={({ active, payload }) => {
                          if (!active || !payload?.length) return null;
                          const data = payload[0].payload as { name: string; value: number; stocks?: Array<{ name: string; ticker: string; value: number }> };
                          const totalSectorValue = assetData.reduce((s, d) => s + d.value, 0);
                          const pct = totalSectorValue > 0 ? ((data.value / totalSectorValue) * 100).toFixed(1) : '0';
                          return (
                            <div style={chartStyles.tooltipStyle} className="rounded-lg p-3 shadow-lg border border-border min-w-[200px]">
                              <p className="font-semibold text-sm mb-1">{data.name} — ${data.value.toLocaleString()} ({pct}%)</p>
                              {data.stocks && data.stocks.length > 0 && (
                                <div className="space-y-1 mt-2 border-t border-border pt-2">
                                  <p className="text-[10px] text-muted-foreground uppercase tracking-wide mb-1">Top Holdings</p>
                                  {data.stocks.map(s => (
                                    <div key={s.ticker} className="flex justify-between gap-3 text-xs">
                                      <span className="truncate"><span className="font-mono font-medium">{s.ticker}</span> <span className="text-muted-foreground">{s.name}</span></span>
                                      <span className="text-foreground font-medium whitespace-nowrap">${s.value.toLocaleString()}</span>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          );
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="flex flex-wrap gap-3 justify-center mt-2">
                  {assetData.map((d, i) => (
                    <div key={d.name} className="relative group">
                      <div className="flex items-center gap-1.5 text-xs cursor-default">
                        <span className="w-3 h-3 rounded-full inline-block" style={{ backgroundColor: COLORS[i % COLORS.length] }} />
                        <span className="text-muted-foreground font-medium">{d.name}</span>
                        <span className="text-foreground font-bold">${d.value.toLocaleString()}</span>
                      </div>
                      {d.stocks && d.stocks.length > 0 && (
                        <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 hidden group-hover:block z-50">
                          <div className="bg-popover border border-border rounded-lg shadow-lg p-2.5 min-w-[200px]">
                            <p className="text-xs font-semibold mb-1.5 text-foreground">{d.name} — Top Holdings</p>
                            <div className="space-y-1">
                              {d.stocks.map(s => (
                                <div key={s.ticker} className="flex justify-between gap-3 text-xs">
                                  <span className="truncate"><span className="font-mono font-medium text-foreground">{s.ticker}</span> <span className="text-muted-foreground">{s.name}</span></span>
                                  <span className="text-foreground font-medium whitespace-nowrap">${s.value.toLocaleString()}</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <div className="h-[300px] flex flex-col items-center justify-center text-muted-foreground">
                <AlertCircle className="mb-2 opacity-50" size={32} />
                <p>No portfolio stocks tracked yet.</p>
              </div>
            )}
          </div>
        </div>

        {/* Quick-action cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Link href="/insights">
            <div className="glass-panel p-5 rounded-2xl cursor-pointer hover:shadow-md transition-all hover:-translate-y-0.5 group">
              <div className="flex items-center gap-3 mb-2">
                <div className="w-9 h-9 rounded-xl bg-primary/10 flex items-center justify-center group-hover:bg-primary/20 transition-colors">
                  <Target size={18} className="text-primary" />
                </div>
                <span className="font-semibold text-sm">Retirement Planning</span>
              </div>
              <p className="text-xs text-muted-foreground">View AI recommendations, scenario modeling, and your full retirement analysis.</p>
            </div>
          </Link>
          <Link href="/portfolio">
            <div className="glass-panel p-5 rounded-2xl cursor-pointer hover:shadow-md transition-all hover:-translate-y-0.5 group">
              <div className="flex items-center gap-3 mb-2">
                <div className="w-9 h-9 rounded-xl bg-emerald-500/10 flex items-center justify-center group-hover:bg-emerald-500/20 transition-colors">
                  <TrendingUp size={18} className="text-emerald-600 dark:text-emerald-400" />
                </div>
                <span className="font-semibold text-sm">Portfolio</span>
              </div>
              <p className="text-xs text-muted-foreground">Track holdings, refresh prices, and get AI portfolio analysis aligned to your timeline.</p>
            </div>
          </Link>
          <Link href="/debts">
            <div className="glass-panel p-5 rounded-2xl cursor-pointer hover:shadow-md transition-all hover:-translate-y-0.5 group">
              <div className="flex items-center gap-3 mb-2">
                <div className="w-9 h-9 rounded-xl bg-orange-500/10 flex items-center justify-center group-hover:bg-orange-500/20 transition-colors">
                  <CreditCard size={18} className="text-orange-600 dark:text-orange-400" />
                </div>
                <span className="font-semibold text-sm">Debt Tracker</span>
              </div>
              <p className="text-xs text-muted-foreground">Manage debts, see interest costs, and understand the impact on your retirement timeline.</p>
            </div>
          </Link>
        </div>
      </div>
    </AppLayout>
  );
}
