import { useState } from "react";
import {
  useGenerateInsights,
  useIntake,
  usePortfolios,
  useRecommendations,
  type StructuredRecommendation,
} from "@/hooks/use-finance";
import { AppLayout } from "@/components/layout/AppLayout";
import {
  Lightbulb,
  Sparkles,
  RefreshCw,
  Printer,
  ShieldAlert,
  AlertTriangle,
  TrendingUp,
  Clock,
  ArrowRightLeft,
  Shield,
  CreditCard,
  HeartPulse,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  Zap,
  Info,
  BarChart3,
} from "lucide-react";
import logoIcon from "@assets/glidepathway-logo-icon.png";
import { motion, AnimatePresence } from "framer-motion";
import { useQuery } from "@tanstack/react-query";
import { TierGate } from "@/components/ui/TierGate";
import { AdvancedPlanningPanel } from "@/components/ui/AdvancedPlanningPanel";
import { WhatIfPanel } from "@/components/ui/WhatIfPanel";
import { MonteCarloPanel } from "@/components/ui/MonteCarloPanel";
import { WithdrawalPlannerPanel } from "@/components/ui/WithdrawalPlannerPanel";
import { SpouseCoordPanel } from "@/components/ui/SpouseCoordPanel";
import { ReportDownloadButton } from "@/components/ui/ReportDownloadButton";
import { useAssets } from "@/hooks/use-finance";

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

// ─── Priority config ────────────────────────────────────────────────────────

const PRIORITY_CONFIG = {
  critical: {
    label: "Critical",
    color: "text-red-600 dark:text-red-400",
    bg: "bg-red-50 dark:bg-red-950/30",
    border: "border-red-200 dark:border-red-800/50",
    iconBg: "bg-red-100 dark:bg-red-900/40 text-red-600 dark:text-red-400",
    badgeBg: "bg-red-100 dark:bg-red-900/40 text-red-700 dark:text-red-300",
  },
  high: {
    label: "High priority",
    color: "text-orange-600 dark:text-orange-400",
    bg: "bg-orange-50 dark:bg-orange-950/30",
    border: "border-orange-200 dark:border-orange-800/50",
    iconBg: "bg-orange-100 dark:bg-orange-900/40 text-orange-600 dark:text-orange-400",
    badgeBg: "bg-orange-100 dark:bg-orange-900/40 text-orange-700 dark:text-orange-300",
  },
  medium: {
    label: "Medium priority",
    color: "text-yellow-600 dark:text-yellow-400",
    bg: "bg-yellow-50 dark:bg-yellow-950/20",
    border: "border-yellow-200 dark:border-yellow-800/40",
    iconBg: "bg-yellow-100 dark:bg-yellow-900/40 text-yellow-600 dark:text-yellow-400",
    badgeBg: "bg-yellow-100 dark:bg-yellow-900/40 text-yellow-700 dark:text-yellow-300",
  },
  low: {
    label: "Low priority",
    color: "text-green-600 dark:text-green-400",
    bg: "bg-green-50 dark:bg-green-950/20",
    border: "border-green-200 dark:border-green-800/40",
    iconBg: "bg-green-100 dark:bg-green-900/40 text-green-600 dark:text-green-400",
    badgeBg: "bg-green-100 dark:bg-green-900/40 text-green-700 dark:text-green-300",
  },
};

function getRecIcon(id: string) {
  switch (id) {
    case "healthcare-gap": return <HeartPulse size={18} />;
    case "max-401k": return <TrendingUp size={18} />;
    case "ss-delay": return <Clock size={18} />;
    case "roth-conversion": return <ArrowRightLeft size={18} />;
    case "ltc-gap": return <Shield size={18} />;
    case "high-rate-debt": return <CreditCard size={18} />;
    case "income-shortfall": return <AlertTriangle size={18} />;
    case "legacy-goal": return <CheckCircle2 size={18} />;
    default: return <Zap size={18} />;
  }
}

// ─── Single Recommendation Card ─────────────────────────────────────────────

function RecommendationCard({ rec, index }: { rec: StructuredRecommendation; index: number }) {
  const [expanded, setExpanded] = useState(false);
  const cfg = PRIORITY_CONFIG[rec.priority];

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.06 }}
      className={`rounded-2xl border transition-all duration-200 ${
        expanded
          ? `${cfg.border} shadow-sm`
          : "border-border hover:border-border/80"
      } bg-card`}
    >
      {/* Header — always visible */}
      <button
        className="w-full text-left p-5"
        onClick={() => setExpanded(!expanded)}
        aria-expanded={expanded}
      >
        <div className="flex items-start gap-4">
          <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${cfg.iconBg}`}>
            {getRecIcon(rec.id)}
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-semibold text-base text-foreground leading-snug">{rec.title}</p>
            <p className="text-sm text-muted-foreground mt-1 leading-snug">{rec.subtitle}</p>
            <div className="flex flex-wrap gap-2 mt-3">
              <span className={`text-xs font-medium px-2.5 py-0.5 rounded-full ${cfg.badgeBg}`}>
                {cfg.label}
              </span>
              <span className="text-xs font-medium px-2.5 py-0.5 rounded-full bg-muted text-muted-foreground">
                {rec.impact}
              </span>
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-muted/60 text-muted-foreground">
                {rec.category}
              </span>
            </div>
          </div>
          <div className="text-muted-foreground shrink-0 mt-1">
            {expanded ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
          </div>
        </div>
      </button>

      {/* Expanded detail */}
      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="px-5 pb-5 border-t border-border/50 pt-4">
              {/* Body text */}
              <div className="text-sm text-muted-foreground leading-relaxed mb-5 whitespace-pre-line">
                {rec.body}
              </div>

              {/* Numbers grid */}
              {rec.numbers.length > 0 && (
                <div className="grid grid-cols-3 gap-3 mb-5">
                  {rec.numbers.map((n, i) => (
                    <div
                      key={i}
                      className={`rounded-xl p-3.5 ${
                        n.highlight
                          ? `${cfg.bg} border ${cfg.border}`
                          : "bg-muted/40 border border-border/40"
                      }`}
                    >
                      <p className="text-[11px] text-muted-foreground mb-1">{n.label}</p>
                      <p className={`text-base font-bold ${n.highlight ? cfg.color : "text-foreground"}`}>
                        {n.value}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              {/* Action callout */}
              <div className="flex items-start gap-3 p-3.5 rounded-xl bg-primary/5 border border-primary/15">
                <Info size={15} className="text-primary mt-0.5 shrink-0" />
                <p className="text-xs text-muted-foreground leading-relaxed">{rec.action}</p>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

// ─── Priority Summary Bar ────────────────────────────────────────────────────

function PrioritySummaryBar({
  recs,
  activeFilter,
  onFilter,
}: {
  recs: StructuredRecommendation[];
  activeFilter: string;
  onFilter: (f: string) => void;
}) {
  const counts = {
    all: recs.length,
    critical: recs.filter(r => r.priority === "critical").length,
    high: recs.filter(r => r.priority === "high").length,
    medium: recs.filter(r => r.priority === "medium").length,
    low: recs.filter(r => r.priority === "low").length,
  };

  const filters = [
    { key: "all", label: `All (${counts.all})`, className: "text-foreground" },
    { key: "critical", label: `🔴 Critical (${counts.critical})`, className: "text-red-600 dark:text-red-400" },
    { key: "high", label: `🟠 High (${counts.high})`, className: "text-orange-600 dark:text-orange-400" },
    { key: "medium", label: `🟡 Medium (${counts.medium})`, className: "text-yellow-600 dark:text-yellow-400" },
    { key: "low", label: `🟢 Improvements (${counts.low})`, className: "text-green-600 dark:text-green-400" },
  ];

  return (
    <div className="flex flex-wrap gap-2 mb-6">
      {filters.map(f => (
        <button
          key={f.key}
          onClick={() => onFilter(f.key)}
          className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-all ${
            activeFilter === f.key
              ? "bg-foreground text-background shadow-sm"
              : "bg-muted/50 text-muted-foreground hover:bg-muted hover:text-foreground"
          } ${f.className && activeFilter !== f.key ? f.className : ""}`}
        >
          {f.label}
        </button>
      ))}
    </div>
  );
}

// ─── Main Page ───────────────────────────────────────────────────────────────

export default function Insights() {
  const [insights, setInsights] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"recommendations" | "report">("recommendations");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const generateMutation = useGenerateInsights();

  const { data: intake, isLoading: loadingIntake } = useIntake();
  const { data: assets = [], isLoading: loadingAssets } = useAssets();
  const { data: portfoliosList = [], isLoading: loadingPortfolios } = usePortfolios();
  const { data: allHoldings = [], isLoading: loadingHoldings } = useAllUserHoldings();
  const { data: recsData, isLoading: loadingRecs, error: recsError, refetch: refetchRecs } = useRecommendations();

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

  const totalAssets = assets.reduce((sum: number, a: any) => sum + Number(a.value), 0) + Number(intake?.primaryHomeValue || 0);

  const recommendations = recsData?.recommendations ?? [];
  const filteredRecs = priorityFilter === "all"
    ? recommendations
    : recommendations.filter(r => r.priority === priorityFilter);

  const criticalCount = recommendations.filter(r => r.priority === "critical").length;
  const highCount = recommendations.filter(r => r.priority === "high").length;
  const urgentCount = criticalCount + highCount;

  const handleGenerate = async () => {
    try {
      const data = await generateMutation.mutateAsync();
      setInsights(data.insights);
      setActiveTab("report");
    } catch (e) {
      console.error("Failed to generate insights", e);
    }
  };

  return (
    <AppLayout>
      <div className="max-w-4xl mx-auto space-y-8" id="insights-content">
        {/* Print header */}
        <div className="print-header hidden">
          <div className="flex items-center gap-3 mb-2">
            <img src={logoIcon} alt="" className="h-10 w-10 object-contain" />
            <span className="text-2xl font-bold tracking-tight" style={{ fontFamily: "Outfit, sans-serif" }}>
              <span style={{ color: "#6366f1" }}>Glide</span>
              <span style={{ color: "#f97316" }}>Pathway</span>
            </span>
          </div>
          <div className="text-sm text-gray-500 mb-6">
            Report generated on {new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })}
          </div>
          <hr className="mb-6 border-gray-300" />
        </div>

        {/* Page header */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-2 gap-4 no-print">
          <div>
            <h1 className="text-3xl font-display font-bold text-foreground tracking-tight flex items-center gap-2">
              <Sparkles className="text-primary" /> Retirement Planning
            </h1>
            <p className="text-muted-foreground mt-1">Personalized insights and tools for your retirement roadmap.</p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <ReportDownloadButton />
            {insights && (
              <button
                onClick={() => window.print()}
                className="px-4 py-2 rounded-xl font-semibold border border-border bg-background text-foreground hover:bg-muted transition-all flex items-center gap-2 text-sm"
              >
                <Printer size={16} /> Print Report
              </button>
            )}
            <button
              onClick={handleGenerate}
              disabled={generateMutation.isPending}
              className="px-4 py-2 rounded-xl font-semibold bg-gradient-to-r from-primary to-indigo-600 text-white shadow-lg shadow-primary/20 hover:shadow-xl hover:shadow-primary/30 hover:-translate-y-0.5 disabled:opacity-50 transition-all flex items-center gap-2 text-sm"
              data-testid="button-generate-insights"
            >
              {generateMutation.isPending ? (
                <><RefreshCw size={16} className="animate-spin" /> Analyzing...</>
              ) : (
                <><Lightbulb size={16} /> {insights ? "Refresh AI Report" : "Generate AI Report"}</>
              )}
            </button>
          </div>
        </div>

        {/* Tab nav */}
        <div className="flex gap-1 p-1 bg-muted/50 rounded-xl w-fit no-print">
          <button
            onClick={() => setActiveTab("recommendations")}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
              activeTab === "recommendations"
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <span className="flex items-center gap-2">
              <Zap size={14} />
              Recommendations
              {urgentCount > 0 && (
                <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-red-500 text-white text-[10px] font-bold">
                  {urgentCount}
                </span>
              )}
            </span>
          </button>
          <button
            onClick={() => setActiveTab("report")}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
              activeTab === "report"
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <span className="flex items-center gap-2">
              <BarChart3 size={14} />
              AI Report
              {insights && (
                <span className="inline-flex items-center justify-center w-2 h-2 rounded-full bg-green-500" />
              )}
            </span>
          </button>
        </div>

        {/* ── RECOMMENDATIONS TAB ── */}
        {activeTab === "recommendations" && (
          <div className="space-y-4 no-print">
            {loadingRecs ? (
              <div className="glass-panel p-10 rounded-3xl flex flex-col items-center gap-4">
                <div className="w-10 h-10 border-3 border-primary/20 border-t-primary rounded-full animate-spin" />
                <p className="text-muted-foreground text-sm">Calibrating recommendations to your retirement calculator...</p>
              </div>
            ) : recsError ? (
              <div className="glass-panel p-8 rounded-3xl text-center border-dashed border-2 bg-muted/10">
                <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mb-4 mx-auto">
                  <Lightbulb size={32} className="text-primary" />
                </div>
                <h2 className="text-xl font-bold font-display mb-2">Recommendations require Plus plan</h2>
                <p className="text-muted-foreground max-w-md mx-auto text-sm">
                  Upgrade to Plus or start a free trial to unlock prioritized, dollar-quantified recommendations calibrated to your retirement calculator.
                </p>
              </div>
            ) : recommendations.length === 0 ? (
              <div className="glass-panel p-10 rounded-3xl text-center border-dashed border-2 bg-muted/10">
                <div className="w-16 h-16 bg-green-100 dark:bg-green-900/30 rounded-full flex items-center justify-center mb-4 mx-auto">
                  <CheckCircle2 size={32} className="text-green-600 dark:text-green-400" />
                </div>
                <h2 className="text-xl font-bold font-display mb-2">Your plan looks solid!</h2>
                <p className="text-muted-foreground max-w-md mx-auto text-sm">
                  No high-priority recommendations found based on your current profile. Keep your data updated and check back as your situation changes.
                </p>
              </div>
            ) : (
              <>
                {/* Urgent alert */}
                {urgentCount > 0 && (
                  <div className="flex items-start gap-3 p-4 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800/50">
                    <AlertTriangle size={18} className="text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
                    <p className="text-sm text-red-800 dark:text-red-300">
                      <strong>{urgentCount} item{urgentCount > 1 ? "s" : ""}</strong> need{urgentCount === 1 ? "s" : ""} attention — {criticalCount > 0 ? `${criticalCount} critical` : ""}{criticalCount > 0 && highCount > 0 ? " and " : ""}{highCount > 0 ? `${highCount} high-priority` : ""}. Click each card to see the impact and suggested approach.
                    </p>
                  </div>
                )}

                {/* Metadata */}
                <div className="flex items-center justify-between">
                  <PrioritySummaryBar
                    recs={recommendations}
                    activeFilter={priorityFilter}
                    onFilter={setPriorityFilter}
                  />
                  {recsData?.generatedAt && (
                    <p className="text-xs text-muted-foreground hidden md:block">
                      Updated {new Date(recsData.generatedAt).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" })}
                      <button onClick={() => refetchRecs()} className="ml-2 text-primary hover:underline">Refresh</button>
                    </p>
                  )}
                </div>

                {/* Cards */}
                <div className="space-y-3">
                  {filteredRecs.map((rec, i) => (
                    <RecommendationCard key={rec.id} rec={rec} index={i} />
                  ))}
                  {filteredRecs.length === 0 && (
                    <p className="text-center text-muted-foreground text-sm py-8">
                      No {priorityFilter} priority recommendations found.
                    </p>
                  )}
                </div>

                {/* Disclaimer */}
                <div className="flex items-start gap-3 p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 mt-4">
                  <ShieldAlert size={18} className="text-amber-600 dark:text-amber-400 mt-0.5 shrink-0" />
                  <p className="text-xs text-amber-800 dark:text-amber-300 leading-relaxed">
                    These observations are for informational and educational purposes only. They are calibrated to your profile data but are not personalized financial advice. Please consult a qualified financial professional for decisions specific to your situation.
                  </p>
                </div>
              </>
            )}
          </div>
        )}

        {/* ── AI REPORT TAB ── */}
        {activeTab === "report" && (
          <div className="space-y-6">
            {generateMutation.isPending ? (
              <div className="glass-panel p-8 rounded-3xl space-y-6 no-print">
                <div className="flex items-center gap-4 mb-8">
                  <div className="w-12 h-12 rounded-full bg-primary/20 animate-pulse flex items-center justify-center">
                    <Sparkles size={24} className="text-primary animate-bounce" />
                  </div>
                  <div>
                    <h3 className="font-bold text-xl">Analyzing your profile...</h3>
                    <p className="text-muted-foreground text-sm">Evaluating retirement projections, income coverage, and planning gaps</p>
                  </div>
                </div>
                <div className="space-y-3">
                  <div className="h-4 bg-muted rounded-full w-3/4 animate-pulse" />
                  <div className="h-4 bg-muted rounded-full w-full animate-pulse" />
                  <div className="h-4 bg-muted rounded-full w-5/6 animate-pulse" />
                </div>
                <div className="space-y-3 pt-6">
                  <div className="h-4 bg-muted rounded-full w-full animate-pulse" />
                  <div className="h-4 bg-muted rounded-full w-4/5 animate-pulse" />
                </div>
              </div>
            ) : insights ? (
              <>
                <div className="flex items-start gap-3 p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 print-disclaimer" data-testid="disclaimer-banner">
                  <ShieldAlert size={18} className="text-amber-600 dark:text-amber-400 mt-0.5 shrink-0" />
                  <p className="text-sm text-amber-800 dark:text-amber-300 leading-relaxed">
                    This report is for informational and educational purposes only. It is not intended to serve as your sole retirement plan or as personalized financial advice. GlidePathway is here to help you explore your options — please consult a qualified financial professional for decisions specific to your situation.
                  </p>
                </div>

                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="glass-panel p-8 md:p-10 rounded-3xl prose prose-slate dark:prose-invert max-w-none print-analysis"
                >
                  {insights.split("\n\n").map((paragraph, i) => {
                    if (paragraph.startsWith("## ")) {
                      return <h2 key={i} className="text-2xl font-display font-bold mt-8 mb-4 text-foreground">{paragraph.replace("## ", "")}</h2>;
                    }
                    if (paragraph.startsWith("### ")) {
                      return <h3 key={i} className="text-xl font-display font-bold mt-6 mb-3 text-foreground">{paragraph.replace("### ", "")}</h3>;
                    }
                    if (paragraph.startsWith("- ")) {
                      const listItems = paragraph.split("\n");
                      return (
                        <ul key={i} className="space-y-2 mb-4">
                          {listItems.map((item, j) => (
                            <li key={j} className="flex gap-2">
                              <span className="text-primary mt-1">•</span>
                              <span>{item.replace("- ", "")}</span>
                            </li>
                          ))}
                        </ul>
                      );
                    }
                    return <p key={i} className="mb-4 text-muted-foreground leading-relaxed">{paragraph}</p>;
                  })}
                </motion.div>
              </>
            ) : (
              <div className="glass-panel p-12 rounded-3xl text-center flex flex-col items-center justify-center border-dashed border-2 bg-muted/10 no-print">
                <div className="w-20 h-20 bg-primary/10 rounded-full flex items-center justify-center mb-6">
                  <Lightbulb size={40} className="text-primary" />
                </div>
                <h2 className="text-2xl font-bold font-display mb-2">Ready for your AI Report?</h2>
                <p className="text-muted-foreground max-w-lg mb-8 text-lg">
                  Click generate to receive a comprehensive Retirement Glidepath report — fully calibrated to your profile numbers, income projections, and planning gaps.
                </p>
                <button
                  onClick={handleGenerate}
                  className="px-8 py-3 rounded-full font-bold bg-foreground text-background shadow-lg hover:shadow-xl hover:-translate-y-1 transition-all"
                  data-testid="button-generate-first-report"
                >
                  Generate AI Report
                </button>
              </div>
            )}
          </div>
        )}

        {/* ── Advanced Tools (tier-gated) ── */}
        <TierGate
          requiredTier="plus"
          featureName="Advanced Planning"
          description="Unlock detailed tax impact modeling, healthcare cost trajectories, and a year-by-year retirement breakdown — all calibrated to your inflation, tax rate, and Social Security timeline."
        >
          <AdvancedPlanningPanel
            intake={intake}
            portfolioValuePreTax={portfolioValuePreTax}
            portfolioValueRoth={portfolioValueRoth}
            portfolioValueTaxable={portfolioValueTaxable}
            retirementSavings={retirementSavings}
            totalAssets={totalAssets}
          />
        </TierGate>

        <TierGate
          requiredTier="pro"
          featureName="What-If Scenario Modeling"
          description="Drag sliders to instantly see how retiring earlier, changing your return rate, adjusting contributions, or delaying Social Security reshapes your entire retirement glidepath."
        >
          <WhatIfPanel
            intake={intake}
            portfolioValue={portfolioValue}
            retirementSavings={retirementSavings}
            totalAssets={totalAssets}
          />
        </TierGate>

        <TierGate
          requiredTier="pro"
          featureName="Monte Carlo Simulation"
          description="Run 1,000 randomized simulations of your retirement using your risk profile's volatility — and see the full distribution of outcomes, your plan's success rate, and worst-case scenarios."
        >
          <MonteCarloPanel
            intake={intake}
            portfolioValue={portfolioValue}
            retirementSavings={retirementSavings}
            totalAssets={totalAssets}
          />
        </TierGate>

        <TierGate
          requiredTier="pro"
          featureName="Tax-Optimized Withdrawal Strategy"
          description="See exactly which accounts to draw from each year, when to execute Roth conversions, how RMDs will affect your tax bracket, and your projected net after-tax retirement income."
        >
          <WithdrawalPlannerPanel
            intake={intake}
            portfolioValuePreTax={portfolioValuePreTax}
            portfolioValueRoth={portfolioValueRoth}
            portfolioValueTaxable={portfolioValueTaxable}
            retirementSavings={retirementSavings}
          />
        </TierGate>

        <TierGate
          requiredTier="pro"
          featureName="Spousal Coordination Planning"
          description="Coordinate two retirements, optimize Social Security claiming for both spouses, analyze survivor benefits, and bridge the income gap between staggered retirement dates."
        >
          <SpouseCoordPanel
            intake={intake}
            portfolioValue={portfolioValue}
            retirementSavings={retirementSavings}
            totalAssets={totalAssets}
          />
        </TierGate>
      </div>
    </AppLayout>
  );
}
