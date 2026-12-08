import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api, buildUrl, type AssetInput, type DebtInput } from "@shared/routes";

async function patchJson<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(path, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    let message = text;
    try { message = JSON.parse(text).message ?? text; } catch {}
    throw new Error(message || `HTTP error! status: ${res.status}`);
  }
  return res.json();
}

export function useUpdateAsset() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...data }: { id: number } & Partial<AssetInput>) =>
      patchJson(buildUrl(api.assets.delete.path, { id }), data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.assets.list.path] });
      queryClient.invalidateQueries({ queryKey: ["/api/insights/recommendations"] });
    },
  });
}

export function useUpdateDebt() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...data }: { id: number } & Partial<DebtInput>) =>
      patchJson(buildUrl(api.debts.delete.path, { id }), data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.debts.list.path] });
      queryClient.invalidateQueries({ queryKey: ["/api/insights/recommendations"] });
    },
  });
}
