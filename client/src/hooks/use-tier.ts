/**
 * T001 — Frontend tier hook
 *
 * Provides the current user's tier and feature flags.
 * Mirrors server/tiers.ts on the client side.
 */

import { useQuery } from "@tanstack/react-query";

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

interface TierData {
  tier: Tier;
  features: TierFeatures;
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
  const { data, isLoading } = useQuery<TierData>({
    queryKey: ["/api/user/tier"],
    queryFn: fetchTierData,
    staleTime: 5 * 60 * 1000, // 5 min — tier doesn't change often
    retry: false,
  });

  const tier = data?.tier ?? "free";
  const features = data?.features;

  return {
    tier,
    features,
    isLoading,
    isFree: tier === "free",
    isPlus: tier === "plus",
    isPro: tier === "pro",
    isPlusOrHigher: tierAtLeast(tier, "plus"),
    isProOrHigher: tierAtLeast(tier, "pro"),
    tierLabel: TIER_LABELS[tier],
    tierColor: TIER_COLORS[tier],
  };
}
