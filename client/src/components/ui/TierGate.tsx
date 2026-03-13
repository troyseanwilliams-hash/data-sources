/**
 * T001 — TierGate component
 *
 * Wraps any content that requires a minimum tier.
 * Shows an upgrade prompt instead of the content for users below the required tier.
 *
 * Usage:
 *   <TierGate requiredTier="plus">
 *     <AIAnalysisPanel />
 *   </TierGate>
 *
 *   <TierGate requiredTier="pro" featureName="Monte Carlo Simulation">
 *     <MonteCarloPanel />
 *   </TierGate>
 */

import { Link } from "wouter";
import { Lock, Sparkles, Zap } from "lucide-react";
import { useTier, type Tier, TIER_LABELS } from "@/hooks/use-tier";
import { Button } from "@/components/ui/button";

interface TierGateProps {
  requiredTier: Tier;
  featureName?: string;
  description?: string;
  children: React.ReactNode;
  /** If true, renders a compact inline lock badge instead of a full overlay */
  inline?: boolean;
}

const TIER_ICONS: Record<Tier, React.ReactNode> = {
  free: <Lock size={20} />,
  plus: <Sparkles size={20} />,
  pro: <Zap size={20} />,
};

const TIER_ACCENT: Record<Tier, string> = {
  free: "bg-muted border-border",
  plus: "bg-indigo-500/5 border-indigo-500/20",
  pro: "bg-orange-500/5 border-orange-500/20",
};

const TIER_ICON_BG: Record<Tier, string> = {
  free: "bg-muted text-muted-foreground",
  plus: "bg-indigo-500/10 text-indigo-500",
  pro: "bg-orange-500/10 text-orange-500",
};

const TIER_BUTTON: Record<Tier, string> = {
  free: "",
  plus: "bg-indigo-500 hover:bg-indigo-600 text-white",
  pro: "bg-orange-500 hover:bg-orange-600 text-white",
};

export function TierGate({
  requiredTier,
  featureName,
  description,
  children,
  inline = false,
}: TierGateProps) {
  const { tier, isPlusOrHigher, isProOrHigher, isLoading } = useTier();

  if (isLoading) {
    return (
      <div className="h-32 rounded-2xl bg-muted/40 animate-pulse" />
    );
  }

  const hasAccess =
    requiredTier === "plus" ? isPlusOrHigher :
    requiredTier === "pro"  ? isProOrHigher  :
    true;

  if (hasAccess) return <>{children}</>;

  const tierLabel = TIER_LABELS[requiredTier];
  const name = featureName ?? `${tierLabel} feature`;
  const desc = description ?? `This feature is available on the ${tierLabel} plan and above.`;

  if (inline) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-2 py-1 rounded-full border border-border bg-muted text-muted-foreground">
        <Lock size={11} />
        {tierLabel}
      </span>
    );
  }

  return (
    <div className={`rounded-2xl border p-8 text-center ${TIER_ACCENT[requiredTier]}`}>
      <div className={`w-12 h-12 rounded-xl flex items-center justify-center mx-auto mb-4 ${TIER_ICON_BG[requiredTier]}`}>
        {TIER_ICONS[requiredTier]}
      </div>
      <h3 className="font-display font-bold text-lg text-foreground mb-2">{name}</h3>
      <p className="text-muted-foreground text-sm max-w-sm mx-auto mb-6">{desc}</p>
      <div className="flex flex-col sm:flex-row gap-3 justify-center">
        <Link href="/pricing">
          <Button className={`rounded-full px-6 ${TIER_BUTTON[requiredTier]}`}>
            Upgrade to {tierLabel}
          </Button>
        </Link>
        <Link href="/pricing">
          <Button variant="ghost" className="rounded-full px-6 text-muted-foreground text-sm">
            Compare plans
          </Button>
        </Link>
      </div>
      {tier === "free" && requiredTier === "plus" && (
        <p className="text-xs text-muted-foreground mt-4">
          Plus starts at $9/mo · Pro at $19/mo
        </p>
      )}
    </div>
  );
}

/**
 * TierBadge — shows the user's current tier in the UI.
 * Used in the sidebar, profile page, etc.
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
