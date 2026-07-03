import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api, buildUrl, type WatchlistItemInput, type SignalSettingsInput } from "@shared/routes";

async function fetchApi<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(path, { ...options, credentials: "include" });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(text || `HTTP error! status: ${res.status}`);
  }
  if (res.status === 204) return null as T;
  return res.json();
}

// --- Watchlist ---
export function useWatchlist() {
  return useQuery({
    queryKey: [api.watchlist.list.path],
    queryFn: () => fetchApi<any[]>(api.watchlist.list.path),
  });
}

export function useAddWatchlistItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: WatchlistItemInput) =>
      fetchApi(api.watchlist.create.path, {
        method: api.watchlist.create.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.watchlist.list.path] });
      queryClient.invalidateQueries({ queryKey: [api.signals.recommendations.path] });
    },
  });
}

export function useUpdateWatchlistItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...data }: { id: number; symbol?: string; targetBuyPrice?: string; targetSellPrice?: string; notes?: string; active?: boolean }) =>
      fetchApi(buildUrl(api.watchlist.update.path, { id }), {
        method: api.watchlist.update.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.watchlist.list.path] });
      queryClient.invalidateQueries({ queryKey: [api.signals.recommendations.path] });
    },
  });
}

export function useDeleteWatchlistItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) =>
      fetchApi(buildUrl(api.watchlist.delete.path, { id }), {
        method: api.watchlist.delete.method,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.watchlist.list.path] });
      queryClient.invalidateQueries({ queryKey: [api.signals.recommendations.path] });
    },
  });
}

// --- Signal settings ---
export function useSignalSettings() {
  return useQuery({
    queryKey: [api.signals.settings.path],
    queryFn: () => fetchApi<any>(api.signals.settings.path),
  });
}

export function useUpdateSignalSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: SignalSettingsInput) =>
      fetchApi(api.signals.updateSettings.path, {
        method: api.signals.updateSettings.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.signals.settings.path] });
      queryClient.invalidateQueries({ queryKey: [api.signals.recommendations.path] });
      queryClient.invalidateQueries({ queryKey: [api.signals.holdingSignals.path] });
    },
  });
}

// --- Recommendations & holding signals ---
export function useSignalRecommendations() {
  return useQuery({
    queryKey: [api.signals.recommendations.path],
    queryFn: () => fetchApi<any>(api.signals.recommendations.path),
    refetchInterval: 5 * 60 * 1000, // 5 min — live-ish without hammering the price APIs
  });
}

export function useHoldingSignals() {
  return useQuery({
    queryKey: [api.signals.holdingSignals.path],
    queryFn: () => fetchApi<any>(api.signals.holdingSignals.path),
    refetchInterval: 5 * 60 * 1000,
  });
}

// --- Notification center ---
export function useSignalAlerts() {
  return useQuery({
    queryKey: [api.signals.alerts.path],
    queryFn: () => fetchApi<any[]>(api.signals.alerts.path),
    refetchInterval: 60 * 1000, // 1 min — this drives the notification bell badge
  });
}

export function useMarkAlertRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) =>
      fetchApi(buildUrl(api.signals.markAlertRead.path, { id }), {
        method: api.signals.markAlertRead.method,
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [api.signals.alerts.path] }),
  });
}

export function useMarkAllAlertsRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () =>
      fetchApi(api.signals.markAllAlertsRead.path, {
        method: api.signals.markAllAlertsRead.method,
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [api.signals.alerts.path] }),
  });
}

// --- Portfolio available cash ---
export function useUpdatePortfolioCash() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, availableCash }: { id: number; availableCash: string }) =>
      fetchApi(buildUrl(api.portfolios.updateCash.path, { id }), {
        method: api.portfolios.updateCash.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ availableCash }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.portfolios.list.path] });
      queryClient.invalidateQueries({ queryKey: [api.signals.recommendations.path] });
    },
  });
}

// --- Portfolio signal-monitoring assignment ---
export function useUpdatePortfolioMonitoring() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, monitorSignals }: { id: number; monitorSignals: boolean }) =>
      fetchApi(buildUrl(api.portfolios.updateMonitoring.path, { id }), {
        method: api.portfolios.updateMonitoring.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ monitorSignals }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.portfolios.list.path] });
      queryClient.invalidateQueries({ queryKey: [api.signals.recommendations.path] });
      queryClient.invalidateQueries({ queryKey: [api.signals.holdingSignals.path] });
    },
  });
}
