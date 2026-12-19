import { useState, useMemo } from "react";
import { Pencil, Check, X, Trash2 } from "lucide-react";
import { formatIndian } from "../../lib/formatIndian";
import type { ProjectExpense } from "../../hooks/useProjectExpenses";

interface Props {
  expenses: ProjectExpense[];
  categories: string[];
  onUpdate: (args: { id: string; data: Partial<ProjectExpense> }) => Promise<unknown>;
  onDeactivate: (id: string) => Promise<unknown>;
}

type SortKey = "date" | "category" | "paid_amount";

interface EditForm {
  date: string;
  category: string;
  description: string;
  total_amount: string;
  paid_amount: string;
  paid_by: string;
}

export function ProjectExpenseTable({ expenses, categories, onUpdate, onDeactivate }: Props) {
  const [sortKey, setSortKey] = useState<SortKey>("date");
  const [sortDesc, setSortDesc] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<EditForm | null>(null);
  const [saving, setSaving] = useState(false);
  const [editError, setEditError] = useState("");
  const [search, setSearch] = useState("");
  const [filterCategory, setFilterCategory] = useState("");

  const sorted = useMemo(() => {
    let filtered = expenses;
    if (search) {
      const q = search.toLowerCase();
      filtered = filtered.filter(
        (e) =>
          e.description.toLowerCase().includes(q) ||
          e.category.toLowerCase().includes(q) ||
          e.paid_by.toLowerCase().includes(q)
      );
    }
    if (filterCategory) {
      filtered = filtered.filter((e) => e.category === filterCategory);
    }
    return [...filtered].sort((a, b) => {
      let cmp = 0;
      if (sortKey === "date") cmp = a.date.localeCompare(b.date);
      else if (sortKey === "category") cmp = a.category.localeCompare(b.category);
      else cmp = a.paid_amount - b.paid_amount;
      return sortDesc ? -cmp : cmp;
    });
  }, [expenses, sortKey, sortDesc, search, filterCategory]);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) setSortDesc(!sortDesc);
    else { setSortKey(key); setSortDesc(true); }
  };

  const startEdit = (e: ProjectExpense) => {
    setEditingId(e.id);
    setEditForm({
      date: e.date,
      category: e.category,
      description: e.description,
      total_amount: e.total_amount != null ? String(e.total_amount) : "",
      paid_amount: String(e.paid_amount),
      paid_by: e.paid_by,
    });
    setEditError("");
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditForm(null);
    setEditError("");
  };

  const saveEdit = async () => {
    if (!editForm || !editingId) return;
    setSaving(true);
    setEditError("");
    try {
      await onUpdate({
        id: editingId,
        data: {
          date: editForm.date,
          category: editForm.category,
          description: editForm.description,
          total_amount: editForm.total_amount ? parseFloat(editForm.total_amount) : null,
          paid_amount: parseFloat(editForm.paid_amount),
          paid_by: editForm.paid_by,
        },
      });
      cancelEdit();
    } catch (err) {
      setEditError(err instanceof Error ? err.message : "Failed to save");
    } finally {
      setSaving(false);
    }
  };

  const sortIcon = (key: SortKey) =>
    sortKey === key ? (sortDesc ? " \u2193" : " \u2191") : "";

  return (
    <div>
      {/* Filters */}
      <div className="flex gap-3 mb-3">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search expenses..."
          className="min-h-[44px] bg-[#0D1B2A] border border-[#1A3A5C]/50 rounded px-3 py-1.5 text-base sm:text-sm text-[#E8ECF1] flex-1 max-w-xs"
        />
        <select
          value={filterCategory}
          onChange={(e) => setFilterCategory(e.target.value)}
          className="min-h-[44px] bg-[#0D1B2A] border border-[#1A3A5C]/50 rounded px-3 py-1.5 text-base sm:text-sm text-[#E8ECF1]"
        >
          <option value="">All Categories</option>
          {categories.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
      </div>

      {/* Mobile Cards */}
      <ul className="md:hidden space-y-2.5" aria-label="Project expenses cards">
        {sorted.map((e) => {
          const isEditing = editingId === e.id;
          if (isEditing && editForm) {
            return (
              <li key={e.id} className="rounded-xl border border-[#1A3A5C]/40 bg-[#0D1B2A]/60 p-3 space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <input type="date" value={editForm.date}
                    onChange={(ev) => setEditForm({ ...editForm, date: ev.target.value })}
                    className="min-h-[44px] bg-[#132E3D] border border-[#1A3A5C]/50 rounded px-2 py-1 text-base text-[#E8ECF1]" />
                  <input list="edit-categories" value={editForm.category}
                    onChange={(ev) => setEditForm({ ...editForm, category: ev.target.value })}
                    className="min-h-[44px] bg-[#132E3D] border border-[#1A3A5C]/50 rounded px-2 py-1 text-base text-[#E8ECF1]" />
                  <input type="text" value={editForm.description} maxLength={200}
                    onChange={(ev) => setEditForm({ ...editForm, description: ev.target.value })}
                    placeholder="Description"
                    className="col-span-2 min-h-[44px] bg-[#132E3D] border border-[#1A3A5C]/50 rounded px-2 py-1 text-base text-[#E8ECF1]" />
                  <input type="number" inputMode="decimal" value={editForm.total_amount} min="0" step="0.01"
                    onChange={(ev) => setEditForm({ ...editForm, total_amount: ev.target.value })}
                    placeholder="Total"
                    className="min-h-[44px] bg-[#132E3D] border border-[#1A3A5C]/50 rounded px-2 py-1 text-base text-[#E8ECF1]" />
                  <input type="number" inputMode="decimal" value={editForm.paid_amount} min="0" step="0.01"
                    onChange={(ev) => setEditForm({ ...editForm, paid_amount: ev.target.value })}
                    placeholder="Paid"
                    className="min-h-[44px] bg-[#132E3D] border border-[#1A3A5C]/50 rounded px-2 py-1 text-base text-[#E8ECF1]" />
                  <input type="text" value={editForm.paid_by} maxLength={100}
                    onChange={(ev) => setEditForm({ ...editForm, paid_by: ev.target.value })}
                    placeholder="Paid by"
                    className="col-span-2 min-h-[44px] bg-[#132E3D] border border-[#1A3A5C]/50 rounded px-2 py-1 text-base text-[#E8ECF1]" />
                </div>
                {editError && <p className="text-[#E5A100] text-xs">{editError}</p>}
                <div className="flex justify-end gap-2">
                  <button onClick={saveEdit} disabled={saving} aria-label="Save expense"
                    className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] text-[#00895E] hover:bg-[#00895E]/20 rounded-lg">
                    <Check size={18} />
                  </button>
                  <button onClick={cancelEdit} aria-label="Cancel edit"
                    className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] text-[#E8ECF1]/60 hover:bg-[#E8ECF1]/10 rounded-lg">
                    <X size={18} />
                  </button>
                </div>
              </li>
            );
          }

          return (
            <li key={e.id} className="rounded-xl border border-[#1A3A5C]/30 bg-[#0D1B2A]/40 p-3 space-y-1.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[#E8ECF1] truncate">{e.description}</p>
                  <p className="text-xs text-[#E8ECF1]/50 mt-0.5">
                    {e.date} &middot; <span className="bg-[#1A3A5C]/40 px-1.5 py-0.5 rounded">{e.category}</span>
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-sm font-bold text-[#E8ECF1]">{`\u20B9${formatIndian(e.paid_amount)}`}</p>
                  {e.total_amount != null && (
                    <p className="text-xs text-[#E8ECF1]/50">of {`\u20B9${formatIndian(e.total_amount)}`}</p>
                  )}
                </div>
              </div>
              <div className="flex items-center justify-between text-xs text-[#E8ECF1]/60 pt-1 border-t border-[#1A3A5C]/20">
                <span>Paid by {e.paid_by}</span>
                <div className="flex gap-1">
                  <button onClick={() => startEdit(e)} aria-label={`Edit ${e.description}`}
                    className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] text-[#E8ECF1]/50 hover:text-[#D4A843] rounded-lg">
                    <Pencil size={16} />
                  </button>
                  <button onClick={() => onDeactivate(e.id)} aria-label={`Delete ${e.description}`}
                    className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] text-[#E8ECF1]/50 hover:text-[#E5A100] rounded-lg">
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      {sorted.length === 0 && (
        <p className="md:hidden text-center text-[#E8ECF1]/40 py-8">No expenses found</p>
      )}

      {/* Table */}
      <div className="hidden md:block overflow-x-auto rounded-xl border border-[#1A3A5C]/30">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-[#132E3D] text-[#E8ECF1]/60 text-left">
              <th className="px-3 py-2 cursor-pointer" onClick={() => handleSort("date")}>
                Date{sortIcon("date")}
              </th>
              <th className="px-3 py-2 cursor-pointer" onClick={() => handleSort("category")}>
                Category{sortIcon("category")}
              </th>
              <th className="px-3 py-2">Description</th>
              <th className="px-3 py-2 text-right">Total</th>
              <th className="px-3 py-2 text-right cursor-pointer" onClick={() => handleSort("paid_amount")}>
                Paid{sortIcon("paid_amount")}
              </th>
              <th className="px-3 py-2">Paid By</th>
              <th className="px-3 py-2 w-20"></th>
            </tr>
          </thead>
          <tbody>
            {sorted.map((e) => {
              const isEditing = editingId === e.id;

              if (isEditing && editForm) {
                return (
                  <tr key={e.id} className="bg-[#0D1B2A] border-t border-[#1A3A5C]/20">
                    <td className="px-3 py-1.5">
                      <input type="date" value={editForm.date}
                        onChange={(ev) => setEditForm({ ...editForm, date: ev.target.value })}
                        className="min-h-[44px] sm:min-h-0 bg-[#132E3D] border border-[#1A3A5C]/50 rounded px-1 py-0.5 text-base sm:text-sm text-[#E8ECF1] w-32" />
                    </td>
                    <td className="px-3 py-1.5">
                      <input list="edit-categories" value={editForm.category}
                        onChange={(ev) => setEditForm({ ...editForm, category: ev.target.value })}
                        className="min-h-[44px] sm:min-h-0 bg-[#132E3D] border border-[#1A3A5C]/50 rounded px-1 py-0.5 text-base sm:text-sm text-[#E8ECF1] w-full" />
                      <datalist id="edit-categories">
                        {categories.map((c) => <option key={c} value={c} />)}
                      </datalist>
                    </td>
                    <td className="px-3 py-1.5">
                      <input type="text" value={editForm.description} maxLength={200}
                        onChange={(ev) => setEditForm({ ...editForm, description: ev.target.value })}
                        className="min-h-[44px] sm:min-h-0 bg-[#132E3D] border border-[#1A3A5C]/50 rounded px-1 py-0.5 text-base sm:text-sm text-[#E8ECF1] w-full" />
                    </td>
                    <td className="px-3 py-1.5">
                      <input type="number" inputMode="decimal" value={editForm.total_amount} min="0" step="0.01"
                        onChange={(ev) => setEditForm({ ...editForm, total_amount: ev.target.value })}
                        className="min-h-[44px] sm:min-h-0 bg-[#132E3D] border border-[#1A3A5C]/50 rounded px-1 py-0.5 text-base sm:text-sm text-[#E8ECF1] w-24 text-right" />
                    </td>
                    <td className="px-3 py-1.5">
                      <input type="number" inputMode="decimal" value={editForm.paid_amount} min="0" step="0.01"
                        onChange={(ev) => setEditForm({ ...editForm, paid_amount: ev.target.value })}
                        className="min-h-[44px] sm:min-h-0 bg-[#132E3D] border border-[#1A3A5C]/50 rounded px-1 py-0.5 text-base sm:text-sm text-[#E8ECF1] w-24 text-right" />
                    </td>
                    <td className="px-3 py-1.5">
                      <input type="text" value={editForm.paid_by} maxLength={100}
                        onChange={(ev) => setEditForm({ ...editForm, paid_by: ev.target.value })}
                        className="min-h-[44px] sm:min-h-0 bg-[#132E3D] border border-[#1A3A5C]/50 rounded px-1 py-0.5 text-base sm:text-sm text-[#E8ECF1] w-full" />
                    </td>
                    <td className="px-3 py-1.5">
                      <div className="flex gap-1">
                        <button onClick={saveEdit} disabled={saving}
                          aria-label="Save expense"
                          className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] md:min-h-0 md:min-w-0 md:p-1 text-[#00895E] hover:bg-[#00895E]/20 rounded-lg">
                          <Check size={16} />
                        </button>
                        <button onClick={cancelEdit}
                          aria-label="Cancel edit"
                          className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] md:min-h-0 md:min-w-0 md:p-1 text-[#E8ECF1]/60 hover:bg-[#E8ECF1]/10 rounded-lg">
                          <X size={16} />
                        </button>
                      </div>
                      {editError && <p className="text-[#E5A100] text-xs mt-1">{editError}</p>}
                    </td>
                  </tr>
                );
              }

              return (
                <tr key={e.id} className="border-t border-[#1A3A5C]/20 hover:bg-[#132E3D]/50 text-[#E8ECF1]">
                  <td className="px-3 py-2">{e.date}</td>
                  <td className="px-3 py-2">
                    <span className="bg-[#1A3A5C]/40 px-2 py-0.5 rounded text-xs">{e.category}</span>
                  </td>
                  <td className="px-3 py-2">{e.description}</td>
                  <td className="px-3 py-2 text-right text-[#E8ECF1]/60">
                    {e.total_amount != null ? `\u20B9${formatIndian(e.total_amount)}` : "\u2014"}
                  </td>
                  <td className="px-3 py-2 text-right font-medium">
                    {`\u20B9${formatIndian(e.paid_amount)}`}
                  </td>
                  <td className="px-3 py-2 text-[#E8ECF1]/60">{e.paid_by}</td>
                  <td className="px-3 py-2">
                    <div className="flex gap-1">
                      <button onClick={() => startEdit(e)}
                        aria-label={`Edit ${e.description}`}
                        className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] md:min-h-0 md:min-w-0 md:p-1 text-[#E8ECF1]/50 hover:text-[#D4A843] rounded-lg">
                        <Pencil size={16} />
                      </button>
                      <button onClick={() => onDeactivate(e.id)}
                        aria-label={`Delete ${e.description}`}
                        className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] md:min-h-0 md:min-w-0 md:p-1 text-[#E8ECF1]/50 hover:text-[#E5A100] rounded-lg">
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {sorted.length === 0 && (
          <p className="text-center text-[#E8ECF1]/40 py-8">No expenses found</p>
        )}
      </div>
    </div>
  );
}
