import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "../lib/api";

export interface AmulDailySale {
  id: string;
  parlour_id: string;
  sale_date: string;
  cash_amount: number;
  online_amount: number;
  sender_name?: string | null;
  entered_by?: string;
}

export function useAmulSales(parlourId?: string, enabled = true) {
  const queryClient = useQueryClient();
  const queryKey = ["amul-sales", parlourId] as const;

  const query = useQuery({
    queryKey,
    queryFn: () =>
      api
        .get<{ data: AmulDailySale[] }>(`/api/amul/sales?parlour_id=${parlourId}`)
        .then((r) => r.data),
    enabled: !!parlourId && enabled,
  });

  const save = useMutation({
    mutationFn: (data: Omit<AmulDailySale, "id" | "parlour_id" | "entered_by">) =>
      api.post<{ data?: AmulDailySale }>(`/api/amul/sales?parlour_id=${parlourId}`, data),
    onMutate: async (newSale) => {
      await queryClient.cancelQueries({ queryKey });
      const prev = queryClient.getQueryData<AmulDailySale[]>(queryKey);
      if (prev && parlourId) {
        const optimistic: AmulDailySale = {
          id: `temp-${Date.now()}`,
          parlour_id: parlourId,
          ...newSale,
        };
        const filtered = prev.filter((s) => s.sale_date !== newSale.sale_date);
        const next = [optimistic, ...filtered].sort((a, b) =>
          b.sale_date.localeCompare(a.sale_date)
        );
        queryClient.setQueryData<AmulDailySale[]>(queryKey, next);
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
    mutationFn: ({ id, data }: { id: string; data: Partial<AmulDailySale> }) =>
      api.patch(`/api/amul/sales/${id}?parlour_id=${parlourId}`, data),
    onMutate: async ({ id, data }) => {
      await queryClient.cancelQueries({ queryKey });
      const prev = queryClient.getQueryData<AmulDailySale[]>(queryKey);
      if (prev) {
        queryClient.setQueryData<AmulDailySale[]>(
          queryKey,
          prev.map((s) => (s.id === id ? { ...s, ...data } : s))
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
      api.delete(`/api/amul/sales/${id}?parlour_id=${parlourId}`),
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey });
      const prev = queryClient.getQueryData<AmulDailySale[]>(queryKey);
      if (prev) {
        queryClient.setQueryData<AmulDailySale[]>(
          queryKey,
          prev.filter((s) => s.id !== id)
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
    sales: query.data || [],
    isLoading: query.isLoading,
    save: save.mutateAsync,
    update: update.mutateAsync,
    remove: remove.mutateAsync,
  };
}
