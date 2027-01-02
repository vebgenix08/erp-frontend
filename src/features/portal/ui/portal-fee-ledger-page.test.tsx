import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PortalFeeLedgerPage } from "./portal-fee-ledger-page";

const mocks = vi.hoisted(() => ({
  selectedStudent: { studentId: "student-1", fullName: "Aditi Acharya" },
  getPortalFeeLedger: vi.fn(),
  getPortalPaymentAvailability: vi.fn(),
  createPortalRazorpayOrder: vi.fn(),
  verifyPortalRazorpayPayment: vi.fn(),
  recordPortalRazorpayOutcome: vi.fn(),
  getPortalReceiptPdf: vi.fn(),
  openRazorpayCheckout: vi.fn(),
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
  openRazorpayCheckout: mocks.openRazorpayCheckout,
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
      sourceType: "ANNUAL",
      collectionPolicy: "PARTIAL_ALLOWED",
    },
  ],
  payments: [],
};

describe("portal fee ledger payment visibility", () => {
  afterEach(() => cleanup());

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getPortalFeeLedger.mockResolvedValue(ledger);
    mocks.getPortalPaymentAvailability.mockResolvedValue({
      enabled: false,
      minimumAnnualInstallmentMinor: 0,
    });
  });

  it("excludes the unpaid part of a closed order while retaining payments and history", async () => {
    mocks.getPortalFeeLedger.mockResolvedValue({
      ...ledger,
      totalAmount: 3200,
      paidAmount: 200,
      orders: [
        ...ledger.orders,
        {
          ...ledger.orders[0],
          feeOrderId: "prior",
          title: "Previous fee order",
          totalAmount: 1700,
          paidAmount: 200,
          balance: 0,
          status: "CLOSED",
        },
      ],
    });
    render(<PortalFeeLedgerPage audience="parent" />);
    const summary = await screen.findByRole("region", { name: "Fee summary" });
    expect(summary).toHaveTextContent("Net fees₹1,700.00");
    expect(summary).toHaveTextContent("Paid₹200.00");
    expect(summary).toHaveTextContent("₹1,500.00 from closed or cancelled orders is excluded");
    expect(screen.getByText("Previous fee order")).toBeInTheDocument();
  });

  it.each(["student", "parent"] as const)(
    "shows previous campus credit once in the %s ledger",
    async (audience) => {
      mocks.getPortalFeeLedger.mockResolvedValue({
        ...ledger,
        totalAmount: 53500,
        paidAmount: 31000,
        balance: 0,
        orders: [
          {
            ...ledger.orders[0],
            totalAmount: 31000,
            paidAmount: 30900,
            balance: 0,
            status: "PAID",
            transferCreditMinor: 10000,
          },
          {
            ...ledger.orders[0],
            title: "Previous annual fee",
            feeOrderId: "prior",
            totalAmount: 22500,
            paidAmount: 100,
            balance: 0,
            status: "CLOSED",
          },
        ],
      });
      render(<PortalFeeLedgerPage audience={audience} />);
      const summary = await screen.findByRole("region", { name: "Fee summary" });
      expect(summary).toHaveTextContent("Net fees₹31,000.00");
      expect(summary).toHaveTextContent("Paid₹31,000.00");
      expect(screen.getByText(/Transfer credit ₹100.00/)).toBeInTheDocument();
      expect(screen.getByText(/Paid at the previous campus/)).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: /Pay/ })).not.toBeInTheDocument();
    },
  );

  it("does not expose online payment when the tenant has not enabled configured checkout", async () => {
    render(<PortalFeeLedgerPage audience="student" />);

    expect(await screen.findByText("Grade 5 Annual Fee")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Pay/ })).not.toBeInTheDocument();
  });

  it("shows the mobile-friendly pay action only when the server reports checkout ready", async () => {
    mocks.getPortalPaymentAvailability.mockResolvedValue({
      enabled: true,
      minimumAnnualInstallmentMinor: 0,
    });

    render(<PortalFeeLedgerPage audience="parent" />);

    const input = await screen.findByLabelText("Amount to pay (₹)");
    for (const value of ["", "0", "0.99", "1500.01", "1.001", "1e3", "0x10", "-25", "10,50"]) {
      fireEvent.change(input, { target: { value } });
      expect(input).toHaveAttribute("aria-invalid", "true");
      expect(screen.getByRole("button", { name: /Pay/ })).toBeDisabled();
    }
    fireEvent.change(input, { target: { value: "735.55" } });
    expect(input).toHaveAttribute("aria-invalid", "false");
    expect(screen.getByRole("button", { name: /Pay ₹735\.55/ })).toBeEnabled();
  });

  it("allows students to pay online when checkout is ready", async () => {
    mocks.getPortalPaymentAvailability.mockResolvedValue({
      enabled: true,
      minimumAnnualInstallmentMinor: 0,
    });

    render(<PortalFeeLedgerPage audience="student" />);

    expect(await screen.findByRole("button", { name: /Pay/ })).toBeInTheDocument();
  });

  it("rechecks the same gateway payment after a timeout without opening another checkout", async () => {
    mocks.getPortalPaymentAvailability.mockResolvedValue({
      enabled: true,
      minimumAnnualInstallmentMinor: 0,
    });
    mocks.createPortalRazorpayOrder.mockResolvedValueOnce({ gatewayOrderId: "gateway-1" });
    mocks.openRazorpayCheckout.mockResolvedValueOnce({
      razorpay_payment_id: "payment-1",
      razorpay_order_id: "gateway-1",
      razorpay_signature: "proof",
    });
    mocks.verifyPortalRazorpayPayment
      .mockRejectedValueOnce(new Error("timeout"))
      .mockResolvedValueOnce({ receiptNumber: "receipt-1" });
    render(<PortalFeeLedgerPage audience="parent" />);
    const pay = await screen.findByRole("button", { name: /Pay ₹/ });
    fireEvent.click(pay);
    fireEvent.click(pay);
    expect(await screen.findByText(/Payment verification is pending/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Pay ₹/ })).toBeNull();
    const retry = screen.getByRole("button", { name: "Check payment status" });
    await waitFor(() => expect(retry).toBeEnabled());
    mocks.getPortalFeeLedger.mockResolvedValueOnce({
      ...ledger,
      balance: 0,
      paidAmount: 1500,
      orders: [{ ...ledger.orders[0], balance: 0, paidAmount: 1500, status: "PAID" }],
      payments: [
        {
          receiptNumber: "receipt-1",
          paymentId: "payment-1",
          amount: 1500,
          method: "UPI",
          status: "SUCCESS",
          paidAt: "2027-01-02",
        },
      ],
    });
    fireEvent.click(retry);
    expect(await screen.findByText("receipt-1")).toBeVisible();
    expect(mocks.verifyPortalRazorpayPayment).toHaveBeenCalledTimes(2);
    expect(mocks.verifyPortalRazorpayPayment.mock.calls[0]).toEqual(
      mocks.verifyPortalRazorpayPayment.mock.calls[1],
    );
    expect(mocks.createPortalRazorpayOrder).toHaveBeenCalledTimes(1);
    expect(mocks.openRazorpayCheckout).toHaveBeenCalledTimes(1);
    expect(mocks.recordPortalRazorpayOutcome).not.toHaveBeenCalled();
  });

  it.each(["student", "parent"] as const)(
    "uses a decimal text box for %s installments and sends the exact amount in paise",
    async (audience) => {
      mocks.getPortalPaymentAvailability.mockResolvedValue({
        enabled: true,
        minimumAnnualInstallmentMinor: 50_000,
      });
      mocks.createPortalRazorpayOrder.mockResolvedValue({ gatewayOrderId: "gateway-order-1" });

      render(<PortalFeeLedgerPage audience={audience} />);

      const input = await screen.findByRole("textbox", { name: "Amount to pay (₹)" });
      expect(input).toHaveAttribute("inputmode", "decimal");
      expect(input).toHaveValue("1500.00");
      expect(screen.getByText(/Minimum ₹500\.00/)).toBeInTheDocument();
      fireEvent.change(input, { target: { value: "700.25" } });
      fireEvent.click(screen.getByRole("button", { name: /Pay ₹700\.25/ }));

      await waitFor(() =>
        expect(mocks.createPortalRazorpayOrder).toHaveBeenCalledWith(
          expect.objectContaining({
            allocations: [{ feeOrderId: "fee-order-1", amountMinor: 70_025 }],
          }),
        ),
      );
    },
  );

  it("rejects an annual installment below the institution minimum in the portal UI", async () => {
    mocks.getPortalPaymentAvailability.mockResolvedValue({
      enabled: true,
      minimumAnnualInstallmentMinor: 50_000,
    });

    render(<PortalFeeLedgerPage audience="student" />);

    const input = await screen.findByLabelText("Amount to pay (₹)");
    fireEvent.change(input, { target: { value: "499.99" } });

    expect(screen.getByRole("button", { name: /Pay/ })).toBeDisabled();
    expect(screen.getByRole("alert")).toHaveTextContent(/full balance or an installment/i);
    expect(mocks.createPortalRazorpayOrder).not.toHaveBeenCalled();
  });

  it("keeps exam and other charges fixed at the full outstanding balance", async () => {
    mocks.getPortalPaymentAvailability.mockResolvedValue({
      enabled: true,
      minimumAnnualInstallmentMinor: 50_000,
    });
    mocks.getPortalFeeLedger.mockResolvedValue({
      ...ledger,
      orders: [
        {
          ...ledger.orders[0],
          title: "Grade 5 Examination Fee",
          sourceType: "GENERAL",
          collectionPolicy: "PARTIAL_ALLOWED",
        },
      ],
    });

    render(<PortalFeeLedgerPage audience="parent" />);

    expect(await screen.findByText("Grade 5 Examination Fee")).toBeInTheDocument();
    expect(screen.queryByLabelText("Amount to pay (₹)")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Pay ₹1,500\.00/ })).toBeEnabled();
  });
});
