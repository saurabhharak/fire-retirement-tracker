import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "../lib/api";

export interface AmulDailyPurchase {
  id: string;
  parlour_id: string;
  purchase_date: string;
  amount: number;
  note?: string | null;
  entered_by?: string;
}

export function useAmulPurchases(parlourId?: string, enabled = true) {
  const queryClient = useQueryClient();
  const queryKey = ["amul-purchases", parlourId] as const;

  const query = useQuery({
    queryKey,
    queryFn: () =>
      api
        .get<{ data: AmulDailyPurchase[] }>(
          `/api/amul/purchases?parlour_id=${parlourId}`
        )
        .then((r) => r.data),
    enabled: !!parlourId && enabled,
  });

  const save = useMutation({
    mutationFn: (
      data: Omit<AmulDailyPurchase, "id" | "parlour_id" | "entered_by">
    ) => api.post(`/api/amul/purchases?parlour_id=${parlourId}`, data),
    onMutate: async (newPurchase) => {
      await queryClient.cancelQueries({ queryKey });
      const prev = queryClient.getQueryData<AmulDailyPurchase[]>(queryKey);
      if (prev && parlourId) {
        const optimistic: AmulDailyPurchase = {
          id: `temp-${Date.now()}`,
          parlour_id: parlourId,
          ...newPurchase,
        };
        const filtered = prev.filter((p) => p.purchase_date !== newPurchase.purchase_date);
        const next = [optimistic, ...filtered].sort((a, b) =>
          b.purchase_date.localeCompare(a.purchase_date)
        );
        queryClient.setQueryData<AmulDailyPurchase[]>(queryKey, next);
      }
      return { prev };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) queryClient.setQueryData(queryKey, ctx.prev);
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey });
      queryClient.invalidateQueries({ queryKey: ["amul-analytics"] });
    },
  });

  const update = useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<AmulDailyPurchase> }) =>
      api.patch(`/api/amul/purchases/${id}?parlour_id=${parlourId}`, data),
    onMutate: async ({ id, data }) => {
      await queryClient.cancelQueries({ queryKey });
      const prev = queryClient.getQueryData<AmulDailyPurchase[]>(queryKey);
      if (prev) {
        queryClient.setQueryData<AmulDailyPurchase[]>(
          queryKey,
          prev.map((p) => (p.id === id ? { ...p, ...data } : p))
        );
      }
      return { prev };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) queryClient.setQueryData(queryKey, ctx.prev);
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey });
      queryClient.invalidateQueries({ queryKey: ["amul-analytics"] });
    },
  });

  const remove = useMutation({
    mutationFn: (id: string) =>
      api.delete(`/api/amul/purchases/${id}?parlour_id=${parlourId}`),
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey });
      const prev = queryClient.getQueryData<AmulDailyPurchase[]>(queryKey);
      if (prev) {
        queryClient.setQueryData<AmulDailyPurchase[]>(
          queryKey,
          prev.filter((p) => p.id !== id)
        );
      }
      return { prev };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) queryClient.setQueryData(queryKey, ctx.prev);
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey });
      queryClient.invalidateQueries({ queryKey: ["amul-analytics"] });
    },
  });

  return {
    purchases: query.data || [],
    isLoading: query.isLoading,
    save: save.mutateAsync,
    update: update.mutateAsync,
    remove: remove.mutateAsync,
  };
}
