import { useMemo, useState } from "react";
import { Check, ChevronLeft, ChevronRight, Pencil, Trash2, X } from "lucide-react";
import { formatRupees } from "../../lib/formatIndian";
import { dailyTotal } from "../../lib/parlourCalculations";
import type { AmulDailySale } from "../../hooks/useAmulSales";

const editInputClass =
  "w-full sm:w-24 bg-[#0D1B2A] border border-[#1A3A5C]/50 rounded-lg px-2.5 py-2 min-h-[44px] sm:min-h-[36px] text-base sm:text-sm text-[#E8ECF1]";

interface SalesTableProps {
  sales: AmulDailySale[];
  onRemove: (id: string) => Promise<unknown>;
  onUpdate?: (id: string, data: Partial<AmulDailySale>) => Promise<unknown>;
}

function monthLabel(ym: string): string {
  const [y, m] = ym.split("-").map(Number);
  return new Date(y, m - 1, 1).toLocaleString("en-IN", {
    month: "long",
    year: "numeric",
  });
}

export function SalesTable({ sales, onRemove, onUpdate }: SalesTableProps) {
  const months = useMemo(
    () =>
      Array.from(new Set(sales.map((s) => s.sale_date.slice(0, 7)))).sort().reverse(),
    [sales]
  );
  const [selectedMonth, setSelectedMonth] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [editCash, setEditCash] = useState("");
  const [editOnline, setEditOnline] = useState("");
  const [editSender, setEditSender] = useState("");

  if (sales.length === 0) return null;

  // Snap to the most recent month with data unless the user picked one explicitly
  const activeMonth =
    selectedMonth && months.includes(selectedMonth) ? selectedMonth : months[0];
  const monthIdx = months.indexOf(activeMonth);
  const monthRows = sales.filter((s) => s.sale_date.startsWith(activeMonth));
  const monthTotal = monthRows.reduce((sum, s) => sum + dailyTotal(s), 0);
  const since = sales.reduce(
    (min, s) => (s.sale_date < min ? s.sale_date : min),
    sales[0].sale_date
  );

  const startEdit = (s: AmulDailySale) => {
    setConfirmDeleteId(null);
    setEditingId(s.id);
    setEditCash(String(s.cash_amount));
    setEditOnline(String(s.online_amount));
    setEditSender(s.sender_name ?? "");
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditCash("");
    setEditOnline("");
    setEditSender("");
  };

  const saveEdit = async (s: AmulDailySale) => {
    if (!onUpdate) return cancelEdit();
    const cash = parseFloat(editCash);
    const online = parseFloat(editOnline);
    if (isNaN(cash) || isNaN(online) || cash < 0 || online < 0) return;
    if (cash + online <= 0) return;
    await onUpdate(s.id, {
      cash_amount: cash,
      online_amount: online,
      sender_name: editSender.trim() || null,
    });
    cancelEdit();
  };

  const handleConfirmDelete = async (id: string) => {
    setConfirmDeleteId(null);
    await onRemove(id);
  };

  const onEditKeyDown = (e: React.KeyboardEvent, s: AmulDailySale) => {
    if (e.key === "Enter") saveEdit(s);
    if (e.key === "Escape") cancelEdit();
  };

  const liveEditTotal = (parseFloat(editCash) || 0) + (parseFloat(editOnline) || 0);

  return (
    <div className="bg-[#132E3D] rounded-xl p-4 border border-[#1A3A5C]/30">
      <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
        <div>
          <h3 className="font-semibold text-[#E8ECF1]">Daily Sales</h3>
          <p className="text-xs text-[#E8ECF1]/50">
            Tracking since {since} ({sales.length} days recorded)
          </p>
        </div>
        <div className="flex items-center gap-2 text-sm text-[#E8ECF1]">
          <button
            type="button"
            onClick={() => setSelectedMonth(months[Math.min(monthIdx + 1, months.length - 1)])}
            disabled={monthIdx >= months.length - 1}
            aria-label="Previous month"
            className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] md:min-h-[34px] md:min-w-[34px] bg-[#0D1B2A] border border-[#1A3A5C]/50 rounded-lg disabled:opacity-40 hover:border-[#D4A843]/50 transition-colors"
          >
            <ChevronLeft size={16} />
          </button>
          <span className="min-w-[8.5rem] text-center font-medium">{monthLabel(activeMonth)}</span>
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
        <span className="text-base font-semibold text-[#00895E]">{formatRupees(monthTotal)}</span>
      </div>

      {/* Mobile card list */}
      <div className="md:hidden space-y-2.5">
        {monthRows.map((s) => (
          <div
            key={s.id}
            className="bg-[#0D1B2A]/60 rounded-lg p-3 border border-[#1A3A5C]/30"
          >
            {editingId === s.id ? (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-[#E8ECF1]">{s.sale_date}</span>
                  <span className="text-sm font-semibold text-[#00895E]">
                    {formatRupees(liveEditTotal)}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] text-[#E8ECF1]/60 mb-1">Cash (₹)</label>
                    <input
                      type="number"
                      inputMode="decimal"
                      min="0"
                      value={editCash}
                      onChange={(e) => setEditCash(e.target.value)}
                      onKeyDown={(e) => onEditKeyDown(e, s)}
                      className={editInputClass}
                      aria-label="Cash amount"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#E8ECF1]/60 mb-1">Online (₹)</label>
                    <input
                      type="number"
                      inputMode="decimal"
                      min="0"
                      value={editOnline}
                      onChange={(e) => setEditOnline(e.target.value)}
                      onKeyDown={(e) => onEditKeyDown(e, s)}
                      className={editInputClass}
                      aria-label="Online amount"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] text-[#E8ECF1]/60 mb-1">Sender</label>
                  <input
                    type="text"
                    value={editSender}
                    onChange={(e) => setEditSender(e.target.value)}
                    onKeyDown={(e) => onEditKeyDown(e, s)}
                    className={editInputClass}
                    aria-label="Sender name"
                  />
                </div>
                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => saveEdit(s)}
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
              <>
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-medium text-[#E8ECF1]">{s.sale_date}</p>
                    {s.sender_name && (
                      <p className="text-xs text-[#E8ECF1]/50">{s.sender_name}</p>
                    )}
                  </div>
                  <p className="text-base font-semibold text-[#00895E]">
                    {formatRupees(dailyTotal(s))}
                  </p>
                </div>
                <div className="flex items-center justify-between gap-2 mt-2 pt-2 border-t border-[#1A3A5C]/20">
                  <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-[#E8ECF1]/75">
                    <span>Cash: {formatRupees(s.cash_amount)}</span>
                    <span>Online: {formatRupees(s.online_amount)}</span>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {confirmDeleteId === s.id ? (
                      <>
                        <button
                          type="button"
                          onClick={() => handleConfirmDelete(s.id)}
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
                            onClick={() => startEdit(s)}
                            className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded-lg text-[#D4A843]/80 hover:text-[#D4A843] hover:bg-[#132E3D] transition-colors"
                            aria-label={`Edit sale for ${s.sale_date}`}
                          >
                            <Pencil size={16} />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(s.id)}
                          className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded-lg text-[#E5A100]/80 hover:text-[#E5A100] hover:bg-[#132E3D] transition-colors"
                          aria-label={`Delete sale for ${s.sale_date}`}
                        >
                          <Trash2 size={16} />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </>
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
              <th className="py-2 pr-3 font-medium">Cash (₹)</th>
              <th className="py-2 pr-3 font-medium">Online (₹)</th>
              <th className="py-2 pr-3 font-medium">Total (₹)</th>
              <th className="py-2 pr-3 font-medium">Sender</th>
              <th className="py-2" />
            </tr>
          </thead>
          <tbody>
            {monthRows.map((s) => (
              <tr key={s.id} className="border-b border-[#1A3A5C]/20">
                <td className="py-2 pr-3">{s.sale_date}</td>
                {editingId === s.id ? (
                  <>
                    <td className="py-2 pr-3">
                      <input
                        type="number"
                        inputMode="decimal"
                        min="0"
                        value={editCash}
                        onChange={(e) => setEditCash(e.target.value)}
                        onKeyDown={(e) => onEditKeyDown(e, s)}
                        className={editInputClass}
                        aria-label="Cash amount"
                      />
                    </td>
                    <td className="py-2 pr-3">
                      <input
                        type="number"
                        inputMode="decimal"
                        min="0"
                        value={editOnline}
                        onChange={(e) => setEditOnline(e.target.value)}
                        onKeyDown={(e) => onEditKeyDown(e, s)}
                        className={editInputClass}
                        aria-label="Online amount"
                      />
                    </td>
                    <td className="py-2 pr-3 text-[#00895E] font-medium">
                      {formatRupees(liveEditTotal)}
                    </td>
                    <td className="py-2 pr-3">
                      <input
                        type="text"
                        value={editSender}
                        onChange={(e) => setEditSender(e.target.value)}
                        onKeyDown={(e) => onEditKeyDown(e, s)}
                        className={editInputClass}
                        aria-label="Sender name"
                      />
                    </td>
                    <td className="py-2">
                      <div className="flex justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => saveEdit(s)}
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
                    <td className="py-2 pr-3">{formatRupees(s.cash_amount)}</td>
                    <td className="py-2 pr-3">{formatRupees(s.online_amount)}</td>
                    <td className="py-2 pr-3 font-semibold text-[#00895E]">
                      {formatRupees(dailyTotal(s))}
                    </td>
                    <td className="py-2 pr-3 text-[#E8ECF1]/70">{s.sender_name || "—"}</td>
                    <td className="py-2 text-right">
                      <div className="flex justify-end items-center gap-1">
                        {confirmDeleteId === s.id ? (
                          <>
                            <button
                              type="button"
                              onClick={() => handleConfirmDelete(s.id)}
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
                                onClick={() => startEdit(s)}
                                className="p-2 rounded text-[#D4A843]/70 hover:text-[#D4A843] hover:bg-[#0D1B2A] transition-colors"
                                aria-label={`Edit sale for ${s.sale_date}`}
                              >
                                <Pencil size={16} />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(s.id)}
                              className="p-2 rounded text-[#E5A100]/70 hover:text-[#E5A100] hover:bg-[#0D1B2A] transition-colors"
                              aria-label={`Delete sale for ${s.sale_date}`}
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
              <td className="py-2 pr-3 font-semibold" colSpan={3}>
                Total — {monthLabel(activeMonth)}
              </td>
              <td className="py-2 pr-3 font-semibold text-[#00895E]">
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
