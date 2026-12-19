import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { useExpenses } from "../useExpenses";
import { api } from "../../lib/api";

vi.mock("../../lib/api", () => ({
  api: {
    get: vi.fn().mockResolvedValue({ data: [] }),
    post: vi.fn().mockResolvedValue({ data: {} }),
    patch: vi.fn().mockResolvedValue({ data: {} }),
    delete: vi.fn().mockResolvedValue({}),
  },
}));

describe("useExpenses (CORR-01)", () => {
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

  it("invalidates both expenses and projections on save, update, and deactivate", async () => {
    const spy = vi.spyOn(queryClient, "invalidateQueries");
    const { result } = renderHook(() => useExpenses(), { wrapper });

    await act(async () => {
      await result.current.save({ name: "Rent", amount: 10000, frequency: "monthly" });
    });
    expect(spy).toHaveBeenCalledWith({ queryKey: ["expenses"] });
    expect(spy).toHaveBeenCalledWith({ queryKey: ["projections"] });

    spy.mockClear();
    await act(async () => {
      await result.current.update({ id: "e1", data: { amount: 12000 } });
    });
    expect(spy).toHaveBeenCalledWith({ queryKey: ["expenses"] });
    expect(spy).toHaveBeenCalledWith({ queryKey: ["projections"] });

    spy.mockClear();
    await act(async () => {
      await result.current.deactivate("e1");
    });
    expect(spy).toHaveBeenCalledWith({ queryKey: ["expenses"] });
    expect(spy).toHaveBeenCalledWith({ queryKey: ["projections"] });
    expect(api.delete).toHaveBeenCalledWith("/api/expenses/e1");
  });
});
