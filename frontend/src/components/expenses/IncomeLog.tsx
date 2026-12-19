import { useState } from "react";
import type { IncomeEntry } from "../../hooks/useIncome";
import { formatRupees } from "../../lib/formatIndian";
import { MONTH_NAMES } from "../../lib/constants";
import { inputCls, btnPrimary } from "../../lib/styles";
import { EmptyState } from "../EmptyState";

interface IncomeFormState {
  month: number;
  year: number;
  your_income: number | "";
  wife_income: number | "";
  notes: string;
}

const emptyIncomeForm = (): IncomeFormState => ({
  month: new Date().getMonth() + 1,
  year: new Date().getFullYear(),
  your_income: "",
  wife_income: "",
  notes: "",
});

interface IncomeLogProps {
  entries: IncomeEntry[];
  onSave: (data: IncomeEntry) => Promise<unknown>;
  onRemove: (params: { month: number; year: number }) => Promise<unknown>;
}

export function IncomeLog({ entries, onSave, onRemove }: IncomeLogProps) {
  const [showForm, setShowForm] = useState(false);
  const [incomeForm, setIncomeForm] = useState<IncomeFormState>(emptyIncomeForm());
  const [editingIncome, setEditingIncome] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<IncomeFormState>(emptyIncomeForm());
  const [savingAdd, setSavingAdd] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [addMode, setAddMode] = useState<{ your: boolean; wife: boolean }>({ your: false, wife: false });

  // Auto-populate add form when month/year matches an existing entry
  function syncFormWithExisting(month: number, year: number, base: Partial<IncomeFormState> = {}) {
    const existing = entries.find((e) => e.month === month && e.year === year);
    setIncomeForm({
      month,
      year,
      your_income: existing?.your_income ?? "",
      wife_income: existing?.wife_income ?? "",
      notes: existing?.notes ?? "",
      ...base,
    });
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSavingAdd(true);
    try {
      const existing = entries.find(
        (en) => en.month === incomeForm.month && en.year === incomeForm.year,
      );
      const yourVal = Number(incomeForm.your_income) || 0;
      const wifeVal = Number(incomeForm.wife_income) || 0;

      await onSave({
        month: incomeForm.month,
        year: incomeForm.year,
        your_income: addMode.your && existing ? existing.your_income + yourVal : yourVal,
        wife_income: addMode.wife && existing ? existing.wife_income + wifeVal : wifeVal,
        notes: incomeForm.notes,
      });
      setIncomeForm(emptyIncomeForm());
      setAddMode({ your: false, wife: false });
      setShowForm(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save income entry");
    } finally {
      setSavingAdd(false);
    }
  }

  async function handleEdit() {
    setError(null);
    setSavingEdit(true);
    try {
      await onSave({
        month: editForm.month,
        year: editForm.year,
        your_income: Number(editForm.your_income) || 0,
        wife_income: Number(editForm.wife_income) || 0,
        notes: editForm.notes,
      });
      setEditingIncome(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update income entry");
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleDelete(entry: IncomeEntry) {
    if (!window.confirm("Delete this income entry?")) return;
    await onRemove({ month: entry.month, year: entry.year });
  }

  function startEdit(entry: IncomeEntry) {
    setEditingIncome(`${entry.month}-${entry.year}`);
    setEditForm({
      month: entry.month,
      year: entry.year,
      your_income: entry.your_income,
      wife_income: entry.wife_income,
      notes: entry.notes,
    });
  }

  return (
    <section className="bg-[#1A3A5C]/20 backdrop-blur-sm rounded-2xl p-6 border border-white/5">
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-lg font-semibold text-[#E8ECF1]">Income Log</h2>
        <button onClick={() => {
          if (!showForm) {
            const f = emptyIncomeForm();
            const existing = entries.find((e) => e.month === f.month && e.year === f.year);
            if (existing) {
              setIncomeForm({ month: f.month, year: f.year, your_income: existing.your_income, wife_income: existing.wife_income, notes: existing.notes });
            } else {
              setIncomeForm(f);
            }
          }
          setShowForm(!showForm);
        }} className={btnPrimary}>
          {showForm ? "Cancel" : "+ Add Income"}
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleSave}
          className="bg-[#132E3D] rounded-xl p-4 mb-4 border border-[#1A3A5C]/30 grid grid-cols-1 md:grid-cols-6 gap-3 items-end"
        >
          <div>
            <label className="block text-xs text-[#E8ECF1]/60 mb-1">Month</label>
            <select
              value={incomeForm.month}
              onChange={(e) => syncFormWithExisting(Number(e.target.value), incomeForm.year)}
              className={inputCls}
            >
              {MONTH_NAMES.map((m, i) => (
                <option key={i} value={i + 1}>{m}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs text-[#E8ECF1]/60 mb-1">Year</label>
            <input
              type="number"
              inputMode="numeric"
              value={incomeForm.year}
              onChange={(e) => syncFormWithExisting(incomeForm.month, Number(e.target.value))}
              className={inputCls}
            />
          </div>
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs text-[#E8ECF1]/60">Your Income</label>
              <button
                type="button"
                onClick={() => {
                  const next = !addMode.your;
                  setAddMode({ ...addMode, your: next });
                  if (next) setIncomeForm({ ...incomeForm, your_income: "" });
                  else syncFormWithExisting(incomeForm.month, incomeForm.year);
                }}
                className={`min-h-[44px] md:min-h-0 text-xs px-2.5 md:px-1.5 py-0.5 rounded ${addMode.your ? "bg-[#00895E]/30 text-[#00895E]" : "bg-[#1A3A5C]/30 text-[#E8ECF1]/40"}`}
                title={addMode.your ? "Adding to existing" : "Click to add to existing"}
              >
                {addMode.your ? "+ Add" : "Set"}
              </button>
            </div>
            <input
              type="number"
              inputMode="decimal"
              placeholder={addMode.your ? "Amount to add" : "0"}
              value={incomeForm.your_income}
              onChange={(e) =>
                setIncomeForm({ ...incomeForm, your_income: e.target.value === "" ? "" : Number(e.target.value) })
              }
              className={inputCls}
            />
            {addMode.your && entries.find((en) => en.month === incomeForm.month && en.year === incomeForm.year) && (
              <p className="text-xs text-[#00895E]/70 mt-1">
                Current: {formatRupees(entries.find((en) => en.month === incomeForm.month && en.year === incomeForm.year)!.your_income)}
              </p>
            )}
          </div>
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs text-[#E8ECF1]/60">Wife's Income</label>
              <button
                type="button"
                onClick={() => {
                  const next = !addMode.wife;
                  setAddMode({ ...addMode, wife: next });
                  if (next) setIncomeForm({ ...incomeForm, wife_income: "" });
                  else syncFormWithExisting(incomeForm.month, incomeForm.year);
                }}
                className={`min-h-[44px] md:min-h-0 text-xs px-2.5 md:px-1.5 py-0.5 rounded ${addMode.wife ? "bg-[#00895E]/30 text-[#00895E]" : "bg-[#1A3A5C]/30 text-[#E8ECF1]/40"}`}
                title={addMode.wife ? "Adding to existing" : "Click to add to existing"}
              >
                {addMode.wife ? "+ Add" : "Set"}
              </button>
            </div>
            <input
              type="number"
              inputMode="decimal"
              placeholder={addMode.wife ? "Amount to add" : "0"}
              value={incomeForm.wife_income}
              onChange={(e) =>
                setIncomeForm({ ...incomeForm, wife_income: e.target.value === "" ? "" : Number(e.target.value) })
              }
              className={inputCls}
            />
            {addMode.wife && entries.find((en) => en.month === incomeForm.month && en.year === incomeForm.year) && (
              <p className="text-xs text-[#00895E]/70 mt-1">
                Current: {formatRupees(entries.find((en) => en.month === incomeForm.month && en.year === incomeForm.year)!.wife_income)}
              </p>
            )}
          </div>
          <div>
            <label className="block text-xs text-[#E8ECF1]/60 mb-1">Notes</label>
            <input
              type="text"
              placeholder="Optional"
              value={incomeForm.notes}
              onChange={(e) => setIncomeForm({ ...incomeForm, notes: e.target.value })}
              maxLength={500}
              className={inputCls}
            />
          </div>
          <button type="submit" disabled={savingAdd} className={btnPrimary}>
            {savingAdd ? "Saving..." : "Save"}
          </button>
        </form>
      )}

      {error && (
        <div className="mb-4 px-4 py-2 bg-[#E5A100]/10 border border-[#E5A100]/30 rounded-lg text-[#E5A100] text-sm">
          {error}
        </div>
      )}

      {entries.length === 0 ? (
        <EmptyState
          message="No income records yet. Add your first entry above."
          actionLabel="Add Income"
          onAction={() => setShowForm(true)}
        />
      ) : (
        <>
          <ul className="md:hidden space-y-3" aria-label="Income entries cards">
            {entries.map((entry: IncomeEntry) => {
              const key = `${entry.month}-${entry.year}`;
              const isEditing = editingIncome === key;
              if (isEditing && editForm) {
                return (
                  <li key={key} className="rounded-xl border border-[#1A3A5C]/40 bg-[#0D1B2A]/60 p-3 space-y-2">
                    <p className="text-sm font-medium text-[#E8ECF1]">
                      {MONTH_NAMES[entry.month - 1]} {entry.year}
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="number"
                        inputMode="decimal"
                        value={editForm.your_income}
                        onChange={(e) =>
                          setEditForm({ ...editForm, your_income: e.target.value === "" ? "" : Number(e.target.value) })
                        }
                        placeholder="Your income"
                        className={inputCls}
                      />
                      <input
                        type="number"
                        inputMode="decimal"
                        value={editForm.wife_income}
                        onChange={(e) =>
                          setEditForm({ ...editForm, wife_income: e.target.value === "" ? "" : Number(e.target.value) })
                        }
                        placeholder="Wife's income"
                        className={inputCls}
                      />
                    </div>
                    <input
                      type="text"
                      value={editForm.notes}
                      onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })}
                      maxLength={500}
                      placeholder="Notes"
                      className={inputCls}
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        onClick={handleEdit}
                        disabled={savingEdit}
                        className="inline-flex items-center min-h-[44px] px-3 text-[#00895E] text-sm font-medium"
                      >
                        Save
                      </button>
                      <button
                        onClick={() => setEditingIncome(null)}
                        className="inline-flex items-center min-h-[44px] px-3 text-[#E8ECF1]/60 text-sm font-medium"
                      >
                        Cancel
                      </button>
                    </div>
                  </li>
                );
              }
              return (
                <li key={key} className="rounded-xl border border-[#1A3A5C]/30 bg-[#0D1B2A]/40 p-3 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-[#E8ECF1]">
                      {MONTH_NAMES[entry.month - 1]} {entry.year}
                    </span>
                    <span className="text-sm font-bold text-[#D4A843]">
                      {formatRupees(entry.your_income + entry.wife_income)}
                    </span>
                  </div>
                  <div className="flex justify-between text-xs text-[#E8ECF1]/60">
                    <span>You: {formatRupees(entry.your_income)}</span>
                    <span>Wife: {formatRupees(entry.wife_income)}</span>
                  </div>
                  {entry.notes && <p className="text-xs text-[#E8ECF1]/50 truncate">{entry.notes}</p>}
                  <div className="flex justify-end gap-2 pt-1 border-t border-[#1A3A5C]/20">
                    <button
                      onClick={() => startEdit(entry)}
                      className="inline-flex items-center min-h-[44px] px-3 text-[#3B82F6] text-xs font-medium"
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => handleDelete(entry)}
                      className="inline-flex items-center min-h-[44px] px-3 text-[#E5A100] text-xs font-medium"
                    >
                      Delete
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>

          <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-[#E8ECF1]/40 text-xs uppercase tracking-wider border-b border-[#1A3A5C]/30">
                <th className="text-left py-3 px-2">Month</th>
                <th className="text-right py-3 px-2">Your Income</th>
                <th className="text-right py-3 px-2">Wife's Income</th>
                <th className="text-right py-3 px-2">Total</th>
                <th className="text-left py-3 px-2">Notes</th>
                <th className="text-right py-3 px-2">Actions</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((entry: IncomeEntry) => {
                const key = `${entry.month}-${entry.year}`;
                const isEditing = editingIncome === key;

                if (isEditing) {
                  return (
                    <tr key={key} className="border-b border-[#1A3A5C]/20">
                      <td className="py-2 px-2 text-[#E8ECF1]">
                        {MONTH_NAMES[entry.month - 1]} {entry.year}
                      </td>
                      <td className="py-2 px-2">
                        <input
                          type="number"
                          inputMode="decimal"
                          value={editForm.your_income}
                          onChange={(e) =>
                            setEditForm({ ...editForm, your_income: e.target.value === "" ? "" : Number(e.target.value) })
                          }
                          className={`${inputCls} w-28 text-right`}
                        />
                      </td>
                      <td className="py-2 px-2">
                        <input
                          type="number"
                          inputMode="decimal"
                          value={editForm.wife_income}
                          onChange={(e) =>
                            setEditForm({ ...editForm, wife_income: e.target.value === "" ? "" : Number(e.target.value) })
                          }
                          className={`${inputCls} w-28 text-right`}
                        />
                      </td>
                      <td className="py-2 px-2 text-right text-[#E8ECF1]/40">--</td>
                      <td className="py-2 px-2">
                        <input
                          type="text"
                          value={editForm.notes}
                          onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })}
                          maxLength={500}
                          className={`${inputCls} w-32`}
                        />
                      </td>
                      <td className="py-2 px-2 text-right space-x-2">
                        <button
                          onClick={handleEdit}
                          disabled={savingEdit}
                          className="inline-flex items-center min-h-[44px] md:min-h-0 px-2 md:px-0 text-[#00895E] hover:text-[#00895E]/80 text-xs font-medium"
                        >
                          Save
                        </button>
                        <button
                          onClick={() => setEditingIncome(null)}
                          className="inline-flex items-center min-h-[44px] md:min-h-0 px-2 md:px-0 text-[#E8ECF1]/40 hover:text-[#E8ECF1]/60 text-xs font-medium"
                        >
                          Cancel
                        </button>
                      </td>
                    </tr>
                  );
                }

                return (
                  <tr
                    key={key}
                    className="border-b border-[#1A3A5C]/20 hover:bg-[#1A3A5C]/10 transition-colors"
                  >
                    <td className="py-3 px-2 text-[#E8ECF1]">
                      {MONTH_NAMES[entry.month - 1]} {entry.year}
                    </td>
                    <td className="py-3 px-2 text-right text-[#E8ECF1]">
                      {formatRupees(entry.your_income)}
                    </td>
                    <td className="py-3 px-2 text-right text-[#E8ECF1]">
                      {formatRupees(entry.wife_income)}
                    </td>
                    <td className="py-3 px-2 text-right font-medium text-[#D4A843]">
                      {formatRupees(entry.your_income + entry.wife_income)}
                    </td>
                    <td className="py-3 px-2 text-[#E8ECF1]/60">{entry.notes || "--"}</td>
                    <td className="py-3 px-2 text-right space-x-2">
                      <button
                        onClick={() => startEdit(entry)}
                        className="inline-flex items-center min-h-[44px] md:min-h-0 px-2 md:px-0 text-[#3B82F6] hover:text-[#3B82F6]/80 text-xs font-medium"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => handleDelete(entry)}
                        className="inline-flex items-center min-h-[44px] md:min-h-0 px-2 md:px-0 text-[#E5A100] hover:text-[#E5A100]/80 text-xs font-medium"
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          </div>
        </>
      )}
    </section>
  );
}
