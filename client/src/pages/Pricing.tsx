import { useState, useEffect, useRef } from "react";
import { Link } from "wouter";
import {
  Check, Crown, Sparkles, ArrowLeft, Zap, Shield,
  Sun, Moon, Lock, Unlock, ChevronDown, ChevronUp,
  TrendingUp, Bot, FileDown, Dices, SlidersHorizontal,
  Landmark, Users, HeartPulse, BarChart3, Briefcase,
  Star, CheckCircle2, ArrowRight, Infinity, Clock, ExternalLink,
} from "lucide-react";
import logoIcon from "@assets/glidepathway-logo-icon.png";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { useTheme } from "@/components/ThemeProvider";
import { useTier, type Tier, TIER_LABELS } from "@/hooks/use-tier";
import { useQueryClient } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";

const FEATURES = [
  { label: "Portfolio tracking",                              free: "1 portfolio, 10 holdings", plus: "Unlimited", pro: "Unlimited", icon: <Briefcase size={14} /> },
  { label: "Net worth dashboard",                             free: true,  plus: true,  pro: true,  icon: <TrendingUp size={14} /> },
  { label: "Retirement glidepath",                            free: true,  plus: true,  pro: true,  icon: <TrendingUp size={14} /> },
  { label: "Retirement readiness score",                      free: true,  plus: true,  pro: true,  icon: <BarChart3 size={14} /> },
  { label: "Asset, debt & subscription tracking",             free: true,  plus: true,  pro: true,  icon: <Shield size={14} /> },
  { label: "AI portfolio analysis",                           free: false, plus: true,  pro: true,  icon: <Sparkles size={14} />, highlight: true },
  { label: "AI goal guidance",                                free: false, plus: true,  pro: true,  icon: <Sparkles size={14} /> },
  { label: "Advanced planning (tax, healthcare, inflation)",  free: false, plus: true,  pro: true,  icon: <HeartPulse size={14} />, highlight: true },
  { label: "PDF report export",                               free: false, plus: true,  pro: true,  icon: <FileDown size={14} /> },
  { label: "What-if scenario modeling",                       free: false, plus: false, pro: true,  icon: <SlidersHorizontal size={14} />, highlight: true },
  { label: "Monte Carlo simulation (1,000 runs)",             free: false, plus: false, pro: true,  icon: <Dices size={14} />, highlight: true },
  { label: "Tax-optimized withdrawal strategy",               free: false, plus: false, pro: true,  icon: <Landmark size={14} /> },
  { label: "Spousal coordination planning",                   free: false, plus: false, pro: true,  icon: <Users size={14} /> },
  { label: "AI chat advisor with full context",               free: false, plus: false, pro: true,  icon: <Bot size={14} />, highlight: true },
  { label: "Priority support",                                free: false, plus: false, pro: true,  icon: <Shield size={14} /> },
];

const TIER_RANK: Record<string, number> = { free: 0, plus: 1, pro: 2 };

function makeTiers(annual: boolean) {
  const plusMonthly = annual ? 7 : 9;
  const proMonthly  = annual ? 22 : 29;
  return [
    {
      id: "free",
      name: "Free",
      price: 0,
      priceDisplay: "Free",
      period: "",
      annualNote: null as string | null,
      tagline: "Track your finances. Start your retirement journey.",
      badge: null as string | null,
      badgeGradient: false,
      accentColor: "border-border",
      headerBg: "bg-muted/20",
      buttonClass: "border border-border bg-background text-foreground hover:bg-muted",
      bulletColor: "text-emerald-500",
      features: [
        { icon: <Briefcase size={13}/>, text: "1 portfolio, up to 10 holdings" },
        { icon: <TrendingUp size={13}/>, text: "Net worth dashboard" },
        { icon: <TrendingUp size={13}/>, text: "Retirement glidepath projection" },
        { icon: <BarChart3 size={13}/>, text: "Retirement readiness score" },
        { icon: <Shield size={13}/>, text: "Asset, debt & subscription tracking" },
        { icon: <CheckCircle2 size={13}/>, text: "Cash flow overview" },
      ],
    },
    {
      id: "plus",
      name: "Plus",
      price: plusMonthly,
      priceDisplay: `$${plusMonthly}`,
      period: "/mo",
      annualNote: annual ? `Billed $${plusMonthly * 12}/yr` : "Or $84/yr — save $24",
      tagline: "AI-powered analysis for smarter retirement decisions.",
      badge: "Best Value",
      badgeGradient: false,
      accentColor: "border-primary/40",
      headerBg: "bg-primary/5",
      buttonClass: "bg-primary text-primary-foreground hover:bg-primary/90 shadow-lg shadow-primary/20",
      bulletColor: "text-primary",
      features: [
        { icon: <CheckCircle2 size={13}/>, text: "Everything in Free" },
        { icon: <Infinity size={13}/>, text: "Unlimited portfolios & holdings" },
        { icon: <Sparkles size={13}/>, text: "AI portfolio analysis" },
        { icon: <Sparkles size={13}/>, text: "AI-powered goal guidance" },
        { icon: <HeartPulse size={13}/>, text: "Advanced planning — tax, healthcare, inflation & LTC" },
        { icon: <FileDown size={13}/>, text: "PDF retirement report export" },
      ],
    },
    {
      id: "pro",
      name: "Pro",
      price: proMonthly,
      priceDisplay: `$${proMonthly}`,
      period: "/mo",
      annualNote: annual ? `Billed $${proMonthly * 12}/yr` : "Or $264/yr — save $84",
      tagline: "Full-spectrum retirement planning power for serious planners.",
      badge: "Most Powerful",
      badgeGradient: true,
      accentColor: "border-orange-500/30",
      headerBg: "bg-orange-500/5",
      buttonClass: "bg-gradient-to-r from-primary to-orange-500 text-white hover:opacity-90 shadow-lg shadow-orange-500/20",
      bulletColor: "text-orange-500",
      features: [
        { icon: <CheckCircle2 size={13}/>, text: "Everything in Plus" },
        { icon: <SlidersHorizontal size={13}/>, text: "What-if scenario modeling" },
        { icon: <Dices size={13}/>, text: "Monte Carlo simulation — 1,000 runs" },
        { icon: <Landmark size={13}/>, text: "Tax-optimized withdrawal strategy + RMD schedule" },
        { icon: <Users size={13}/>, text: "Spousal coordination & survivor benefit analysis" },
        { icon: <Bot size={13}/>, text: "AI advisor chat with full financial context" },
        { icon: <Shield size={13}/>, text: "Priority support" },
      ],
    },
  ];
}

const TESTIMONIALS = [
  { quote: "The Monte Carlo simulation gave me real confidence that our plan would survive a market downturn.", author: "David R.", subtitle: "Retired at 59" },
  { quote: "The tax withdrawal optimizer alone saved us from bumping into a higher bracket in our first year of retirement.", author: "Jennifer & Tom K.", subtitle: "5 years from retirement" },
  { quote: "Finally a tool that accounts for both of our Social Security strategies and our staggered retirement dates.", author: "Maria L.", subtitle: "Pro member" },
];

const STATS = [
  { value: "12,000+", label: "Members planning their retirement" },
  { value: "$2.4B+", label: "In assets tracked" },
  { value: "4.9★", label: "Average member rating" },
];

const FAQS = [
  { q: "Can I switch plans at any time?", a: "Yes — upgrade or downgrade any time. New features activate immediately on upgrade. On downgrade, access continues through the billing period." },
  { q: "Is my financial data secure?", a: "All data is encrypted in transit and at rest. GlidePathway never sells your data or shares it with advertisers." },
  { q: "What payment methods are accepted?", a: "All major credit and debit cards via Stripe. No contracts — cancel any time." },
  { q: "Does the Free plan have limits?", a: "Free users get 1 portfolio with up to 10 holdings. AI features, advanced planning, and Pro tools require a paid plan." },
  { q: "How accurate are the projections?", a: "Projections use your entered assumptions (return rate, inflation, contribution). Monte Carlo adds realistic volatility. All numbers are estimates — not guaranteed outcomes." },
  { q: "Is this financial advice?", a: "No. GlidePathway is an educational planning tool. All projections and AI insights are informational only. Consult a licensed financial advisor for personalized guidance." },
];

function FeatureCell({ value }: { value: boolean | string }) {
  if (value === false) return <span className="text-muted-foreground/25 text-lg font-light">—</span>;
  if (value === true)  return <Check size={16} className="text-emerald-500 mx-auto" />;
  return <span className="text-xs font-semibold text-foreground">{value}</span>;
}

type StripePrice = { id: string; unitAmount: number; recurring: { interval: string } | null; metadata: any };
type StripeProduct = { id: string; name: string; tier: string | null; prices: StripePrice[] };

function UpgradeCTA({ tierId, currentTier, label, className, trialUsed, annual }: { tierId: string; currentTier: string; label: string; className: string; trialUsed: boolean; annual: boolean }) {
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [trialLoading, setTrialLoading] = useState(false);
  const [trialDone, setTrialDone] = useState(false);
  const queryClient = useQueryClient();
  const { startTrial } = useTier();
  const isCurrent   = tierId === currentTier;
  const isDowngrade = TIER_RANK[tierId] < TIER_RANK[currentTier];
  const canTrial    = !trialUsed && tierId !== "free" && currentTier === "free";

  const handleUpgrade = async () => {
    if (isCurrent || loading) return;
    setLoading(true);
    try {
      // Downgrade / cancel: open Stripe Billing Portal so the user can manage/cancel
      if (tierId === "free" || isDowngrade) {
        const resp = await fetch("/api/stripe/portal", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
        });
        if (resp.ok) {
          const data = await resp.json();
          if (data.url) { window.location.href = data.url; return; }
        }
        // Fallback for dev/users without a Stripe customer (no subscription to cancel)
        await fetch("/api/user/tier", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ tier: tierId }),
        });
        await queryClient.invalidateQueries({ queryKey: ["/api/user/tier"] });
        setDone(true);
        setTimeout(() => setDone(false), 2500);
        return;
      }

      // Paid upgrade: send to Stripe Checkout (server resolves the price)
      const resp = await fetch("/api/stripe/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ tier: tierId, interval: annual ? "year" : "month" }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.url) {
        alert(data.message || "Could not start checkout.");
        return;
      }
      window.location.href = data.url;
    } finally { setLoading(false); }
  };

  const handleTrial = async () => {
    setTrialLoading(true);
    try {
      await startTrial(tierId as "plus" | "pro");
      setTrialDone(true);
    } catch (e: any) {
      alert(e.message || "Could not start trial");
    } finally { setTrialLoading(false); }
  };

  if (isCurrent) {
    return (
      <button disabled className="w-full py-3 rounded-xl font-semibold text-sm border border-border text-muted-foreground cursor-default flex items-center justify-center gap-2" data-testid={`button-current-${tierId}`}>
        <CheckCircle2 size={15} className="text-emerald-500" /> Your Current Plan
      </button>
    );
  }

  if (trialDone) {
    return (
      <button disabled className="w-full py-3 rounded-xl font-semibold text-sm bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 flex items-center justify-center gap-2" data-testid={`button-trial-done-${tierId}`}>
        <CheckCircle2 size={15} /> Trial Active — Refresh to access
      </button>
    );
  }

  return (
    <div className="space-y-2">
      {/* Primary CTA always goes to Stripe checkout */}
      <button
        onClick={handleUpgrade}
        disabled={loading}
        className={`w-full py-3 rounded-xl font-semibold text-sm transition-all hover:-translate-y-0.5 hover:shadow-md disabled:opacity-60 flex items-center justify-center gap-2 ${className}`}
        data-testid={`button-upgrade-${tierId}`}
      >
        {loading ? "Redirecting to Stripe…" : done ? "✓ Plan Updated!" : isDowngrade ? `Switch to ${tierId.charAt(0).toUpperCase() + tierId.slice(1)}` : label}
        {!loading && !done && !isDowngrade && <ArrowRight size={14} />}
      </button>
      {/* Trial as subtle secondary option below the main button */}
      {canTrial && !isDowngrade && (
        <button
          onClick={handleTrial}
          disabled={trialLoading}
          className="w-full py-2 rounded-xl font-semibold text-xs transition-all hover:bg-muted disabled:opacity-60 flex items-center justify-center gap-1.5 text-muted-foreground hover:text-foreground border border-border/60"
          data-testid={`button-trial-${tierId}`}
        >
          <Clock size={12} />
          {trialLoading ? "Starting…" : "Or try free for 7 days — no card needed"}
        </button>
      )}
    </div>
  );
}

function DevSwitcher({ currentTier }: { currentTier: string }) {
  const [loading, setLoading] = useState(false);
  const queryClient = useQueryClient();
  const switchTo = async (t: string) => {
    if (t === currentTier || loading) return;
    setLoading(true);
    try {
      await fetch("/api/user/tier", { method: "PATCH", headers: { "Content-Type": "application/json" }, credentials: "include", body: JSON.stringify({ tier: t }) });
      await queryClient.invalidateQueries({ queryKey: ["/api/user/tier"] });
    } finally { setLoading(false); }
  };
  return (
    <div className="max-w-sm mx-auto mt-12 p-4 rounded-2xl border border-dashed border-border/60 bg-muted/20 text-center">
      <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mb-3">Dev / Test — Instant Tier Switch</p>
      <div className="flex gap-2 justify-center">
        {["free", "plus", "pro"].map(t => (
          <button key={t} onClick={() => switchTo(t)} disabled={loading || t === currentTier}
            className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all capitalize ${t === currentTier ? "bg-primary text-primary-foreground cursor-default" : "border border-border hover:bg-muted text-muted-foreground hover:text-foreground"}`}
            data-testid={`button-dev-switch-${t}`}>
            {t}
          </button>
        ))}
      </div>
      <p className="text-[10px] text-muted-foreground mt-2">Instantly unlocks/locks features across the app.</p>
    </div>
  );
}

function ComparisonTable() {
  const [open, setOpen] = useState(false);
  return (
    <div className="max-w-4xl mx-auto mt-10">
      <button onClick={() => setOpen(v => !v)} className="w-full flex items-center justify-center gap-2 py-3 text-sm font-semibold text-muted-foreground hover:text-foreground transition-colors" data-testid="button-toggle-comparison">
        {open ? <ChevronUp size={16}/> : <ChevronDown size={16}/>}
        {open ? "Hide" : "See full"} feature comparison
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="overflow-x-auto rounded-2xl border border-border/50 mt-2">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border">
                    <th className="text-left px-5 py-4 font-semibold text-muted-foreground w-[46%] bg-muted/20">Feature</th>
                    {[{ name: "Free", bg: "bg-muted/10" }, { name: "Plus", bg: "bg-primary/5" }, { name: "Pro", bg: "bg-orange-500/5" }].map(({ name, bg }) => (
                      <th key={name} className={`text-center px-4 py-4 font-bold text-foreground ${bg}`}>{name}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {FEATURES.map((f, i) => (
                    <tr key={f.label} className={`border-b border-border/30 ${i % 2 === 0 ? "" : "bg-muted/10"}`}>
                      <td className="px-5 py-3 flex items-center gap-2 text-foreground/90">
                        <span className="text-primary shrink-0">{f.icon}</span>
                        <span>{f.label}</span>
                        {f.highlight && <span className="text-[9px] font-bold text-primary bg-primary/10 px-1.5 py-0.5 rounded-full uppercase tracking-wide">Key</span>}
                      </td>
                      <td className="px-4 py-3 text-center bg-muted/5"><FeatureCell value={f.free} /></td>
                      <td className="px-4 py-3 text-center bg-primary/5"><FeatureCell value={f.plus} /></td>
                      <td className="px-4 py-3 text-center bg-orange-500/5"><FeatureCell value={f.pro} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function FAQ() {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <div className="max-w-2xl mx-auto mt-20 space-y-3">
      <h2 className="text-2xl font-display font-bold text-center text-foreground mb-8">Frequently Asked Questions</h2>
      {FAQS.map((faq, i) => (
        <div key={i} className="border border-border/50 rounded-xl overflow-hidden">
          <button onClick={() => setOpen(open === i ? null : i)} className="w-full flex items-center justify-between px-5 py-4 text-left font-semibold text-sm text-foreground hover:bg-muted/30 transition-colors" data-testid={`button-faq-${i}`}>
            {faq.q}
            {open === i ? <ChevronUp size={16} className="text-muted-foreground shrink-0" /> : <ChevronDown size={16} className="text-muted-foreground shrink-0" />}
          </button>
          <AnimatePresence>
            {open === i && (
              <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                <div className="px-5 pb-4 text-sm text-muted-foreground leading-relaxed border-t border-border/30 pt-3">{faq.a}</div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      ))}
    </div>
  );
}

export default function Pricing() {
  const { isAuthenticated } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { tier: currentTier, tierLabel, trialUsed } = useTier();
  const [annual, setAnnual] = useState(false);
  const [checkoutTriggering, setCheckoutTriggering] = useState(false);
  const [upgradeSuccess, setUpgradeSuccess] = useState(false);
  const queryClient = useQueryClient();

  // Auto-trigger checkout when returning from login/register with plan intent in URL
  const urlSearchParams = new URLSearchParams(window.location.search);
  const planFromUrl = urlSearchParams.get("plan");
  const intervalFromUrl = urlSearchParams.get("interval") || "month";

  // Handle successful Stripe checkout return (?upgraded=1)
  const upgradeHandledRef = useRef(false);
  useEffect(() => {
    if (urlSearchParams.get("upgraded") === "1" && !upgradeHandledRef.current) {
      upgradeHandledRef.current = true;
      window.history.replaceState({}, "", "/pricing");
      setUpgradeSuccess(true);
      // Refresh tier immediately so the UI shows the new plan
      queryClient.invalidateQueries({ queryKey: ["/api/user/tier"] });
      setTimeout(() => setUpgradeSuccess(false), 6000);
    }
  }, []);

  const startStripeCheckout = async (tierId: string, interval?: string) => {
    if (tierId !== "plus" && tierId !== "pro") return;
    setCheckoutTriggering(true);
    try {
      const resp = await fetch("/api/stripe/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ tier: tierId, interval: interval ?? (annual ? "year" : "month") }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.url) {
        alert(data.message || "Could not start checkout.");
        return;
      }
      window.location.href = data.url;
    } finally {
      setCheckoutTriggering(false);
    }
  };

  // Fire checkout automatically if redirected back from login/register with a plan intent.
  // Use a ref so it only fires once even across re-renders.
  const autoFiredRef = useRef(false);
  useEffect(() => {
    if (
      isAuthenticated &&
      planFromUrl && (planFromUrl === "plus" || planFromUrl === "pro") &&
      !autoFiredRef.current
    ) {
      autoFiredRef.current = true;
      window.history.replaceState({}, "", "/pricing");
      startStripeCheckout(planFromUrl, intervalFromUrl);
    }
  }, [isAuthenticated, planFromUrl]);

  const TIERS = makeTiers(annual);
  const nextTier = currentTier === "free" ? TIERS[1] : currentTier === "plus" ? TIERS[2] : null;

  return (
    <div className="min-h-screen bg-background">
      <header className="h-16 border-b border-border/50 bg-background/80 backdrop-blur-md flex items-center justify-between px-6 sticky top-0 z-50">
        <Link href="/" className="flex items-center gap-2.5" data-testid="link-home-brand">
          <img src={logoIcon} alt="" className="h-8 w-8 object-contain" />
          <span className="font-display font-bold text-lg tracking-tight">
            <span className="text-primary">Glide</span><span className="text-orange-500">Pathway</span>
          </span>
        </Link>
        <div className="flex items-center gap-3">
          {isAuthenticated && (
            <span className={`hidden sm:flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full border ${
              currentTier === "pro"  ? "bg-orange-500/10 text-orange-600 border-orange-500/20" :
              currentTier === "plus" ? "bg-primary/10 text-primary border-primary/20" :
              "bg-muted text-muted-foreground border-border"
            }`}>
              {currentTier === "free" ? <Lock size={12}/> : <Unlock size={12}/>} {tierLabel} Plan
            </span>
          )}
          <button onClick={toggleTheme} className="p-2 text-muted-foreground hover:text-foreground transition-colors" data-testid="button-theme-toggle-pricing">
            {theme === "dark" ? <Sun size={20}/> : <Moon size={20}/>}
          </button>
          {isAuthenticated
            ? <Link href="/"><Button variant="outline" size="sm" data-testid="link-back-dashboard"><ArrowLeft size={14} className="mr-1.5"/>Dashboard</Button></Link>
            : <a href="/api/login"><Button size="sm" data-testid="button-login-pricing">Sign In</Button></a>}
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-6 py-16">

        {/* Post-checkout success banner */}
        {upgradeSuccess && (
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-8 p-4 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 flex items-center gap-3"
          >
            <CheckCircle2 size={20} className="text-emerald-500 shrink-0" />
            <div>
              <p className="font-semibold text-sm text-foreground">Payment successful — welcome to {tierLabel}!</p>
              <p className="text-xs text-muted-foreground mt-0.5">Your new features are now active. Enjoy the upgrade.</p>
            </div>
          </motion.div>
        )}

        {isAuthenticated && currentTier !== "pro" && nextTier && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            className={`mb-10 p-4 rounded-2xl border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 ${
              currentTier === "free" ? "bg-primary/5 border-primary/20" : "bg-orange-500/5 border-orange-500/20"
            }`}
          >
            <div>
              <p className="font-semibold text-sm text-foreground">
                You're on the <span className="font-bold">{tierLabel}</span> plan —
                {currentTier === "free" && " you're missing AI analysis, advanced planning, and PDF export."}
                {currentTier === "plus" && " upgrade to Pro for Monte Carlo, scenario modeling, and AI chat."}
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">
                {nextTier.name} unlocks {nextTier.features.slice(1, 3).map(f => f.text.split("—")[0].trim()).join(", ")} and more.
              </p>
            </div>
            <button
              onClick={() => startStripeCheckout(nextTier.id)}
              className={`shrink-0 flex items-center gap-2 px-5 py-2 rounded-xl font-semibold text-sm transition-all hover:-translate-y-0.5 ${nextTier.buttonClass}`}
              data-testid="button-upgrade-banner"
            >
              Upgrade to {nextTier.name} <ArrowRight size={14} />
            </button>
          </motion.div>
        )}

        <div className="text-center mb-12">
          <Badge variant="secondary" className="mb-4" data-testid="badge-pricing-header">
            <Sparkles size={12} className="mr-1"/>Pricing
          </Badge>
          <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-foreground mb-4" data-testid="text-pricing-title">
            Choose your pathway
          </h1>
          <p className="text-muted-foreground text-lg max-w-xl mx-auto mb-8" data-testid="text-pricing-subtitle">
            Start free, add AI insights with Plus, or unlock the full retirement planning suite with Pro.
          </p>

          <div className="inline-flex items-center gap-1 bg-muted/50 rounded-full p-1 border border-border/50">
            <button
              onClick={() => setAnnual(false)}
              className={`px-5 py-2 rounded-full text-sm font-semibold transition-all ${!annual ? "bg-background shadow text-foreground border border-border/50" : "text-muted-foreground"}`}
              data-testid="button-monthly-toggle"
            >
              Monthly
            </button>
            <button
              onClick={() => setAnnual(true)}
              className={`px-5 py-2 rounded-full text-sm font-semibold transition-all flex items-center gap-2 ${annual ? "bg-background shadow text-foreground border border-border/50" : "text-muted-foreground"}`}
              data-testid="button-annual-toggle"
            >
              Annual
              <span className="text-[10px] font-bold text-emerald-600 bg-emerald-500/10 px-1.5 py-0.5 rounded-full">Save 22%</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-5xl mx-auto items-stretch">
          {TIERS.map((t) => {
            const isCurrent = t.id === currentTier;
            const isUpgrade = TIER_RANK[t.id] > TIER_RANK[currentTier];
            return (
              <div
                key={t.id}
                className={`relative flex flex-col rounded-2xl border bg-card overflow-hidden transition-all duration-200
                  ${t.accentColor}
                  ${isCurrent ? "ring-2 ring-primary/30" : ""}
                  ${isUpgrade ? "hover:shadow-xl hover:shadow-primary/5 hover:-translate-y-1" : ""}`}
                data-testid={`card-tier-${t.id}`}
              >
                {t.badge && (
                  <div className="absolute top-4 right-4 z-10">
                    {t.badgeGradient
                      ? <span className="flex items-center gap-1 text-[10px] font-bold px-2.5 py-1 rounded-full bg-gradient-to-r from-primary to-orange-500 text-white shadow-sm"><Crown size={10}/>{t.badge}</span>
                      : <span className="flex items-center gap-1 text-[10px] font-bold px-2.5 py-1 rounded-full bg-primary text-primary-foreground shadow-sm"><Zap size={10}/>{t.badge}</span>}
                  </div>
                )}
                {isCurrent && (
                  <div className="absolute top-4 left-4 z-10">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 border border-emerald-500/20">✓ Current</span>
                  </div>
                )}

                <div className={`p-6 pb-4 ${t.headerBg} border-b border-border/30`}>
                  <h2 className="font-display text-xl font-bold text-foreground mt-5 mb-1" data-testid={`text-tier-name-${t.id}`}>{t.name}</h2>
                  <div className="flex items-end gap-1 mb-1">
                    <span className="text-4xl font-display font-bold text-foreground" data-testid={`text-tier-price-${t.id}`}>{t.priceDisplay}</span>
                    {t.period && <span className="text-muted-foreground text-sm mb-1">{t.period}</span>}
                  </div>
                  {t.annualNote && <p className="text-[11px] text-muted-foreground">{t.annualNote}</p>}
                  <p className="text-xs text-muted-foreground mt-2 leading-snug">{t.tagline}</p>
                </div>

                <div className="p-6 flex flex-col flex-1">
                  <ul className="space-y-2.5 flex-1 mb-6">
                    {t.features.map((f, i) => (
                      <li key={i} className="flex items-start gap-2.5 text-sm text-foreground/90">
                        <span className={`mt-0.5 shrink-0 ${t.bulletColor}`}>{f.icon}</span>
                        <span>{f.text}</span>
                      </li>
                    ))}
                  </ul>

                  {isAuthenticated ? (
                    <UpgradeCTA
                      tierId={t.id}
                      currentTier={currentTier}
                      label={t.id === "free" ? "Downgrade to Free" : `Upgrade to ${t.name}`}
                      className={t.buttonClass}
                      trialUsed={!!trialUsed}
                      annual={annual}
                    />
                  ) : (
                    <a
                      href={t.id === "free" ? "/register" : `/register?plan=${t.id}&interval=${annual ? "year" : "month"}`}
                      className={`block w-full py-3 rounded-xl font-semibold text-sm text-center transition-all hover:-translate-y-0.5 hover:shadow-md flex items-center justify-center gap-2 ${t.buttonClass}`}
                      data-testid={`button-get-started-${t.id}`}
                    >
                      {t.id === "free" ? "Get Started Free" : `Start with ${t.name}`} <ArrowRight size={14} />
                    </a>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <ComparisonTable />

        <div className="grid grid-cols-3 gap-6 max-w-2xl mx-auto mt-16 mb-16">
          {STATS.map((s, i) => (
            <div key={i} className="text-center">
              <p className="text-3xl font-display font-bold text-foreground" data-testid={`text-stat-value-${i}`}>{s.value}</p>
              <p className="text-xs text-muted-foreground mt-1">{s.label}</p>
            </div>
          ))}
        </div>

        <div className="border border-border/30 rounded-2xl overflow-hidden mt-12">
          <div className="grid grid-cols-1 md:grid-cols-3">
            {TESTIMONIALS.map((t, i) => (
              <div key={i} className={`p-6 ${i < TESTIMONIALS.length - 1 ? "border-b md:border-b-0 md:border-r border-border/30" : ""}`}>
                <div className="flex gap-0.5 mb-3">{Array.from({length: 5}).map((_, s) => <Star key={s} size={12} className="text-amber-400 fill-current"/>)}</div>
                <p className="text-sm text-foreground/90 leading-relaxed italic mb-3">"{t.quote}"</p>
                <div>
                  <p className="text-xs font-bold text-foreground">{t.author}</p>
                  <p className="text-[10px] text-muted-foreground">{t.subtitle}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <FAQ />

        <div className="text-center mt-20 pb-8">
          <p className="text-sm text-muted-foreground">
            Questions? <a href="mailto:support@glidepathway.com" className="text-primary font-medium hover:underline">support@glidepathway.com</a>
            {" · "}
            <a href="#" className="text-muted-foreground hover:text-foreground">Privacy</a>
            {" · "}
            <a href="#" className="text-muted-foreground hover:text-foreground">Terms</a>
          </p>
        </div>

        {/* Dev tier switcher — only shown in development */}
        {import.meta.env.DEV && (
          <DevSwitcher currentTier={currentTier} />
        )}
      </div>
    </div>
  );
}
