import { Trash2 } from "lucide-react";
import { formatRupees } from "../../lib/formatIndian";
import { LoadingState } from "../LoadingState";
import type { LedgerTxn } from "../../hooks/useLedgerTxns";

interface Props {
  txns: LedgerTxn[];
  isLoading: boolean;
  onDelete: (id: string) => Promise<unknown>;
}

const CATEGORY_LABELS: Record<string, string> = {
  loan: "Loan",
  borrowed: "Borrowed",
  payment: "Payment",
  advance: "Advance",
  other: "Other",
};

const METHOD_LABELS: Record<string, string> = {
  cash: "Cash",
  upi: "UPI",
  bank_transfer: "Bank Transfer",
  other: "Other",
};

export function TransactionHistory({ txns, isLoading, onDelete }: Props) {
  if (isLoading) return <LoadingState message="Loading transactions..." />;

  if (txns.length === 0) {
    return (
      <p className="text-[#E8ECF1]/40 text-sm py-4 text-center">
        No transactions yet
      </p>
    );
  }

  const handleDelete = async (id: string) => {
    if (!window.confirm("Delete this transaction? This cannot be undone.")) return;
    await onDelete(id);
  };

  return (
    <>
      <ul className="md:hidden space-y-2 mt-2" aria-label="Transaction history cards">
        {txns.map((txn) => (
          <li
            key={txn.id}
            className="rounded-lg border border-[#1A3A5C]/20 bg-[#0D1B2A]/60 p-3 flex items-center justify-between gap-2"
          >
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs">
                <span className="text-[#E8ECF1]/60">{txn.date}</span>
                <span
                  className={`font-medium ${
                    txn.direction === "gave" ? "text-[#E5A100]" : "text-[#00895E]"
                  }`}
                >
                  {txn.direction === "gave" ? "Gave" : "Received"}
                </span>
              </div>
              <p className="text-sm font-bold text-[#E8ECF1] mt-0.5">
                {formatRupees(txn.amount)}
              </p>
              <p className="text-xs text-[#E8ECF1]/50 truncate">
                {CATEGORY_LABELS[txn.category] ?? txn.category} &middot;{" "}
                {METHOD_LABELS[txn.payment_method] ?? txn.payment_method}
                {txn.note ? ` · ${txn.note}` : ""}
              </p>
            </div>
            <button
              onClick={() => handleDelete(txn.id)}
              aria-label="Delete transaction"
              className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] text-[#E8ECF1]/50 hover:text-[#E5A100] rounded-lg transition-colors shrink-0"
            >
              <Trash2 size={16} />
            </button>
          </li>
        ))}
      </ul>

      <div className="hidden md:block overflow-x-auto rounded-lg border border-[#1A3A5C]/20 mt-2">
      <table className="w-full text-sm">
        <thead>
          <tr className="bg-[#0D1B2A] text-[#E8ECF1]/50 text-left">
            <th className="px-3 py-2">Date</th>
            <th className="px-3 py-2">Direction</th>
            <th className="px-3 py-2 text-right">Amount</th>
            <th className="px-3 py-2">Category</th>
            <th className="px-3 py-2">Method</th>
            <th className="px-3 py-2">Note</th>
            <th className="px-3 py-2 w-10"></th>
          </tr>
        </thead>
        <tbody>
          {txns.map((txn) => (
            <tr
              key={txn.id}
              className="border-t border-[#1A3A5C]/20 hover:bg-[#132E3D]/30 text-[#E8ECF1]"
            >
              <td className="px-3 py-2 text-[#E8ECF1]/70">{txn.date}</td>
              <td className="px-3 py-2">
                <span
                  className={`text-xs font-medium ${
                    txn.direction === "gave"
                      ? "text-[#E5A100]"
                      : "text-[#00895E]"
                  }`}
                >
                  {txn.direction === "gave" ? "Gave" : "Received"}
                </span>
              </td>
              <td
                className="px-3 py-2 text-right font-medium"
                style={{ fontVariantNumeric: "tabular-nums" }}
              >
                {formatRupees(txn.amount)}
              </td>
              <td className="px-3 py-2 text-[#E8ECF1]/70">
                {CATEGORY_LABELS[txn.category] ?? txn.category}
              </td>
              <td className="px-3 py-2 text-[#E8ECF1]/70">
                {METHOD_LABELS[txn.payment_method] ?? txn.payment_method}
              </td>
              <td className="px-3 py-2 text-[#E8ECF1]/50 max-w-[120px] truncate">
                {txn.note || "\u2014"}
              </td>
              <td className="px-3 py-2">
                <button
                  onClick={() => handleDelete(txn.id)}
                  aria-label="Delete transaction"
                  className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] md:min-h-0 md:min-w-0 md:p-1 text-[#E8ECF1]/50 hover:text-[#E5A100] rounded-lg transition-colors"
                >
                  <Trash2 size={15} />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      </div>
    </>
  );
}
