import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "../lib/api";
import { snapshotAndSet, rollbackSnapshot } from "../lib/optimistic";

export type PaymentMethod = "upi" | "credit_card" | "cash";

export type ExpenseCategory = "housing" | "food" | "transport" | "utilities" | "entertainment" | "health" | "education" | "insurance" | "subscriptions" | "other";

export interface FixedExpense {
  id?: string;
  name: string;
  amount: number;
  frequency: "monthly" | "quarterly" | "yearly" | "one-time";
  is_active?: boolean;
  owner?: "you" | "wife" | "household";
  payment_method?: PaymentMethod;
  category?: ExpenseCategory;
  expense_month?: number;
  expense_year?: number;
  created_at?: string;
}

export interface FixedExpenseUpdate {
  name?: string;
  amount?: number;
  frequency?: "monthly" | "quarterly" | "yearly" | "one-time";
  is_active?: boolean;
  owner?: "you" | "wife" | "household";
  payment_method?: PaymentMethod;
  category?: ExpenseCategory;
  expense_month?: number;
  expense_year?: number;
}

function invalidateExpenseRelated(queryClient: ReturnType<typeof useQueryClient>) {
  queryClient.invalidateQueries({ queryKey: ["expenses"] });
  queryClient.invalidateQueries({ queryKey: ["projections"] });
  queryClient.invalidateQueries({ queryKey: ["dashboard"] });
}

export function useExpenses(filters: { active?: boolean } = {}) {
  const queryClient = useQueryClient();
  const active = filters.active ?? true;

  const queryKey = ["expenses", { active }];

  const query = useQuery({
    queryKey,
    queryFn: () =>
      api
        .get<{ data: FixedExpense[] }>(`/api/expenses?active=${active}`)
        .then((r) => r.data),
  });

  const save = useMutation({
    mutationFn: (data: Omit<FixedExpense, "id" | "is_active" | "created_at">) =>
      api.post("/api/expenses", data),
    onSuccess: () => invalidateExpenseRelated(queryClient),
  });

  const update = useMutation({
    mutationFn: ({ id, data }: { id: string; data: FixedExpenseUpdate }) =>
      api.patch(`/api/expenses/${id}`, data),
    onMutate: ({ id, data }) =>
      snapshotAndSet<FixedExpense[]>(queryClient, queryKey, (prev) =>
        prev.map((e) => (e.id === id ? { ...e, ...data } : e))
      ),
    onError: (_err, _vars, ctx) => rollbackSnapshot(queryClient, queryKey, ctx),
    onSettled: () => invalidateExpenseRelated(queryClient),
  });

  const deactivate = useMutation({
    mutationFn: (id: string) => api.delete(`/api/expenses/${id}`),
    onMutate: (id) =>
      snapshotAndSet<FixedExpense[]>(queryClient, queryKey, (prev) =>
        prev.filter((e) => e.id !== id)
      ),
    onError: (_err, _vars, ctx) => rollbackSnapshot(queryClient, queryKey, ctx),
    onSettled: () => invalidateExpenseRelated(queryClient),
  });

  return {
    entries: query.data || [],
    isLoading: query.isLoading,
    save: save.mutateAsync,
    update: update.mutateAsync,
    deactivate: deactivate.mutateAsync,
  };
}
