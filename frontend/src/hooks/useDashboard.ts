import { useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { api } from "../lib/api";
import type { FireInputsData } from "./useFireInputs";
import type { GrowthRow, RetirementData } from "./useProjections";
import type { IncomeEntry } from "./useIncome";
import type { FixedExpense } from "./useExpenses";
import type { MetalsSummary } from "./useMetalsSummary";
import type { LedgerContact, LedgerSummary } from "./useLedgerContacts";
import type { KiteStatus } from "./useKitePortfolio";
import type { SipLogEntry } from "./useSipLog";

export interface DashboardPayload {
  fire_inputs: FireInputsData | null;
  growth: GrowthRow[] | null;
  retirement: RetirementData | null;
  income_latest: IncomeEntry[];
  expenses: FixedExpense[];
  metals_summary: MetalsSummary;
  sip_total: number;
  ledger_contacts: LedgerContact[];
  ledger_summary: LedgerSummary;
  kite_status: KiteStatus;
  sip_log: SipLogEntry[];
}

export async function fetchAndSeedDashboard(
  queryClient: QueryClient
): Promise<DashboardPayload> {
  const res = await api.get<{ data: DashboardPayload }>("/api/dashboard");
  const d = res.data;

  queryClient.setQueryData(["fire-inputs"], d.fire_inputs);
  if (d.growth !== null) {
    queryClient.setQueryData(["projections", "growth", {}], d.growth);
  }
  if (d.retirement !== null) {
    queryClient.setQueryData(["projections", "retirement"], d.retirement);
  }
  queryClient.setQueryData(["income", 1], d.income_latest);
  queryClient.setQueryData(["expenses", { active: true }], d.expenses);
  queryClient.setQueryData(["metals-summary", undefined], d.metals_summary);
  queryClient.setQueryData(["sip-log", "total-invested"], d.sip_total);
  queryClient.setQueryData(["ledger-contacts"], d.ledger_contacts);
  queryClient.setQueryData(["ledger-summary"], d.ledger_summary);
  queryClient.setQueryData(["kite-status"], d.kite_status);
  queryClient.setQueryData(["sip-log", 6], d.sip_log);

  return d;
}

export function useDashboard() {
  const queryClient = useQueryClient();

  return useQuery({
    queryKey: ["dashboard"],
    queryFn: () => fetchAndSeedDashboard(queryClient),
  });
}
