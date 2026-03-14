/**
 * T001 / T010 — TierGate component (updated)
 *
 * Wraps content that requires a minimum tier.
 * Shows a rich upgrade prompt with feature preview bullets for under-tier users.
 */

import { Link } from "wouter";
import { Lock, Sparkles, Zap, ArrowRight, Check, Clock } from "lucide-react";
import { useTier, type Tier, TIER_LABELS } from "@/hooks/use-tier";
import { useState } from "react";

interface TierGateProps {
  requiredTier: Tier;
  featureName?: string;
  description?: string;
  children: React.ReactNode;
  /** If true, renders a compact inline lock badge instead of a full panel */
  inline?: boolean;
  /** Optional list of feature bullets to show inside the gate */
  features?: string[];
}

const TIER_ACCENT: Record<Tier, string> = {
  free: "bg-muted border-border",
  plus: "bg-gradient-to-br from-indigo-500/5 to-indigo-500/10 border-indigo-500/20",
  pro:  "bg-gradient-to-br from-orange-500/5 to-orange-500/10 border-orange-500/20",
};

const TIER_ICON_BG: Record<Tier, string> = {
  free: "bg-muted text-muted-foreground",
  plus: "bg-indigo-500/10 text-indigo-500",
  pro:  "bg-orange-500/10 text-orange-500",
};

const TIER_BUTTON: Record<Tier, string> = {
  free: "",
  plus: "bg-primary hover:bg-primary/90 text-white shadow-lg shadow-primary/20",
  pro:  "bg-gradient-to-r from-primary to-orange-500 hover:opacity-90 text-white shadow-lg shadow-orange-500/20",
};

const TIER_BADGE: Record<Tier, string> = {
  free: "bg-muted text-muted-foreground border-border",
  plus: "bg-indigo-500/10 text-indigo-600 border-indigo-500/20 dark:text-indigo-400",
  pro:  "bg-orange-500/10 text-orange-600 border-orange-500/20 dark:text-orange-400",
};

// Default feature previews per tier if none provided
const DEFAULT_FEATURES: Record<Tier, string[]> = {
  free: [],
  plus: [
    "AI-powered portfolio analysis",
    "Tax impact modeling on withdrawals",
    "Healthcare cost trajectory",
    "Year-by-year retirement breakdown",
    "PDF retirement report export",
  ],
  pro: [
    "What-if scenario modeling with live sliders",
    "Monte Carlo simulation — 1,000 randomized runs",
    "Tax-optimized withdrawal strategy + RMD schedule",
    "Spousal coordination & survivor benefit analysis",
    "AI advisor chat with your full financial context",
  ],
};

export function TierGate({
  requiredTier,
  featureName,
  description,
  children,
  inline = false,
  features,
}: TierGateProps) {
  const { tier, isPlusOrHigher, isProOrHigher, isLoading, trialUsed, startTrial } = useTier();
  const [trialLoading, setTrialLoading] = useState(false);
  const [trialStarted, setTrialStarted] = useState(false);
  const [trialError, setTrialError] = useState("");

  if (isLoading) {
    return <div className="h-32 rounded-2xl bg-muted/40 animate-pulse" />;
  }

  const hasAccess =
    requiredTier === "plus" ? isPlusOrHigher :
    requiredTier === "pro"  ? isProOrHigher  :
    true;

  if (hasAccess) return <>{children}</>;

  const tierLabel = TIER_LABELS[requiredTier];
  const name = featureName ?? `${tierLabel} Feature`;
  const desc = description ?? `This feature is available on the ${tierLabel} plan and above.`;
  const bullets = features ?? DEFAULT_FEATURES[requiredTier];
  const canTrial = !trialUsed && (tier === "free");

  const handleStartTrial = async () => {
    setTrialLoading(true);
    setTrialError("");
    try {
      await startTrial(requiredTier as "plus" | "pro");
      setTrialStarted(true);
    } catch (e: any) {
      setTrialError(e.message || "Could not start trial");
    } finally {
      setTrialLoading(false);
    }
  };

  if (inline) {
    return (
      <span className={`inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-full border ${TIER_BADGE[requiredTier]}`}>
        <Lock size={10} /> {tierLabel}
      </span>
    );
  }

  return (
    <div className={`rounded-2xl border p-8 ${TIER_ACCENT[requiredTier]}`}>
      <div className="flex flex-col md:flex-row gap-8 items-start">
        {/* Left: icon + heading + description + bullets */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-3 mb-3">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${TIER_ICON_BG[requiredTier]}`}>
              {requiredTier === "plus" ? <Sparkles size={20} /> : <Zap size={20} />}
            </div>
            <div className="flex items-center gap-2">
              <h3 className="font-display font-bold text-lg text-foreground">{name}</h3>
              <span className={`text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 rounded-full border ${TIER_BADGE[requiredTier]}`}>
                {tierLabel}
              </span>
            </div>
          </div>
          <p className="text-muted-foreground text-sm leading-relaxed mb-5 max-w-lg">{desc}</p>

          {bullets.length > 0 && (
            <ul className="space-y-2 mb-5">
              {bullets.map((b, i) => (
                <li key={i} className="flex items-center gap-2.5 text-sm text-foreground/80">
                  <span className={`w-4 h-4 rounded-full flex items-center justify-center shrink-0 ${TIER_ICON_BG[requiredTier]}`}>
                    <Check size={9} />
                  </span>
                  {b}
                </li>
              ))}
            </ul>
          )}

          {trialError && (
            <p className="text-xs text-red-500 mb-3">{trialError}</p>
          )}

          <p className="text-xs text-muted-foreground">
            {requiredTier === "plus" ? "Plus from $9/mo · " : "Pro from $29/mo · "}
            <Link href="/pricing" className="underline hover:text-foreground transition-colors">
              Compare all plans
            </Link>
          </p>
        </div>

        {/* Right: CTAs */}
        <div className="flex flex-col gap-3 md:items-end shrink-0 w-full md:w-auto">
          {trialStarted ? (
            <div className="flex items-center gap-2 px-5 py-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-sm font-semibold">
              <Check size={16} /> Trial activated! Refresh to access.
            </div>
          ) : canTrial ? (
            <>
              <button
                onClick={handleStartTrial}
                disabled={trialLoading}
                className={`flex items-center gap-2 px-6 py-3 rounded-xl font-semibold text-sm transition-all hover:-translate-y-0.5 disabled:opacity-60 w-full md:w-auto justify-center ${TIER_BUTTON[requiredTier]}`}
              >
                <Clock size={15} />
                {trialLoading ? "Starting trial…" : `Start 7-Day Free Trial`}
              </button>
              <Link href="/pricing">
                <button className={`flex items-center gap-2 px-6 py-2.5 rounded-xl font-semibold text-sm transition-all hover:-translate-y-0.5 border border-border bg-background text-foreground hover:bg-muted w-full md:w-auto justify-center`}>
                  Upgrade to {tierLabel} <ArrowRight size={14} />
                </button>
              </Link>
              <p className="text-[10px] text-muted-foreground text-center md:text-right">No credit card required for trial</p>
            </>
          ) : (
            <>
              <Link href="/pricing">
                <button className={`flex items-center gap-2 px-6 py-3 rounded-xl font-semibold text-sm transition-all hover:-translate-y-0.5 w-full md:w-auto justify-center ${TIER_BUTTON[requiredTier]}`}>
                  Upgrade to {tierLabel} <ArrowRight size={15} />
                </button>
              </Link>
              <Link href="/pricing">
                <button className="text-xs text-muted-foreground hover:text-foreground transition-colors underline text-center md:text-right w-full block">
                  View all plans
                </button>
              </Link>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * TierBadge — shows the user's current tier in the sidebar / profile.
 */
export function TierBadge() {
  const { tier, tierLabel, isLoading } = useTier();
  if (isLoading) return null;

  const styles: Record<Tier, string> = {
    free:  "bg-muted text-muted-foreground border-border",
    plus:  "bg-indigo-500/10 text-indigo-600 border-indigo-500/20 dark:text-indigo-400",
    pro:   "bg-orange-500/10 text-orange-600 border-orange-500/20 dark:text-orange-400",
  };

  return (
    <span className={`inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 rounded-full border ${styles[tier as Tier]}`}>
      {tier === "plus" && <Sparkles size={9} />}
      {tier === "pro"  && <Zap size={9} />}
      {tierLabel}
    </span>
  );
}
