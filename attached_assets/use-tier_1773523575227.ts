/**
 * T001 / T010 — Frontend tier hook (updated with trial support)
 */

import { useQuery, useQueryClient } from "@tanstack/react-query";

export type Tier = "free" | "plus" | "pro";

export interface TierFeatures {
  maxPortfolios: number;
  maxHoldingsPerPortfolio: number;
  aiPortfolioAnalysis: boolean;
  advancedPlanning: boolean;
  whatIfScenarios: boolean;
  monteCarlo: boolean;
  withdrawalPlanner: boolean;
  spousalCoordination: boolean;
  aiChat: boolean;
  pdfExport: boolean;
}

interface TrialInfo {
  active: boolean;
  tier?: Tier;
  endsAt?: string;
  daysLeft?: number;
}

interface TierData {
  tier: Tier;
  baseTier: Tier;
  features: TierFeatures;
  trial: TrialInfo;
  trialUsed: boolean;
}

const TIER_RANK: Record<Tier, number> = { free: 0, plus: 1, pro: 2 };

export function tierAtLeast(userTier: Tier | undefined, required: Tier): boolean {
  return (TIER_RANK[userTier ?? "free"] ?? 0) >= TIER_RANK[required];
}

export const TIER_LABELS: Record<Tier, string> = {
  free: "Free",
  plus: "Plus",
  pro: "Pro",
};

export const TIER_COLORS: Record<Tier, string> = {
  free: "text-muted-foreground",
  plus: "text-indigo-500",
  pro: "text-orange-500",
};

async function fetchTierData(): Promise<TierData> {
  const res = await fetch("/api/user/tier", { credentials: "include" });
  if (!res.ok) throw new Error("Failed to fetch tier");
  return res.json();
}

export function useTier() {
  const queryClient = useQueryClient();
  const { data, isLoading } = useQuery<TierData>({
    queryKey: ["/api/user/tier"],
    queryFn: fetchTierData,
    staleTime: 60 * 1000, // 1 min — trial countdown needs reasonable freshness
    retry: false,
  });

  const tier       = data?.tier ?? "free";
  const baseTier   = data?.baseTier ?? "free";
  const features   = data?.features;
  const trial      = data?.trial ?? { active: false };
  const trialUsed  = data?.trialUsed ?? false;

  const startTrial = async (trialTier: "plus" | "pro") => {
    const res = await fetch("/api/trial/start", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ tier: trialTier }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ message: "Failed to start trial" }));
      throw new Error(err.message);
    }
    await queryClient.invalidateQueries({ queryKey: ["/api/user/tier"] });
    return res.json();
  };

  return {
    tier,
    baseTier,
    features,
    isLoading,
    isFree: tier === "free",
    isPlus: tier === "plus",
    isPro: tier === "pro",
    isPlusOrHigher: tierAtLeast(tier, "plus"),
    isProOrHigher: tierAtLeast(tier, "pro"),
    tierLabel: TIER_LABELS[tier],
    tierColor: TIER_COLORS[tier],
    // Trial
    trial,
    trialUsed,
    isOnTrial: trial.active,
    trialDaysLeft: trial.daysLeft ?? null,
    trialTier: trial.tier ?? null,
    startTrial,
  };
}
