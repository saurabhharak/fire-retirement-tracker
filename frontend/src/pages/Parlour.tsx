import { lazy, Suspense, useEffect, useState } from "react";
import { BarChart3, IndianRupee, Receipt, ShoppingBag, Users } from "lucide-react";
import { PageHeader } from "../components/PageHeader";
import { LoadingState } from "../components/LoadingState";
import { EmptyState } from "../components/EmptyState";
import { ParlourProvider, useParlour } from "../contexts/ParlourContext";
import { ParlourSummaryCards } from "../components/parlour/ParlourSummaryCards";
import { SalesQuickAdd } from "../components/parlour/SalesQuickAdd";
import { SalesTable } from "../components/parlour/SalesTable";
import { PurchaseQuickAdd } from "../components/parlour/PurchaseQuickAdd";
import { PurchasesTable } from "../components/parlour/PurchasesTable";
import { OtherExpenses } from "../components/parlour/OtherExpenses";
import { useParlours } from "../hooks/useParlours";
import { useAmulSales } from "../hooks/useAmulSales";
import { useAmulPurchases } from "../hooks/useAmulPurchases";
import { useAmulOtherExpenses } from "../hooks/useAmulOtherExpenses";
import { useAmulAnalytics } from "../hooks/useAmulAnalytics";
import { useParlourMembers } from "../hooks/useParlourMembers";
import { useAuth } from "../contexts/AuthContext";
import { isPrimaryUser } from "../lib/constants";
import { formatPeriodValue, periodLabel } from "../lib/parlourCalculations";
import { PeriodPicker, type PeriodSelection } from "../components/parlour/PeriodPicker";
import { MembersManager } from "../components/parlour/MembersManager";

// Lazy-load Recharts bundle so initial /parlour open stays fast on mobile
const PnLCharts = lazy(() =>
  import("../components/parlour/PnLCharts").then((m) => ({ default: m.PnLCharts }))
);

type Tab = "sales" | "purchases" | "expenses" | "analytics" | "members";

const TABS: {
  value: Tab;
  label: string;
  Icon: React.ComponentType<{ size?: number; className?: string }>;
}[] = [
  { value: "sales", label: "Sales", Icon: IndianRupee },
  { value: "purchases", label: "Purchases", Icon: ShoppingBag },
  { value: "expenses", label: "Other Expenses", Icon: Receipt },
  { value: "analytics", label: "Analytics", Icon: BarChart3 },
  { value: "members", label: "Members", Icon: Users },
];

function ParlourInner() {
  const { parlours, isLoading: parloursLoading, save: saveParlour } = useParlours();
  const { user } = useAuth();
  const { selectedParlourId, setSelectedParlour } = useParlour();

  const hasSelectedParlour =
    !!selectedParlourId && parlours.some((p) => p.id === selectedParlourId);
  const activeId = hasSelectedParlour ? selectedParlourId : parlours[0]?.id || "";
  const activeParlour = parlours.find((p) => p.id === activeId);
  // The authoritative role comes from the parlours list (API membership).
  const isOwner = activeParlour?.role === "owner";
  // Only the primary account owner can create new parlours.
  const canCreateParlour = isPrimaryUser(user?.email);

  // Heal stale localStorage selections (e.g., deleted parlour or revoked membership)
  // so users never get stuck querying a 404 parlour ID.
  useEffect(() => {
    if (parloursLoading || !selectedParlourId || hasSelectedParlour) return;
    if (parlours[0]) {
      setSelectedParlour(parlours[0].id, parlours[0].role);
    } else {
      setSelectedParlour(null);
    }
  }, [parloursLoading, selectedParlourId, hasSelectedParlour, parlours, setSelectedParlour]);

  const [tab, setTab] = useState<Tab>("sales");
  const now = new Date();
  const [periodSel, setPeriodSel] = useState<PeriodSelection>({
    period: "month",
    periodValue: `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`,
  });
  const [showNewParlour, setShowNewParlour] = useState(false);
  const [newName, setNewName] = useState("");
  const [newCredits, setNewCredits] = useState("");
  const [createError, setCreateError] = useState("");

  // Only fetch data for the active tab (cuts initial load from 6 calls -> 2,
  // and avoids 403 /members requests for non-owner team members).
  const { sales, isLoading: salesLoading, save: saveSale, update: updateSale, remove: removeSale } =
    useAmulSales(activeId, tab === "sales");
  const {
    purchases,
    isLoading: purchasesLoading,
    save: savePurchase,
    update: updatePurchase,
    remove: removePurchase,
  } = useAmulPurchases(activeId, tab === "purchases");
  const {
    expenses,
    isLoading: expensesLoading,
    save: saveExpense,
    update: updateExpense,
    remove: removeExpense,
  } = useAmulOtherExpenses(activeId, tab === "expenses");
  const { data: analytics, isLoading: analyticsLoading } = useAmulAnalytics(
    activeId,
    {
      period: periodSel.period,
      periodValue: periodSel.periodValue,
      enabled: tab === "analytics",
    }
  );
  const membersHook = useParlourMembers(activeId, tab === "members" && isOwner);

  const handleCreateParlour = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!newName.trim()) return;
    setCreateError("");
    try {
      const result = (await saveParlour({
        name: newName.trim(),
        sarvam_starting_credits: newCredits ? parseFloat(newCredits) : 0,
      })) as {
        data?: { id?: string };
      };
      setNewName("");
      setNewCredits("");
      setShowNewParlour(false);
      if (result?.data?.id) {
        setSelectedParlour(result.data.id, "owner");
      }
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : "Could not create parlour");
    }
  };

  if (parloursLoading) return <LoadingState />;

  return (
    <div className="pb-[calc(4.5rem+env(safe-area-inset-bottom))] md:pb-0">
      <PageHeader
        title="Parlour"
        subtitle={`${activeParlour?.name || "Parlour"} — daily sales, purchases, and P&L`}
      />

      {/* Parlour selector + New */}
      <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-3 mb-5">
        <select
          aria-label="Select parlour"
          value={activeId}
          onChange={(e) => {
            const p = parlours.find((x) => x.id === e.target.value);
            setSelectedParlour(e.target.value, p?.role ?? "data_entry");
          }}
          className="w-full sm:w-auto bg-[#132E3D] border border-[#1A3A5C]/50 rounded-lg px-4 py-2.5 min-h-[44px] text-base sm:text-sm text-[#E8ECF1] sm:min-w-[220px]"
        >
          {parlours.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} {p.role === "owner" ? "(Owner)" : ""}
            </option>
          ))}
        </select>
        {canCreateParlour && (
          <button
            type="button"
            onClick={() => setShowNewParlour(!showNewParlour)}
            className="w-full sm:w-auto flex items-center justify-center gap-1 bg-[#00895E] hover:bg-[#00895E]/80 text-white rounded-lg px-4 py-2.5 min-h-[44px] text-sm font-medium transition-colors"
          >
            New Parlour
          </button>
        )}
      </div>

      {canCreateParlour && showNewParlour && (
        <form
          onSubmit={handleCreateParlour}
          className="bg-[#132E3D] rounded-xl p-4 border border-[#1A3A5C]/30 mb-6"
        >
          <div className="flex gap-3 items-end flex-wrap">
            <div className="flex-1 min-w-[200px]">
              <label className="block text-xs text-[#E8ECF1]/60 mb-1">Parlour Name</label>
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                maxLength={100}
                placeholder="e.g. Vrindavan Treats"
                className="w-full bg-[#0D1B2A] border border-[#1A3A5C]/50 rounded-lg px-3 py-2 min-h-[44px] text-base sm:text-sm text-[#E8ECF1]"
              />
            </div>
            <div className="w-full sm:w-44">
              <label className="block text-xs text-[#E8ECF1]/60 mb-1">
                Sarvam Starting Credits
              </label>
              <input
                type="number"
                inputMode="decimal"
                min="0"
                value={newCredits}
                onChange={(e) => setNewCredits(e.target.value)}
                placeholder="e.g. 500"
                className="w-full bg-[#0D1B2A] border border-[#1A3A5C]/50 rounded-lg px-3 py-2 min-h-[44px] text-base sm:text-sm text-[#E8ECF1]"
              />
            </div>
            <button
              type="submit"
              disabled={!newName.trim()}
              className="w-full sm:w-auto bg-[#D4A843] hover:bg-[#D4A843]/80 text-[#0D1B2A] rounded-lg px-5 py-2 min-h-[44px] text-sm font-medium disabled:opacity-50 transition-colors"
            >
              Create
            </button>
          </div>
          {createError && <p className="text-sm text-[#E5A100] mt-2">{createError}</p>}
        </form>
      )}

      {parlours.length === 0 && !showNewParlour && (
        <EmptyState
          message={
            canCreateParlour
              ? "No parlours yet — create one to start tracking the business"
              : "No parlours assigned yet — ask the owner to add you as a member"
          }
        />
      )}

      {activeId && (
        <>
          {/* Responsive Tabs: sticky bottom bar on mobile, top horizontal bar on desktop */}
          <nav
            aria-label="Parlour sections"
            className="fixed bottom-0 inset-x-0 z-30 bg-[#0c1324]/95 backdrop-blur border-t border-[#1A3A5C]/40 flex justify-around px-1 pt-1.5 pb-[calc(0.375rem+env(safe-area-inset-bottom))] md:static md:bg-transparent md:backdrop-blur-none md:border-t-0 md:border-b md:border-[#1A3A5C]/30 md:justify-start md:gap-2 md:mb-6 md:px-0 md:py-0 md:overflow-x-auto"
          >
            {TABS.map(({ value, label, Icon }) => {
              const active = tab === value;
              return (
                <button
                  key={value}
                  type="button"
                  onClick={() => setTab(value)}
                  className={`flex flex-col md:flex-row items-center justify-center gap-0.5 md:gap-2 flex-1 md:flex-none min-h-[48px] md:min-h-[44px] px-1.5 md:px-4 py-1 md:py-2 text-[11px] md:text-sm md:border-b-2 rounded-lg md:rounded-none transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? "text-[#00895E] md:border-[#00895E] bg-[#00895E]/10 md:bg-transparent font-medium"
                      : "text-[#E8ECF1]/60 md:border-transparent hover:text-[#E8ECF1]"
                  }`}
                >
                  <Icon size={18} className="md:hidden" />
                  <span className="truncate max-w-[74px] md:max-w-none">{label}</span>
                </button>
              );
            })}
          </nav>

          {tab === "sales" && (
            <>
              <SalesQuickAdd onSave={saveSale} />
              {salesLoading ? (
                <LoadingState />
              ) : sales.length === 0 ? (
                <EmptyState message="No sales yet — add today's cash & online totals from the WhatsApp group" />
              ) : (
                <SalesTable
                  sales={sales}
                  onRemove={removeSale}
                  onUpdate={(id, data) => updateSale({ id, data })}
                />
              )}
            </>
          )}

          {tab === "purchases" && (
            <>
              <PurchaseQuickAdd onSave={savePurchase} />
              {purchasesLoading ? (
                <LoadingState />
              ) : (
                <PurchasesTable
                  purchases={purchases}
                  onRemove={removePurchase}
                  onUpdate={(id, data) => updatePurchase({ id, data })}
                />
              )}
            </>
          )}

          {tab === "expenses" && (
            <>
              {expensesLoading ? (
                <LoadingState />
              ) : (
                <OtherExpenses
                  expenses={expenses}
                  onSave={saveExpense}
                  onUpdate={(id, data) => updateExpense({ id, data })}
                  onRemove={removeExpense}
                />
              )}
            </>
          )}

          {tab === "analytics" && (
            <>
              <div className="flex items-center gap-3 mb-4 flex-wrap">
                <PeriodPicker value={periodSel} onChange={setPeriodSel} />
                <span className="text-xs text-[#E8ECF1]/50">
                  {periodLabel(periodSel.period)} view —{" "}
                  {formatPeriodValue(analytics?.summary.period_key || periodSel.periodValue)}
                </span>
              </div>
              {analyticsLoading ? (
                <LoadingState />
              ) : (
                <>
                  <ParlourSummaryCards
                    summary={analytics?.summary}
                    isLoading={analyticsLoading}
                  />
                  <Suspense fallback={<LoadingState />}>
                    <PnLCharts trends={analytics?.trends} isLoading={analyticsLoading} />
                  </Suspense>
                </>
              )}
            </>
          )}

          {tab === "members" && (
            <>
              {!isOwner ? (
                <EmptyState message="Only the parlour owner can manage members" />
              ) : (
                <MembersManager
                  members={membersHook.members}
                  currentUserId={user?.id}
                  isLoading={membersHook.isLoading}
                  onAdd={membersHook.addMember}
                  onRemove={membersHook.removeMember}
                />
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}

export default function Parlour() {
  return (
    <ParlourProvider>
      <ParlourInner />
    </ParlourProvider>
  );
}
