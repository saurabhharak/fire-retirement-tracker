import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import type { ParlourMember } from "../../hooks/useParlourMembers";

interface MembersManagerProps {
  members: ParlourMember[];
  currentUserId?: string | null;
  isLoading?: boolean;
  onAdd: (input: {
    email: string;
    role: "owner" | "data_entry";
  }) => Promise<unknown>;
  onRemove: (memberId: string) => Promise<unknown>;
}

export function MembersManager({
  members,
  currentUserId,
  isLoading,
  onAdd,
  onRemove,
}: MembersManagerProps) {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"data_entry" | "owner">("data_entry");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);

  const handleAdd = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const value = email.trim();
    if (!value || !value.includes("@")) {
      setError("Enter a valid email address");
      return;
    }
    setError("");
    setBusy(true);
    try {
      await onAdd({ email: value, role });
      setEmail("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add member");
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmRemove = async (id: string) => {
    setConfirmRemoveId(null);
    await onRemove(id);
  };

  if (isLoading) return null;

  const contactLabel = (m: ParlourMember) =>
    m.email || m.phone || `${m.member_id.slice(0, 8)}…`;

  return (
    <div className="bg-[#132E3D] rounded-xl p-4 border border-[#1A3A5C]/30 mb-6">
      <h3 className="text-sm font-semibold text-[#E8ECF1] mb-3">Members</h3>

      {/* Add member */}
      <form onSubmit={handleAdd} className="flex flex-col sm:flex-row sm:flex-wrap sm:items-end gap-3 mb-4">
        <div className="flex-1 min-w-[200px]">
          <label className="block text-xs text-[#E8ECF1]/60 mb-1">Email</label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="swapnil@example.com"
            className="w-full bg-[#0D1B2A] border border-[#1A3A5C]/50 rounded-lg px-3 py-2 min-h-[44px] text-base sm:text-sm text-[#E8ECF1]"
          />
          <p className="text-xs text-[#E8ECF1]/40 mt-1">
            The member needs an account first (Sign Up tab on the login page) —
            they then log in with Email OTP or password.
          </p>
        </div>
        <div className="w-full sm:w-auto">
          <label className="block text-xs text-[#E8ECF1]/60 mb-1">Role</label>
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as "owner" | "data_entry")}
            className="w-full sm:w-auto bg-[#0D1B2A] border border-[#1A3A5C]/50 rounded-lg px-3 py-2 min-h-[44px] text-base sm:text-sm text-[#E8ECF1]"
          >
            <option value="data_entry">Data Entry</option>
            <option value="owner">Owner</option>
          </select>
        </div>
        <button
          type="submit"
          disabled={busy}
          className="w-full sm:w-auto flex items-center justify-center gap-1 bg-[#00895E] hover:bg-[#00895E]/80 text-white rounded-lg px-4 py-2 min-h-[44px] text-sm font-medium disabled:opacity-50 transition-colors"
        >
          <Plus size={16} />
          {busy ? "Adding..." : "Add"}
        </button>
      </form>
      {error && <p className="text-sm text-[#E5A100] mb-2">{error}</p>}

      {members.length === 0 && (
        <p className="text-sm text-[#E8ECF1]/50">
          No members yet — add your team above.
        </p>
      )}

      {/* Mobile cards */}
      {members.length > 0 && (
        <div className="md:hidden space-y-2.5">
          {members.map((m) => (
            <div
              key={m.id}
              className="flex items-center justify-between gap-2 bg-[#0D1B2A]/60 rounded-lg p-3 border border-[#1A3A5C]/30"
            >
              <div className="min-w-0">
                <p className="text-sm text-[#E8ECF1] truncate">{contactLabel(m)}</p>
                <div className="flex items-center gap-2 mt-1">
                  <span className="text-xs px-2 py-0.5 rounded bg-[#132E3D] text-[#D4A843] capitalize">
                    {m.role.replace("_", " ")}
                  </span>
                  {m.member_id === currentUserId && (
                    <span className="text-xs text-[#00895E]">You</span>
                  )}
                </div>
              </div>
              {m.member_id !== currentUserId && (
                <div className="flex items-center gap-1 shrink-0">
                  {confirmRemoveId === m.id ? (
                    <>
                      <button
                        type="button"
                        onClick={() => handleConfirmRemove(m.id)}
                        className="min-h-[44px] px-3 rounded-lg bg-[#E5A100] text-[#0D1B2A] text-xs font-semibold"
                      >
                        Remove
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmRemoveId(null)}
                        className="min-h-[44px] px-2.5 rounded-lg bg-[#132E3D] text-[#E8ECF1]/70 text-xs"
                      >
                        Cancel
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmRemoveId(m.id)}
                      className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded-lg text-[#E5A100]/80 hover:text-[#E5A100] hover:bg-[#132E3D] transition-colors"
                      aria-label={`Remove member ${contactLabel(m)}`}
                    >
                      <Trash2 size={16} />
                    </button>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Desktop table */}
      {members.length > 0 && (
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-sm text-[#E8ECF1]">
            <thead>
              <tr className="text-left text-[#E8ECF1]/50 border-b border-[#1A3A5C]/30">
                <th className="py-2 pr-3 font-medium">Contact</th>
                <th className="py-2 pr-3 font-medium">Role</th>
                <th className="py-2 pr-3 font-medium">You?</th>
                <th className="py-2" />
              </tr>
            </thead>
            <tbody>
              {members.map((m) => (
                <tr key={m.id} className="border-b border-[#1A3A5C]/20">
                  <td className="py-2 pr-3">{contactLabel(m)}</td>
                  <td className="py-2 pr-3 capitalize">{m.role.replace("_", " ")}</td>
                  <td className="py-2 pr-3">
                    {m.member_id === currentUserId ? "Yes" : ""}
                  </td>
                  <td className="py-2 text-right">
                    {m.member_id !== currentUserId ? (
                      <div className="flex justify-end items-center gap-1">
                        {confirmRemoveId === m.id ? (
                          <>
                            <button
                              type="button"
                              onClick={() => handleConfirmRemove(m.id)}
                              className="px-2.5 py-1 rounded bg-[#E5A100] text-[#0D1B2A] text-xs font-semibold"
                            >
                              Remove
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmRemoveId(null)}
                              className="px-2 py-1 rounded text-xs text-[#E8ECF1]/60 hover:text-[#E8ECF1]"
                            >
                              Cancel
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmRemoveId(m.id)}
                            className="p-2 rounded text-[#E5A100]/70 hover:text-[#E5A100] hover:bg-[#0D1B2A] transition-colors"
                            aria-label={`Remove member ${contactLabel(m)}`}
                          >
                            <Trash2 size={16} />
                          </button>
                        )}
                      </div>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
