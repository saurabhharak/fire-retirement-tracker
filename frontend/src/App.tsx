import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "./lib/queryClient";
import { AuthProvider, useAuth } from "./contexts/AuthContext";
import { isPrimaryUser } from "./lib/constants";
import { AppLayout } from "./layouts/AppLayout";
import Login from "./pages/Login";

// Lazy load pages for bundle optimization
import { lazy, Suspense, useEffect } from "react";
import { fetchAndSeedDashboard } from "./hooks/useDashboard";
const Dashboard = lazy(() => import("./pages/Dashboard"));
const IncomeExpenses = lazy(() => import("./pages/IncomeExpenses"));
const FireSettings = lazy(() => import("./pages/FireSettings"));
const FundAllocation = lazy(() => import("./pages/FundAllocation"));
const GrowthProjection = lazy(() => import("./pages/GrowthProjection"));
const RetirementAnalysis = lazy(() => import("./pages/RetirementAnalysis"));
const MFPortfolio = lazy(() => import("./pages/MFPortfolio"));
const SipTracker = lazy(() => import("./pages/SipTracker"));
const PreciousMetals = lazy(() => import("./pages/PreciousMetals"));
const SettingsPrivacy = lazy(() => import("./pages/SettingsPrivacy"));
const Projects = lazy(() => import("./pages/Projects"));
const MoneyLedger = lazy(() => import("./pages/MoneyLedger"));
const Parlour = lazy(() => import("./pages/Parlour"));

export function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, user } = useAuth();
  const location = useLocation();
  const primary = isPrimaryUser(user?.email);

  useEffect(() => {
    if (isAuthenticated && primary && location.pathname === "/") {
      void import("./pages/Dashboard");
      void queryClient.prefetchQuery({
        queryKey: ["dashboard"],
        queryFn: () => fetchAndSeedDashboard(queryClient),
      });
    }
  }, [isAuthenticated, primary, location.pathname]);

  if (!isAuthenticated) return <Navigate to="/login" replace />;
  // Parlour team members only ever get the Parlour page
  if (!primary && location.pathname !== "/parlour") {
    return <Navigate to="/parlour" replace />;
  }
  return <AppLayout>{children}</AppLayout>;
}

function LoginRoute() {
  const { isAuthenticated } = useAuth();
  if (isAuthenticated) return <Navigate to="/" replace />;
  return <Login />;
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
        <Suspense
          fallback={
            <div className="min-h-screen bg-[#0D1B2A] flex items-center justify-center text-[#E8ECF1]">
              Loading...
            </div>
          }
        >
          <Routes>
            <Route
              path="/login"
              element={<LoginRoute />}
            />
            <Route
              path="/"
              element={
                <ProtectedRoute>
                  <Dashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/income-expenses"
              element={
                <ProtectedRoute>
                  <IncomeExpenses />
                </ProtectedRoute>
              }
            />
            <Route
              path="/fire-settings"
              element={
                <ProtectedRoute>
                  <FireSettings />
                </ProtectedRoute>
              }
            />
            <Route
              path="/fund-allocation"
              element={
                <ProtectedRoute>
                  <FundAllocation />
                </ProtectedRoute>
              }
            />
            <Route
              path="/growth-projection"
              element={
                <ProtectedRoute>
                  <GrowthProjection />
                </ProtectedRoute>
              }
            />
            <Route
              path="/retirement-analysis"
              element={
                <ProtectedRoute>
                  <RetirementAnalysis />
                </ProtectedRoute>
              }
            />
            <Route
              path="/mf-portfolio"
              element={
                <ProtectedRoute>
                  <MFPortfolio />
                </ProtectedRoute>
              }
            />
            <Route
              path="/sip-tracker"
              element={
                <ProtectedRoute>
                  <SipTracker />
                </ProtectedRoute>
              }
            />
            <Route
              path="/precious-metals"
              element={
                <ProtectedRoute>
                  <PreciousMetals />
                </ProtectedRoute>
              }
            />
            <Route
              path="/settings-privacy"
              element={
                <ProtectedRoute>
                  <SettingsPrivacy />
                </ProtectedRoute>
              }
            />
            <Route
              path="/projects"
              element={
                <ProtectedRoute>
                  <Projects />
                </ProtectedRoute>
              }
            />
            <Route
              path="/money-ledger"
              element={
                <ProtectedRoute>
                  <MoneyLedger />
                </ProtectedRoute>
              }
            />
            <Route
              path="/parlour"
              element={
                <ProtectedRoute>
                  <Parlour />
                </ProtectedRoute>
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;
