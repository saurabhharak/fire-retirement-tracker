import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { useDashboard } from "../useDashboard";

const mockPayload = vi.hoisted(() => ({
  fire_inputs: { current_age: 34, retirement_age: 45 },
  growth: [{ year: 0, portfolio: 100 }],
  retirement: { target_corpus: 500 },
  income_latest: [{ month: 1, year: 2026, your_income: 100, wife_income: 50 }],
  expenses: [{ id: "e1", name: "Rent", amount: 100, frequency: "monthly" }],
  metals_summary: { total_invested: 10, current_value: 12 },
  sip_total: 200,
  ledger_contacts: [],
  ledger_summary: { total_gave: 0, total_received: 0, net_balance: 0, people_count: 0 },
  kite_status: { connected: false, is_expired: false },
  sip_log: [],
}));

vi.mock("../../lib/api", () => ({
  api: {
    get: vi.fn().mockResolvedValue({ data: mockPayload }),
  },
}));

describe("useDashboard (PERF-08)", () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
  });

  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );

  it("fetches /api/dashboard and seeds individual query caches", async () => {
    const spy = vi.spyOn(queryClient, "setQueryData");
    const { result } = renderHook(() => useDashboard(), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(spy).toHaveBeenCalledWith(["fire-inputs"], mockPayload.fire_inputs);
    expect(spy).toHaveBeenCalledWith(["projections", "growth", {}], mockPayload.growth);
    expect(spy).toHaveBeenCalledWith(["projections", "retirement"], mockPayload.retirement);
    expect(spy).toHaveBeenCalledWith(["income", 1], mockPayload.income_latest);
    expect(spy).toHaveBeenCalledWith(["expenses", { active: true }], mockPayload.expenses);
    expect(spy).toHaveBeenCalledWith(["metals-summary", undefined], mockPayload.metals_summary);
    expect(spy).toHaveBeenCalledWith(["sip-log", "total-invested"], mockPayload.sip_total);
    expect(spy).toHaveBeenCalledWith(["ledger-contacts"], mockPayload.ledger_contacts);
    expect(spy).toHaveBeenCalledWith(["ledger-summary"], mockPayload.ledger_summary);
    expect(spy).toHaveBeenCalledWith(["kite-status"], mockPayload.kite_status);
    expect(spy).toHaveBeenCalledWith(["sip-log", 6], mockPayload.sip_log);
  });
});
