const ROUTE_LOADERS: Record<string, () => Promise<unknown>> = {
  "/": () => import("../pages/Dashboard"),
  "/income-expenses": () => import("../pages/IncomeExpenses"),
  "/fire-settings": () => import("../pages/FireSettings"),
  "/fund-allocation": () => import("../pages/FundAllocation"),
  "/growth-projection": () => import("../pages/GrowthProjection"),
  "/retirement-analysis": () => import("../pages/RetirementAnalysis"),
  "/mf-portfolio": () => import("../pages/MFPortfolio"),
  "/sip-tracker": () => import("../pages/SipTracker"),
  "/precious-metals": () => import("../pages/PreciousMetals"),
  "/settings-privacy": () => import("../pages/SettingsPrivacy"),
  "/projects": () => import("../pages/Projects"),
  "/money-ledger": () => import("../pages/MoneyLedger"),
  "/parlour": () => import("../pages/Parlour"),
};

const prefetched = new Set<string>();

export function prefetchRoute(path: string): void {
  if (prefetched.has(path)) return;
  const loader = ROUTE_LOADERS[path];
  if (!loader) return;
  prefetched.add(path);
  void loader().catch(() => {
    prefetched.delete(path);
  });
}

export function prefetchTopRoutesIdle(): void {
  const run = () => {
    prefetchRoute("/");
    prefetchRoute("/income-expenses");
    prefetchRoute("/precious-metals");
  };
  if (typeof window !== "undefined" && "requestIdleCallback" in window) {
    window.requestIdleCallback(run, { timeout: 3000 });
  } else {
    setTimeout(run, 1000);
  }
}
