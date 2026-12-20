import React from "react";
import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import TransactionDetailsDrawer, { formatOperationType, renderOperationDetails } from "../TransactionDetailsDrawer";
import type { StellarTransaction } from "@/types";

const mockTransaction: StellarTransaction = {
  id: "tx-123",
  hash: "abc123hash",
  ledger: 123456,
  created_at: "2025-01-01T00:00:00Z",
  source_account: "GABG...",
  fee_charged: "100",
  successful: true,
  memo: "Test payment transaction",
  operations: [
    {
      id: "op-1",
      type: "payment",
      amount: "50.0000000",
      asset: "XLM",
      from: "GABG...",
      to: "GCDE..."
    },
    {
      id: "op-2",
      type: "create_account",
      starting_balance: "20.0000000",
      funder: "GABG...",
      account: "GNEW..."
    },
    {
      id: "op-3",
      type: "change_trust",
      line: "USDC:G123...",
      limit: "10000.00"
    },
    {
      id: "op-4",
      type: "unsupported_future_op_type",
      some_custom_field: "value"
    }
  ]
};

describe("TransactionDetailsDrawer operation expansion", () => {
  it("formats supported and unknown operation types correctly", () => {
    const paymentMeta = formatOperationType("payment");
    expect(paymentMeta.label).toBe("Payment");
    expect(paymentMeta.isSupported).toBe(true);

    const unknownMeta = formatOperationType("future_stellar_op");
    expect(unknownMeta.isSupported).toBe(false);
    expect(unknownMeta.label).toContain("Unknown Type");
  });

  it("renders detailed operation properties for various types", () => {
    render(
      <TransactionDetailsDrawer
        transaction={mockTransaction}
        onClose={() => {}}
      />
    );

    expect(screen.getByText(/Transaction details/i)).toBeInTheDocument();
    expect(screen.getByText(/50.0000000 XLM/i)).toBeInTheDocument();
    expect(screen.getByText(/GCDE.../i)).toBeInTheDocument();
    expect(screen.getByText(/Starting Balance:/i)).toBeInTheDocument();
    expect(screen.getByText(/Asset\/Line:/i)).toBeInTheDocument();
    expect(screen.getByText(/Future Stellar Op \(Unknown Type\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Unknown Type/i)).toBeInTheDocument();
  });
});
