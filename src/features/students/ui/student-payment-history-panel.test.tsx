import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { FinancePayment } from "../../finance/model/finance-operations.types";
import { StudentPaymentHistoryPanel } from "./student-payment-history-panel";

const payment: FinancePayment = {
  id: "payment-1",
  campusId: "campus-1",
  academicYearId: "year-1",
  studentId: "student-1",
  studentName: "Aarav Rao",
  receiptNumber: "RCP/26-27/000001",
  amountMinor: 50000,
  reversedMinor: 0,
  currency: "INR",
  method: "CASH",
  status: "SUCCESS",
  allocations: [],
  paidAt: "2026-12-11T00:00:00.000Z",
  createdAt: "2026-12-11T00:00:00.000Z",
};

function renderPanel(
  overrides: Partial<React.ComponentProps<typeof StudentPaymentHistoryPanel>> = {},
) {
  return render(
    <StudentPaymentHistoryPanel
      payments={[]}
      loading={false}
      error={null}
      downloadingReceiptId={null}
      receiptDownloadStage={null}
      formatDate={() => "11 Dec 2026"}
      formatMoney={() => "₹500.00"}
      onReceiptAction={vi.fn()}
      onRetry={vi.fn()}
      {...overrides}
    />,
  );
}

describe("StudentPaymentHistoryPanel", () => {
  it("shows loading instead of a false empty receipt message while fetching", () => {
    renderPanel({ loading: true });

    expect(screen.getByRole("status").textContent).toContain("Loading payment history");
    expect(screen.queryByText("No payment receipts recorded yet.")).toBeNull();
    expect(screen.getByText("Payment History & Receipts")).toBeTruthy();
  });

  it("shows an error and retry action instead of treating a failed fetch as empty", () => {
    const onRetry = vi.fn();
    renderPanel({ error: "The finance service could not be reached.", onRetry });

    expect(screen.getByRole("alert").textContent).toContain(
      "The finance service could not be reached.",
    );
    expect(screen.queryByText("No payment receipts recorded yet.")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(onRetry).toHaveBeenCalledOnce();
  });

  it("shows the empty state only after a successful response with no payments", () => {
    renderPanel();

    expect(screen.getByText("Payment History & Receipts (0)")).toBeTruthy();
    expect(screen.getByText("No payment receipts recorded yet.")).toBeTruthy();
  });

  it("renders returned receipt data and keeps the print and download actions", () => {
    renderPanel({ payments: [payment] });

    expect(screen.getByText("RCP/26-27/000001")).toBeTruthy();
    expect(screen.getByText("₹500.00")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Print receipt RCP/26-27/000001" })).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Download receipt RCP/26-27/000001 PDF" }),
    ).toBeTruthy();
  });
});
