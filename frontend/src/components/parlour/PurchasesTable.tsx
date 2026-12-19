import { useMemo, useState } from "react";
import { Check, ChevronLeft, ChevronRight, Pencil, Trash2, X } from "lucide-react";
import { formatRupees } from "../../lib/formatIndian";
import type { AmulDailyPurchase } from "../../hooks/useAmulPurchases";

const editInputClass =
  "w-full sm:w-28 bg-[#0D1B2A] border border-[#1A3A5C]/50 rounded-lg px-2.5 py-2 min-h-[44px] sm:min-h-[36px] text-base sm:text-sm text-[#E8ECF1]";

interface PurchasesTableProps {
  purchases: AmulDailyPurchase[];
  onRemove: (id: string) => Promise<unknown>;
  onUpdate?: (id: string, data: Partial<AmulDailyPurchase>) => Promise<unknown>;
}

function monthLabel(ym: string): string {
  const [y, m] = ym.split("-").map(Number);
  return new Date(y, m - 1, 1).toLocaleString("en-IN", {
    month: "long",
    year: "numeric",
  });
}

export function PurchasesTable({ purchases, onRemove, onUpdate }: PurchasesTableProps) {
  const months = useMemo(
    () =>
      Array.from(new Set(purchases.map((p) => p.purchase_date.slice(0, 7))))
        .sort()
        .reverse(),
    [purchases]
  );
  const [selectedMonth, setSelectedMonth] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [editAmount, setEditAmount] = useState("");
  const [editNote, setEditNote] = useState("");

  if (purchases.length === 0) return null;

  // Snap to the most recent month with data unless the user picked one explicitly
  const activeMonth =
    selectedMonth && months.includes(selectedMonth) ? selectedMonth : months[0];
  const monthIdx = months.indexOf(activeMonth);
  const monthRows = purchases.filter((p) => p.purchase_date.startsWith(activeMonth));
  const monthTotal = monthRows.reduce((sum, p) => sum + p.amount, 0);
  const since = purchases.reduce(
    (min, p) => (p.purchase_date < min ? p.purchase_date : min),
    purchases[0].purchase_date
  );

  const startEdit = (p: AmulDailyPurchase) => {
    setConfirmDeleteId(null);
    setEditingId(p.id);
    setEditAmount(String(p.amount));
    setEditNote(p.note ?? "");
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditAmount("");
    setEditNote("");
  };

  const saveEdit = async (p: AmulDailyPurchase) => {
    if (!onUpdate) return cancelEdit();
    const amount = parseFloat(editAmount);
    if (isNaN(amount) || amount < 0) return;
    await onUpdate(p.id, { amount, note: editNote.trim() || null });
    cancelEdit();
  };

  const handleConfirmDelete = async (id: string) => {
    setConfirmDeleteId(null);
    await onRemove(id);
  };

  const onEditKeyDown = (e: React.KeyboardEvent, p: AmulDailyPurchase) => {
    if (e.key === "Enter") saveEdit(p);
    if (e.key === "Escape") cancelEdit();
  };

  return (
    <div className="bg-[#132E3D] rounded-xl p-4 border border-[#1A3A5C]/30 mb-6">
      <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
        <div>
          <h3 className="font-semibold text-[#E8ECF1]">Daily Purchases</h3>
          <p className="text-xs text-[#E8ECF1]/50">
            Tracking since {since} ({purchases.length} days recorded) — ₹0 days need
            manual entry
          </p>
        </div>
        <div className="flex items-center gap-2 text-sm text-[#E8ECF1]">
          <button
            type="button"
            onClick={() =>
              setSelectedMonth(months[Math.min(monthIdx + 1, months.length - 1)])
            }
            disabled={monthIdx >= months.length - 1}
            aria-label="Previous month"
            className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] md:min-h-[34px] md:min-w-[34px] bg-[#0D1B2A] border border-[#1A3A5C]/50 rounded-lg disabled:opacity-40 hover:border-[#D4A843]/50 transition-colors"
          >
            <ChevronLeft size={16} />
          </button>
          <span className="min-w-[8.5rem] text-center font-medium">
            {monthLabel(activeMonth)}
          </span>
          <button
            type="button"
            onClick={() => setSelectedMonth(months[Math.max(monthIdx - 1, 0)])}
            disabled={monthIdx <= 0}
            aria-label="Next month"
            className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] md:min-h-[34px] md:min-w-[34px] bg-[#0D1B2A] border border-[#1A3A5C]/50 rounded-lg disabled:opacity-40 hover:border-[#D4A843]/50 transition-colors"
          >
            <ChevronRight size={16} />
          </button>
        </div>
      </div>

      {/* Mobile summary strip */}
      <div className="md:hidden flex items-center justify-between bg-[#0D1B2A]/70 rounded-lg px-3 py-2.5 mb-3 border border-[#1A3A5C]/30">
        <span className="text-xs text-[#E8ECF1]/60">Total — {monthLabel(activeMonth)}</span>
        <span className="text-base font-semibold text-[#D4A843]">{formatRupees(monthTotal)}</span>
      </div>

      {/* Mobile card list */}
      <div className="md:hidden space-y-2.5">
        {monthRows.map((p) => (
          <div
            key={p.id}
            className="bg-[#0D1B2A]/60 rounded-lg p-3 border border-[#1A3A5C]/30"
          >
            {editingId === p.id ? (
              <div className="space-y-2.5">
                <p className="text-sm font-medium text-[#E8ECF1]">{p.purchase_date}</p>
                <div>
                  <label className="block text-[11px] text-[#E8ECF1]/60 mb-1">Amount (₹)</label>
                  <input
                    type="number"
                    inputMode="decimal"
                    min="0"
                    value={editAmount}
                    onChange={(e) => setEditAmount(e.target.value)}
                    onKeyDown={(e) => onEditKeyDown(e, p)}
                    className={editInputClass}
                    aria-label="Purchase amount"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#E8ECF1]/60 mb-1">Note</label>
                  <input
                    type="text"
                    value={editNote}
                    onChange={(e) => setEditNote(e.target.value)}
                    onKeyDown={(e) => onEditKeyDown(e, p)}
                    className={editInputClass}
                    aria-label="Purchase note"
                  />
                </div>
                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => saveEdit(p)}
                    className="flex-1 inline-flex items-center justify-center gap-1 min-h-[44px] bg-[#00895E] text-white rounded-lg text-sm font-medium"
                    aria-label="Save edit"
                  >
                    <Check size={16} />
                    Save
                  </button>
                  <button
                    type="button"
                    onClick={cancelEdit}
                    className="flex-1 inline-flex items-center justify-center gap-1 min-h-[44px] bg-[#132E3D] border border-[#1A3A5C]/50 text-[#E8ECF1]/80 rounded-lg text-sm"
                    aria-label="Cancel edit"
                  >
                    <X size={16} />
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[#E8ECF1]">{p.purchase_date}</p>
                  <p className="text-xs text-[#E8ECF1]/60 truncate">{p.note || "—"}</p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="text-base font-semibold text-[#D4A843] mr-1">
                    {formatRupees(p.amount)}
                  </span>
                  {confirmDeleteId === p.id ? (
                    <>
                      <button
                        type="button"
                        onClick={() => handleConfirmDelete(p.id)}
                        className="min-h-[44px] px-3 rounded-lg bg-[#E5A100] text-[#0D1B2A] text-xs font-semibold"
                      >
                        Delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="min-h-[44px] px-2.5 rounded-lg bg-[#132E3D] text-[#E8ECF1]/70 text-xs"
                      >
                        Cancel
                      </button>
                    </>
                  ) : (
                    <>
                      {onUpdate && (
                        <button
                          type="button"
                          onClick={() => startEdit(p)}
                          className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded-lg text-[#D4A843]/80 hover:text-[#D4A843] hover:bg-[#132E3D] transition-colors"
                          aria-label={`Edit purchase for ${p.purchase_date}`}
                        >
                          <Pencil size={16} />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(p.id)}
                        className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded-lg text-[#E5A100]/80 hover:text-[#E5A100] hover:bg-[#132E3D] transition-colors"
                        aria-label={`Delete purchase for ${p.purchase_date}`}
                      >
                        <Trash2 size={16} />
                      </button>
                    </>
                  )}
                </div>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Desktop table */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-sm text-[#E8ECF1]">
          <thead>
            <tr className="text-left text-[#E8ECF1]/50 border-b border-[#1A3A5C]/30">
              <th className="py-2 pr-3 font-medium">Date</th>
              <th className="py-2 pr-3 font-medium">Amount (₹)</th>
              <th className="py-2 pr-3 font-medium">Note</th>
              <th className="py-2" />
            </tr>
          </thead>
          <tbody>
            {monthRows.map((p) => (
              <tr key={p.id} className="border-b border-[#1A3A5C]/20">
                <td className="py-2 pr-3">{p.purchase_date}</td>
                {editingId === p.id ? (
                  <>
                    <td className="py-2 pr-3">
                      <input
                        type="number"
                        inputMode="decimal"
                        min="0"
                        value={editAmount}
                        onChange={(e) => setEditAmount(e.target.value)}
                        onKeyDown={(e) => onEditKeyDown(e, p)}
                        className={editInputClass}
                        aria-label="Purchase amount"
                      />
                    </td>
                    <td className="py-2 pr-3">
                      <input
                        type="text"
                        value={editNote}
                        onChange={(e) => setEditNote(e.target.value)}
                        onKeyDown={(e) => onEditKeyDown(e, p)}
                        className={editInputClass}
                        aria-label="Purchase note"
                      />
                    </td>
                    <td className="py-2">
                      <div className="flex justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => saveEdit(p)}
                          className="p-2 rounded text-[#00895E] hover:bg-[#0D1B2A] transition-colors"
                          aria-label="Save edit"
                        >
                          <Check size={16} />
                        </button>
                        <button
                          type="button"
                          onClick={cancelEdit}
                          className="p-2 rounded text-[#E5A100]/70 hover:text-[#E5A100] hover:bg-[#0D1B2A] transition-colors"
                          aria-label="Cancel edit"
                        >
                          <X size={16} />
                        </button>
                      </div>
                    </td>
                  </>
                ) : (
                  <>
                    <td className="py-2 pr-3 font-semibold text-[#D4A843]">
                      {formatRupees(p.amount)}
                    </td>
                    <td className="py-2 pr-3 text-[#E8ECF1]/70">{p.note || "—"}</td>
                    <td className="py-2 text-right">
                      <div className="flex justify-end items-center gap-1">
                        {confirmDeleteId === p.id ? (
                          <>
                            <button
                              type="button"
                              onClick={() => handleConfirmDelete(p.id)}
                              className="px-2.5 py-1 rounded bg-[#E5A100] text-[#0D1B2A] text-xs font-semibold"
                            >
                              Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2 py-1 rounded text-xs text-[#E8ECF1]/60 hover:text-[#E8ECF1]"
                            >
                              Cancel
                            </button>
                          </>
                        ) : (
                          <>
                            {onUpdate && (
                              <button
                                type="button"
                                onClick={() => startEdit(p)}
                                className="p-2 rounded text-[#D4A843]/70 hover:text-[#D4A843] hover:bg-[#0D1B2A] transition-colors"
                                aria-label={`Edit purchase for ${p.purchase_date}`}
                              >
                                <Pencil size={16} />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(p.id)}
                              className="p-2 rounded text-[#E5A100]/70 hover:text-[#E5A100] hover:bg-[#0D1B2A] transition-colors"
                              aria-label={`Delete purchase for ${p.purchase_date}`}
                            >
                              <Trash2 size={16} />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </>
                )}
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td className="py-2 pr-3 font-semibold">
                Total — {monthLabel(activeMonth)}
              </td>
              <td className="py-2 pr-3 font-semibold text-[#D4A843]">
                {formatRupees(monthTotal)}
              </td>
              <td colSpan={2} />
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}
