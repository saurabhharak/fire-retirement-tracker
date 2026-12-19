import { useMemo, useState } from "react";
import { Check, ChevronLeft, ChevronRight, Pencil, Plus, Trash2, X } from "lucide-react";
import { formatRupees } from "../../lib/formatIndian";
import { todayLocalISO } from "../../lib/parlourCalculations";
import type { AmulOtherExpense } from "../../hooks/useAmulOtherExpenses";

interface OtherExpensesProps {
  expenses: AmulOtherExpense[];
  onSave: (data: {
    expense_date: string;
    category: string;
    description: string;
    amount: number;
  }) => Promise<unknown>;
  onUpdate?: (id: string, data: Partial<AmulOtherExpense>) => Promise<unknown>;
  onRemove: (id: string) => Promise<unknown>;
}

const CATEGORIES = [
  "rent",
  "electricity",
  "wages",
  "transport",
  "packing",
  "maintenance",
  "internet",
  "misc",
];

const fieldClass =
  "w-full bg-[#0D1B2A] border border-[#1A3A5C]/50 rounded-lg px-3 py-2 min-h-[44px] text-base sm:text-sm text-[#E8ECF1]";

const editInputClass =
  "w-full sm:w-28 bg-[#0D1B2A] border border-[#1A3A5C]/50 rounded-lg px-2.5 py-2 min-h-[44px] sm:min-h-[36px] text-base sm:text-sm text-[#E8ECF1]";

function monthLabel(ym: string): string {
  const [y, m] = ym.split("-").map(Number);
  return new Date(y, m - 1, 1).toLocaleString("en-IN", {
    month: "long",
    year: "numeric",
  });
}

export function OtherExpenses({ expenses, onSave, onUpdate, onRemove }: OtherExpensesProps) {
  const [expenseDate, setExpenseDate] = useState(() => todayLocalISO());
  const [category, setCategory] = useState("rent");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [selectedMonth, setSelectedMonth] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [editCategory, setEditCategory] = useState("rent");
  const [editDescription, setEditDescription] = useState("");
  const [editAmount, setEditAmount] = useState("");

  const months = useMemo(
    () =>
      Array.from(new Set(expenses.map((e) => e.expense_date.slice(0, 7))))
        .sort()
        .reverse(),
    [expenses]
  );

  const activeMonth =
    months.length > 0
      ? selectedMonth && months.includes(selectedMonth)
        ? selectedMonth
        : months[0]
      : null;
  const monthIdx = activeMonth ? months.indexOf(activeMonth) : -1;
  const monthRows = activeMonth
    ? expenses.filter((e) => e.expense_date.startsWith(activeMonth))
    : expenses;
  const monthTotal = monthRows.reduce((s, e) => s + e.amount, 0);

  const handleSubmit = async (ev?: React.FormEvent) => {
    ev?.preventDefault();
    const amt = parseFloat(amount);
    if (!amt || amt <= 0) {
      setError("Enter a valid amount");
      return;
    }
    if (!expenseDate) {
      setError("Select a date");
      return;
    }
    setError("");
    setSaving(true);
    try {
      await onSave({
        expense_date: expenseDate,
        category,
        description: description.trim(),
        amount: amt,
      });
      setDescription("");
      setAmount("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the expense");
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (e: AmulOtherExpense) => {
    setConfirmDeleteId(null);
    setEditingId(e.id);
    setEditCategory(e.category);
    setEditDescription(e.description ?? "");
    setEditAmount(String(e.amount));
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditDescription("");
    setEditAmount("");
  };

  const saveEdit = async (e: AmulOtherExpense) => {
    if (!onUpdate) return cancelEdit();
    const amt = parseFloat(editAmount);
    if (!amt || amt <= 0) return;
    await onUpdate(e.id, {
      category: editCategory,
      description: editDescription.trim(),
      amount: amt,
    });
    cancelEdit();
  };

  const handleConfirmDelete = async (id: string) => {
    setConfirmDeleteId(null);
    await onRemove(id);
  };

  return (
    <div className="mb-6">
      {/* Quick add */}
      <form
        onSubmit={handleSubmit}
        className="bg-[#132E3D] rounded-xl p-4 border border-[#1A3A5C]/30 mb-4"
      >
        <h3 className="text-sm font-semibold text-[#E8ECF1] mb-3">
          Add Other Expense (rent, electricity, wages...)
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 items-end">
          <div className="col-span-2 sm:col-span-1">
            <label className="block text-xs text-[#E8ECF1]/60 mb-1">Date</label>
            <input
              type="date"
              value={expenseDate}
              onChange={(e) => setExpenseDate(e.target.value)}
              className={fieldClass}
            />
          </div>
          <div>
            <label className="block text-xs text-[#E8ECF1]/60 mb-1">Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className={fieldClass}
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c.charAt(0).toUpperCase() + c.slice(1)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs text-[#E8ECF1]/60 mb-1">Amount (₹)</label>
            <input
              type="number"
              inputMode="decimal"
              min="1"
              step="any"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0"
              className={fieldClass}
            />
          </div>
          <div className="col-span-2 sm:col-span-1">
            <label className="block text-xs text-[#E8ECF1]/60 mb-1">Note (optional)</label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={200}
              placeholder="e.g. July rent"
              className={fieldClass}
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="col-span-2 sm:col-span-1 flex items-center justify-center gap-1 bg-[#00895E] hover:bg-[#00895E]/80 text-white rounded-lg px-4 py-2 min-h-[44px] text-sm font-medium disabled:opacity-50 transition-colors"
          >
            <Plus size={16} />
            {saving ? "Saving..." : "Add"}
          </button>
        </div>
        {error && <p className="text-sm text-[#E5A100] mt-2">{error}</p>}
      </form>

      {/* List / Table */}
      {expenses.length > 0 && activeMonth && (
        <div className="bg-[#132E3D] rounded-xl p-4 border border-[#1A3A5C]/30">
          <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
            <div>
              <h3 className="font-semibold text-[#E8ECF1]">Other Expenses</h3>
              <p className="text-xs text-[#E8ECF1]/50">
                {expenses.length} total entries recorded
              </p>
            </div>
            {months.length > 1 && (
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
            )}
          </div>

          {/* Mobile summary strip */}
          <div className="md:hidden flex items-center justify-between bg-[#0D1B2A]/70 rounded-lg px-3 py-2.5 mb-3 border border-[#1A3A5C]/30">
            <span className="text-xs text-[#E8ECF1]/60">
              Total — {monthLabel(activeMonth)}
            </span>
            <span className="text-base font-semibold text-[#E5A100]">
              {formatRupees(monthTotal)}
            </span>
          </div>

          {/* Mobile cards */}
          <div className="md:hidden space-y-2.5">
            {monthRows.map((e) => (
              <div
                key={e.id}
                className="bg-[#0D1B2A]/60 rounded-lg p-3 border border-[#1A3A5C]/30"
              >
                {editingId === e.id ? (
                  <div className="space-y-2.5">
                    <p className="text-sm font-medium text-[#E8ECF1]">{e.expense_date}</p>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[11px] text-[#E8ECF1]/60 mb-1">
                          Category
                        </label>
                        <select
                          value={editCategory}
                          onChange={(ev) => setEditCategory(ev.target.value)}
                          className={editInputClass}
                          aria-label="Edit category"
                        >
                          {CATEGORIES.map((c) => (
                            <option key={c} value={c}>
                              {c.charAt(0).toUpperCase() + c.slice(1)}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] text-[#E8ECF1]/60 mb-1">
                          Amount (₹)
                        </label>
                        <input
                          type="number"
                          inputMode="decimal"
                          min="1"
                          value={editAmount}
                          onChange={(ev) => setEditAmount(ev.target.value)}
                          className={editInputClass}
                          aria-label="Edit amount"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-[11px] text-[#E8ECF1]/60 mb-1">Note</label>
                      <input
                        type="text"
                        value={editDescription}
                        onChange={(ev) => setEditDescription(ev.target.value)}
                        className={editInputClass}
                        aria-label="Edit note"
                      />
                    </div>
                    <div className="flex gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => saveEdit(e)}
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
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs px-2 py-0.5 rounded bg-[#132E3D] text-[#D4A843] capitalize font-medium">
                            {e.category}
                          </span>
                          <span className="text-xs text-[#E8ECF1]/50">{e.expense_date}</span>
                        </div>
                        {e.description && (
                          <p className="text-sm text-[#E8ECF1]/80 mt-1 break-words">
                            {e.description}
                          </p>
                        )}
                      </div>
                      <span className="text-base font-semibold text-[#E5A100] shrink-0">
                        {formatRupees(e.amount)}
                      </span>
                    </div>
                    <div className="flex justify-end items-center gap-1 mt-2 pt-2 border-t border-[#1A3A5C]/20">
                      {confirmDeleteId === e.id ? (
                        <>
                          <button
                            type="button"
                            onClick={() => handleConfirmDelete(e.id)}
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
                              onClick={() => startEdit(e)}
                              className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded-lg text-[#D4A843]/80 hover:text-[#D4A843] hover:bg-[#132E3D] transition-colors"
                              aria-label={`Edit expense ${e.description || e.id}`}
                            >
                              <Pencil size={16} />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(e.id)}
                            className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded-lg text-[#E5A100]/80 hover:text-[#E5A100] hover:bg-[#132E3D] transition-colors"
                            aria-label={`Delete expense ${e.description || e.id}`}
                          >
                            <Trash2 size={16} />
                          </button>
                        </>
                      )}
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
                  <th className="py-2 pr-3 font-medium">Category</th>
                  <th className="py-2 pr-3 font-medium">Note</th>
                  <th className="py-2 pr-3 font-medium">Amount (₹)</th>
                  <th className="py-2" />
                </tr>
              </thead>
              <tbody>
                {monthRows.map((e) => (
                  <tr key={e.id} className="border-b border-[#1A3A5C]/20">
                    <td className="py-2 pr-3">{e.expense_date}</td>
                    {editingId === e.id ? (
                      <>
                        <td className="py-2 pr-3">
                          <select
                            value={editCategory}
                            onChange={(ev) => setEditCategory(ev.target.value)}
                            className={editInputClass}
                            aria-label="Edit category"
                          >
                            {CATEGORIES.map((c) => (
                              <option key={c} value={c}>
                                {c.charAt(0).toUpperCase() + c.slice(1)}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-2 pr-3">
                          <input
                            type="text"
                            value={editDescription}
                            onChange={(ev) => setEditDescription(ev.target.value)}
                            className={editInputClass}
                            aria-label="Edit note"
                          />
                        </td>
                        <td className="py-2 pr-3">
                          <input
                            type="number"
                            inputMode="decimal"
                            min="1"
                            value={editAmount}
                            onChange={(ev) => setEditAmount(ev.target.value)}
                            className={editInputClass}
                            aria-label="Edit amount"
                          />
                        </td>
                        <td className="py-2">
                          <div className="flex justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => saveEdit(e)}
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
                        <td className="py-2 pr-3 capitalize">{e.category}</td>
                        <td className="py-2 pr-3 text-[#E8ECF1]/70">
                          {e.description || "—"}
                        </td>
                        <td className="py-2 pr-3 font-semibold text-[#E5A100]">
                          {formatRupees(e.amount)}
                        </td>
                        <td className="py-2 text-right">
                          <div className="flex justify-end items-center gap-1">
                            {confirmDeleteId === e.id ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handleConfirmDelete(e.id)}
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
                                    onClick={() => startEdit(e)}
                                    className="p-2 rounded text-[#D4A843]/70 hover:text-[#D4A843] hover:bg-[#0D1B2A] transition-colors"
                                    aria-label={`Edit expense ${e.description || e.id}`}
                                  >
                                    <Pencil size={16} />
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(e.id)}
                                  className="p-2 rounded text-[#E5A100]/70 hover:text-[#E5A100] hover:bg-[#0D1B2A] transition-colors"
                                  aria-label={`Delete expense ${e.description || e.id}`}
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
                    Total Other Expenses — {monthLabel(activeMonth)}
                  </td>
                  <td className="py-2 pr-3 font-semibold text-[#E5A100]">
                    {formatRupees(monthTotal)}
                  </td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
