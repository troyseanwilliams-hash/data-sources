/**
 * TrialBanner — shown on Dashboard when user has an active or just-expired trial.
 *
 * Active:  "X days left on your Plus/Pro trial · Upgrade to keep access"
 * Expired: "Your trial ended · Upgrade to restore access"
 */

import { Link } from "wouter";
import { Sparkles, Zap, Clock, ArrowRight, X } from "lucide-react";
import { useTier } from "@/hooks/use-tier";
import { useState } from "react";

export function TrialBanner() {
  const { trial, trialUsed, baseTier, isOnTrial, trialDaysLeft, trialTier } = useTier();
  const [dismissed, setDismissed] = useState(false);

  if (dismissed) return null;

  // Show expired banner: trial was used, base tier is still free, trial is not active
  const trialJustExpired = trialUsed && baseTier === "free" && !isOnTrial;

  if (!isOnTrial && !trialJustExpired) return null;

  const isPro = trialTier === "pro" || trial.tier === "pro";
  const tierName = isPro ? "Pro" : "Plus";
  const daysLeft = trialDaysLeft ?? 0;

  // Style based on urgency
  const urgent = daysLeft <= 2;
  const bgClass = trialJustExpired
    ? "bg-red-500/5 border-red-500/20"
    : urgent
    ? "bg-amber-500/5 border-amber-500/20"
    : isPro
    ? "bg-orange-500/5 border-orange-500/20"
    : "bg-primary/5 border-primary/20";

  const textClass = trialJustExpired
    ? "text-red-600 dark:text-red-400"
    : urgent
    ? "text-amber-600 dark:text-amber-400"
    : isPro
    ? "text-orange-600 dark:text-orange-400"
    : "text-indigo-600 dark:text-indigo-400";

  const btnClass = trialJustExpired
    ? "bg-red-500 hover:bg-red-600 text-white"
    : isPro
    ? "bg-gradient-to-r from-primary to-orange-500 hover:opacity-90 text-white"
    : "bg-primary hover:bg-primary/90 text-white";

  const Icon = isPro ? Zap : Sparkles;

  return (
    <div className={`flex items-center justify-between gap-4 px-5 py-3 rounded-2xl border ${bgClass} mb-4`}>
      <div className="flex items-center gap-3 min-w-0">
        <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
          trialJustExpired ? "bg-red-500/10" : "bg-primary/10"
        }`}>
          <Icon size={14} className={textClass} />
        </div>
        <div className="min-w-0">
          {trialJustExpired ? (
            <p className="text-sm font-semibold text-foreground">
              Your <span className={textClass}>{tierName} trial</span> has ended — upgrade to restore access
            </p>
          ) : daysLeft === 0 ? (
            <p className="text-sm font-semibold text-foreground">
              Your <span className={textClass}>{tierName} trial</span> ends <span className="font-bold">today</span>
            </p>
          ) : (
            <p className="text-sm font-semibold text-foreground">
              <span className={`font-bold ${textClass}`}>{daysLeft} day{daysLeft !== 1 ? "s" : ""}</span> left on your{" "}
              <span className={textClass}>{tierName} trial</span>
              {urgent && " — don't lose access!"}
            </p>
          )}
          {!trialJustExpired && (
            <p className="text-xs text-muted-foreground truncate">
              {trial.endsAt
                ? `Trial ends ${new Date(trial.endsAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}`
                : "Upgrade anytime to keep your features"}
            </p>
          )}
        </div>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <Link href="/pricing">
          <button className={`flex items-center gap-1.5 px-4 py-1.5 rounded-xl text-xs font-bold transition-all hover:-translate-y-0.5 ${btnClass}`}>
            Upgrade <ArrowRight size={12} />
          </button>
        </Link>
        {!trialJustExpired && !urgent && (
          <button
            onClick={() => setDismissed(true)}
            className="p-1 text-muted-foreground hover:text-foreground transition-colors rounded-lg hover:bg-muted"
            aria-label="Dismiss"
          >
            <X size={14} />
          </button>
        )}
      </div>
    </div>
  );
}
