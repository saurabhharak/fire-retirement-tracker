import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "../lib/api";

export interface AmulOtherExpense {
  id: string;
  parlour_id: string;
  expense_date: string;
  category: string;
  description: string;
  amount: number;
}

export const EXPENSE_CATEGORIES = [
  "rent",
  "electricity",
  "wages",
  "transport",
  "packing",
  "maintenance",
  "internet",
  "misc",
] as const;

export function useAmulOtherExpenses(parlourId?: string, enabled = true) {
  const queryClient = useQueryClient();
  const queryKey = ["amul-expenses", parlourId] as const;

  const query = useQuery({
    queryKey,
    queryFn: () =>
      api
        .get<{ data: AmulOtherExpense[] }>(`/api/amul/expenses?parlour_id=${parlourId}`)
        .then((r) => r.data),
    enabled: !!parlourId && enabled,
  });

  const save = useMutation({
    mutationFn: (data: Omit<AmulOtherExpense, "id" | "parlour_id">) =>
      api.post(`/api/amul/expenses?parlour_id=${parlourId}`, data),
    onMutate: async (newExpense) => {
      await queryClient.cancelQueries({ queryKey });
      const prev = queryClient.getQueryData<AmulOtherExpense[]>(queryKey);
      if (prev && parlourId) {
        const optimistic: AmulOtherExpense = {
          id: `temp-${Date.now()}`,
          parlour_id: parlourId,
          ...newExpense,
        };
        const next = [optimistic, ...prev].sort((a, b) =>
          b.expense_date.localeCompare(a.expense_date)
        );
        queryClient.setQueryData<AmulOtherExpense[]>(queryKey, next);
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
    mutationFn: ({ id, data }: { id: string; data: Partial<AmulOtherExpense> }) =>
      api.patch(`/api/amul/expenses/${id}?parlour_id=${parlourId}`, data),
    onMutate: async ({ id, data }) => {
      await queryClient.cancelQueries({ queryKey });
      const prev = queryClient.getQueryData<AmulOtherExpense[]>(queryKey);
      if (prev) {
        queryClient.setQueryData<AmulOtherExpense[]>(
          queryKey,
          prev.map((e) => (e.id === id ? { ...e, ...data } : e))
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
      api.delete(`/api/amul/expenses/${id}?parlour_id=${parlourId}`),
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey });
      const prev = queryClient.getQueryData<AmulOtherExpense[]>(queryKey);
      if (prev) {
        queryClient.setQueryData<AmulOtherExpense[]>(
          queryKey,
          prev.filter((e) => e.id !== id)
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
    expenses: query.data || [],
    isLoading: query.isLoading,
    save: save.mutateAsync,
    update: update.mutateAsync,
    remove: remove.mutateAsync,
  };
}
