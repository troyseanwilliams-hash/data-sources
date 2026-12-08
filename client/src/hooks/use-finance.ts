import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api, buildUrl, type AssetInput, type AssetUpdateInput, type DebtInput, type DebtUpdateInput, type SubscriptionInput, type IntakeInput, type PortfolioInput, type HoldingInput } from "@shared/routes";

// --- API Helpers ---
async function fetchApi<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(path, { ...options, credentials: "include" });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(text || `HTTP error! status: ${res.status}`);
  }
  if (res.status === 204) return null as T;
  return res.json();
}

// --- Intake ---
export function useIntake() {
  return useQuery({
    queryKey: [api.intake.get.path],
    queryFn: () => fetchApi<any>(api.intake.get.path),
    retry: false,
  });
}

export function useSubmitIntake() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: IntakeInput) =>
      fetchApi(api.intake.submit.path, {
        method: api.intake.submit.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.intake.get.path] });
      // Invalidate recommendations when profile changes
      queryClient.invalidateQueries({ queryKey: ["/api/insights/recommendations"] });
    },
  });
}

// --- Assets ---
export function useAssets() {
  return useQuery({
    queryKey: [api.assets.list.path],
    queryFn: () => fetchApi<any[]>(api.assets.list.path),
  });
}

export function useCreateAsset() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: AssetInput) =>
      fetchApi(api.assets.create.path, {
        method: api.assets.create.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.assets.list.path] });
      queryClient.invalidateQueries({ queryKey: ["/api/insights/recommendations"] });
    },
  });
}

export function useUpdateAsset() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...data }: AssetUpdateInput & { id: number }) =>
      fetchApi(buildUrl(api.assets.update.path, { id }), {
        method: api.assets.update.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.assets.list.path] });
      queryClient.invalidateQueries({ queryKey: ["/api/insights/recommendations"] });
    },
  });
}

export function useDeleteAsset() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) =>
      fetchApi(buildUrl(api.assets.delete.path, { id }), {
        method: api.assets.delete.method,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.assets.list.path] });
      queryClient.invalidateQueries({ queryKey: ["/api/insights/recommendations"] });
    },
  });
}

// --- Debts ---
export function useDebts() {
  return useQuery({
    queryKey: [api.debts.list.path],
    queryFn: () => fetchApi<any[]>(api.debts.list.path),
  });
}

export function useCreateDebt() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: DebtInput) =>
      fetchApi(api.debts.create.path, {
        method: api.debts.create.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.debts.list.path] });
      queryClient.invalidateQueries({ queryKey: ["/api/insights/recommendations"] });
    },
  });
}

export function useUpdateDebt() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...data }: DebtUpdateInput & { id: number }) =>
      fetchApi(buildUrl(api.debts.update.path, { id }), {
        method: api.debts.update.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.debts.list.path] });
      queryClient.invalidateQueries({ queryKey: ["/api/insights/recommendations"] });
    },
  });
}

export function useDeleteDebt() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) =>
      fetchApi(buildUrl(api.debts.delete.path, { id }), {
        method: api.debts.delete.method,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.debts.list.path] });
      queryClient.invalidateQueries({ queryKey: ["/api/insights/recommendations"] });
    },
  });
}

// --- Subscriptions ---
export function useSubscriptions() {
  return useQuery({
    queryKey: [api.subscriptions.list.path],
    queryFn: () => fetchApi<any[]>(api.subscriptions.list.path),
  });
}

export function useCreateSubscription() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: SubscriptionInput) =>
      fetchApi(api.subscriptions.create.path, {
        method: api.subscriptions.create.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.subscriptions.list.path] });
    },
  });
}

export function useDeleteSubscription() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) =>
      fetchApi(buildUrl(api.subscriptions.delete.path, { id }), {
        method: api.subscriptions.delete.method,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.subscriptions.list.path] });
    },
  });
}

// --- Insights (AI Narrative Report) ---
export function useGenerateInsights() {
  return useMutation({
    mutationFn: () =>
      fetchApi<{ insights: string }>(api.insights.generate.path, {
        method: api.insights.generate.method,
      }),
  });
}

// --- Structured Recommendations (new engine) ---
export interface StructuredRecommendation {
  id: string;
  priority: "critical" | "high" | "medium" | "low";
  category: string;
  title: string;
  subtitle: string;
  impact: string;
  body: string;
  numbers: Array<{ label: string; value: string; highlight?: boolean }>;
  action: string;
}

export function useRecommendations() {
  return useQuery({
    queryKey: ["/api/insights/recommendations"],
    queryFn: () =>
      fetchApi<{ recommendations: StructuredRecommendation[]; generatedAt: string }>(
        "/api/insights/recommendations"
      ),
    staleTime: 5 * 60 * 1000, // 5 minutes — recs recalculate from latest data
    retry: false,
  });
}

// --- Portfolios ---
export function usePortfolios() {
  return useQuery({
    queryKey: [api.portfolios.list.path],
    queryFn: () => fetchApi<any[]>(api.portfolios.list.path),
  });
}

export function useCreatePortfolio() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: PortfolioInput) =>
      fetchApi(api.portfolios.create.path, {
        method: api.portfolios.create.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.portfolios.list.path] });
      queryClient.invalidateQueries({ queryKey: ["/api/insights/recommendations"] });
    },
  });
}

export function useUpdatePortfolio() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...data }: { id: number; name?: string; includeInNetWorth?: boolean; taxType?: string }) =>
      fetchApi(buildUrl(api.portfolios.update.path, { id }), {
        method: api.portfolios.update.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.portfolios.list.path] });
      queryClient.invalidateQueries({ queryKey: ["/api/portfolios/all-holdings"] });
      queryClient.invalidateQueries({ queryKey: ["/api/insights/recommendations"] });
    },
  });
}

export function useDeletePortfolio() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) =>
      fetchApi(buildUrl(api.portfolios.delete.path, { id }), {
        method: api.portfolios.delete.method,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.portfolios.list.path] });
      queryClient.invalidateQueries({ queryKey: [api.portfolios.holdings.path] });
      queryClient.invalidateQueries({ queryKey: ["/api/portfolios/all-holdings"] });
      queryClient.invalidateQueries({ queryKey: ["/api/portfolios/asset-allocation"] });
      queryClient.invalidateQueries({ queryKey: ["/api/insights/recommendations"] });
    },
  });
}

export function useHoldings(portfolioId: number | null) {
  return useQuery({
    queryKey: [api.portfolios.holdings.path, portfolioId],
    queryFn: () => fetchApi<any[]>(buildUrl(api.portfolios.holdings.path, { id: portfolioId! })),
    enabled: !!portfolioId,
  });
}

export function useAddHolding() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ portfolioId, ...data }: HoldingInput & { portfolioId: number }) =>
      fetchApi(buildUrl(api.portfolios.addHolding.path, { id: portfolioId }), {
        method: api.portfolios.addHolding.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.portfolios.holdings.path] });
      queryClient.invalidateQueries({ queryKey: ["/api/portfolios/all-holdings"] });
      queryClient.invalidateQueries({ queryKey: ["/api/portfolios/asset-allocation"] });
      queryClient.invalidateQueries({ queryKey: ["/api/insights/recommendations"] });
    },
  });
}

export function useUpdateHolding() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...data }: { id: number; shares?: string; costBasis?: string; symbol?: string }) =>
      fetchApi(buildUrl(api.holdings.update.path, { id }), {
        method: api.holdings.update.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.portfolios.holdings.path] });
      queryClient.invalidateQueries({ queryKey: ["/api/portfolios/all-holdings"] });
      queryClient.invalidateQueries({ queryKey: ["/api/portfolios/asset-allocation"] });
      queryClient.invalidateQueries({ queryKey: ["/api/portfolios/ticker-quotes"] });
    },
  });
}

export function useDeleteHolding() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) =>
      fetchApi(buildUrl(api.holdings.delete.path, { id }), {
        method: api.holdings.delete.method,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.portfolios.holdings.path] });
      queryClient.invalidateQueries({ queryKey: ["/api/portfolios/all-holdings"] });
      queryClient.invalidateQueries({ queryKey: ["/api/portfolios/asset-allocation"] });
      queryClient.invalidateQueries({ queryKey: ["/api/insights/recommendations"] });
    },
  });
}

export function useRefreshPrices() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () =>
      fetchApi<{ updated: number }>(api.portfolios.refreshPrices.path, {
        method: api.portfolios.refreshPrices.method,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.portfolios.holdings.path] });
      queryClient.invalidateQueries({ queryKey: ["/api/portfolios/all-holdings"] });
      queryClient.invalidateQueries({ queryKey: ["/api/portfolios/asset-allocation"] });
    },
  });
}
