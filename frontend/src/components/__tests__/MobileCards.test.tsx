import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MetalHoldingsTable } from "../metals/MetalHoldingsTable";
import { ExpenseTable } from "../expenses/ExpenseTable";
import { ProjectExpenseTable } from "../projects/ProjectExpenseTable";
import { TransactionHistory } from "../ledger/TransactionHistory";

describe("Mobile card lists (MOB-05)", () => {
  it("renders md:hidden card list in MetalHoldingsTable", () => {
    render(
      <MetalHoldingsTable
        entries={[
          {
            id: "m1",
            purchase_date: "2026-01-01",
            metal_type: "gold",
            purity: "24K",
            owner: "you",
            weight_grams: 10,
            price_per_gram: 7000,
          },
        ]}
        rates={{}}
        onEdit={vi.fn()}
        onDeactivate={vi.fn()}
      />
    );
    const list = screen.getByRole("list", { name: "Metal holdings cards" });
    expect(list.className).toContain("md:hidden");
  });

  it("renders md:hidden card list in ExpenseTable", () => {
    render(
      <ExpenseTable
        expenses={[
          {
            id: "e1",
            name: "Rent",
            amount: 25000,
            frequency: "monthly",
            owner: "household",
            category: "housing",
            payment_method: "upi",
          },
        ]}
        showOneTime={false}
        onEdit={vi.fn()}
        onDeactivate={vi.fn()}
      />
    );
    const list = screen.getByRole("list", { name: "Expenses cards" });
    expect(list.className).toContain("md:hidden");
  });

  it("renders md:hidden card list in ProjectExpenseTable", () => {
    render(
      <ProjectExpenseTable
        expenses={[
          {
            id: "pe1",
            project_id: "p1",
            date: "2026-01-01",
            category: "Materials",
            description: "Tiles",
            total_amount: 5000,
            paid_amount: 5000,
            paid_by: "Self",
            is_active: true,
          },
        ]}
        categories={["Materials"]}
        onUpdate={vi.fn()}
        onDeactivate={vi.fn()}
      />
    );
    const list = screen.getByRole("list", { name: "Project expenses cards" });
    expect(list.className).toContain("md:hidden");
  });

  it("renders md:hidden card list in TransactionHistory", () => {
    render(
      <TransactionHistory
        txns={[
          {
            id: "t1",
            contact_id: "c1",
            date: "2026-01-01",
            direction: "gave",
            amount: 500,
            category: "loan",
            payment_method: "upi",
            note: "Lunch",
            created_at: "2026-01-01T00:00:00Z",
          },
        ]}
        isLoading={false}
        onDelete={vi.fn()}
      />
    );
    const list = screen.getByRole("list", { name: "Transaction history cards" });
    expect(list.className).toContain("md:hidden");
  });
});
