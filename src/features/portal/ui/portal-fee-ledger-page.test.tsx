import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PortalFeeLedgerPage } from "./portal-fee-ledger-page";

const mocks = vi.hoisted(() => ({
  selectedStudent: { studentId: "student-1", fullName: "Aditi Acharya" },
  getPortalFeeLedger: vi.fn(),
  getPortalPaymentAvailability: vi.fn(),
  createPortalRazorpayOrder: vi.fn(),
  verifyPortalRazorpayPayment: vi.fn(),
  recordPortalRazorpayOutcome: vi.fn(),
  getPortalReceiptPdf: vi.fn(),
}));

vi.mock("../model/use-portal-context", () => ({
  usePortalContext: () => ({ selectedStudent: mocks.selectedStudent }),
}));

vi.mock("../model/portal-finance.api", () => ({
  getPortalFeeLedger: mocks.getPortalFeeLedger,
  getPortalPaymentAvailability: mocks.getPortalPaymentAvailability,
  createPortalRazorpayOrder: mocks.createPortalRazorpayOrder,
  verifyPortalRazorpayPayment: mocks.verifyPortalRazorpayPayment,
  recordPortalRazorpayOutcome: mocks.recordPortalRazorpayOutcome,
  getPortalReceiptPdf: mocks.getPortalReceiptPdf,
}));

vi.mock("../../finance/lib/razorpay-checkout", () => ({
  openRazorpayCheckout: vi.fn(),
  RazorpayCheckoutError: class RazorpayCheckoutError extends Error {},
}));

const ledger = {
  studentName: "Aditi Acharya",
  totalAmount: 1500,
  paidAmount: 0,
  balance: 1500,
  orders: [
    {
      feeOrderId: "fee-order-1",
      orderNumber: "FEE/26-27/000001",
      title: "Grade 5 Annual Fee",
      academicYear: "2026-27",
      totalAmount: 1500,
      paidAmount: 0,
      balance: 1500,
      status: "OPEN",
    },
  ],
  payments: [],
};

describe("portal fee ledger payment visibility", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getPortalFeeLedger.mockResolvedValue(ledger);
    mocks.getPortalPaymentAvailability.mockResolvedValue({ enabled: false });
  });

  it("does not expose online payment when the tenant has not enabled configured checkout", async () => {
    render(<PortalFeeLedgerPage audience="student" />);

    expect(await screen.findByText("Grade 5 Annual Fee")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Pay/ })).not.toBeInTheDocument();
  });

  it("shows the mobile-friendly pay action only when the server reports checkout ready", async () => {
    mocks.getPortalPaymentAvailability.mockResolvedValue({ enabled: true });

    render(<PortalFeeLedgerPage audience="parent" />);

    expect(await screen.findByRole("button", { name: /Pay/ })).toBeInTheDocument();
  });

  it("allows students to pay online when checkout is ready", async () => {
    mocks.getPortalPaymentAvailability.mockResolvedValue({ enabled: true });

    render(<PortalFeeLedgerPage audience="student" />);

    expect(await screen.findByRole("button", { name: /Pay/ })).toBeInTheDocument();
  });
});
