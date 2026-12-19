import { describe, it, expect, vi, beforeEach } from "vitest";
import { render } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { ProtectedRoute } from "../App";
import { queryClient } from "../lib/queryClient";

const mockAuthState = vi.hoisted(() => ({
  isAuthenticated: true,
  user: { email: "saurabhharak@gmail.com" },
}));

vi.mock("../contexts/AuthContext", () => ({
  AuthProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  useAuth: () => mockAuthState,
}));

vi.mock("../layouts/AppLayout", () => ({
  AppLayout: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

vi.mock("../hooks/useDashboard", () => ({
  fetchAndSeedDashboard: vi.fn().mockResolvedValue({}),
}));

vi.mock("../lib/constants", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../lib/constants")>();
  return {
    ...actual,
    isPrimaryUser: (email?: string | null) => email === "primary@example.com",
  };
});

describe("ProtectedRoute prefetch (PERF-11)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("prefetches dashboard on / for primary user", () => {
    mockAuthState.isAuthenticated = true;
    mockAuthState.user = { email: "primary@example.com" };
    const spy = vi.spyOn(queryClient, "prefetchQuery").mockResolvedValue();

    render(
      <MemoryRouter initialEntries={["/"]}>
        <ProtectedRoute>
          <div>Dash</div>
        </ProtectedRoute>
      </MemoryRouter>
    );

    expect(spy).toHaveBeenCalledWith(
      expect.objectContaining({ queryKey: ["dashboard"] })
    );
  });

  it("does not prefetch dashboard for parlour-only user", () => {
    mockAuthState.isAuthenticated = true;
    mockAuthState.user = { email: "staff@parlour.com" };
    const spy = vi.spyOn(queryClient, "prefetchQuery").mockResolvedValue();

    render(
      <MemoryRouter initialEntries={["/parlour"]}>
        <ProtectedRoute>
          <div>Parlour</div>
        </ProtectedRoute>
      </MemoryRouter>
    );

    expect(spy).not.toHaveBeenCalled();
  });
});
