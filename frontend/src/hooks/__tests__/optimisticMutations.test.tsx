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
    patch: vi.fn(),
    delete: vi.fn(),
  },
}));

describe("Optimistic updates and rollback (PERF-18)", () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    queryClient.setQueryData(["expenses", { active: true }], [
      { id: "e1", name: "Rent", amount: 10000, frequency: "monthly" },
    ]);
  });

  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );

  it("rolls back optimistic delete when API returns 500", async () => {
    vi.mocked(api.get).mockResolvedValue({
      data: [{ id: "e1", name: "Rent", amount: 10000, frequency: "monthly" }],
    });
    vi.mocked(api.delete).mockRejectedValueOnce(new Error("500 Internal Server Error"));
    const setSpy = vi.spyOn(queryClient, "setQueryData");
    const { result } = renderHook(() => useExpenses(), { wrapper });

    expect(result.current.entries).toHaveLength(1);

    await act(async () => {
      await expect(result.current.deactivate("e1")).rejects.toThrow("500");
    });

    // First setQueryData removes e1; rollback restores [{ id: "e1", ... }]
    expect(setSpy).toHaveBeenCalledWith(["expenses", { active: true }], []);
    expect(setSpy).toHaveBeenCalledWith(
      ["expenses", { active: true }],
      [expect.objectContaining({ id: "e1" })]
    );
    const cached = queryClient.getQueryData<Array<{ id: string }>>(["expenses", { active: true }]);
    expect(cached).toHaveLength(1);
    expect(cached?.[0].id).toBe("e1");
  });

  it("patches list immediately on update before API resolves", async () => {
    let resolvePatch!: (v: unknown) => void;
    vi.mocked(api.patch).mockImplementationOnce(
      () => new Promise((res) => { resolvePatch = res; })
    );
    const { result } = renderHook(() => useExpenses(), { wrapper });

    let promise!: Promise<unknown>;
    await act(async () => {
      promise = result.current.update({ id: "e1", data: { amount: 15000 } });
    });

    const during = queryClient.getQueryData<Array<{ amount: number }>>(["expenses", { active: true }]);
    expect(during?.[0].amount).toBe(15000);

    await act(async () => {
      resolvePatch({ data: {} });
      await promise;
    });
  });
});
