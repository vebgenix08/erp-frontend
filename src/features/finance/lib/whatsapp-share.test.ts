import { describe, expect, it } from "vitest";
import {
  buildFeeReminderMessage,
  buildPaymentReceiptMessage,
  buildWhatsAppUrl,
  normalizeWhatsAppPhone,
} from "./whatsapp-share";

describe("WhatsApp finance messages", () => {
  it("normalizes Indian local numbers and preserves international numbers", () => {
    expect(normalizeWhatsAppPhone("98765 43210")).toBe("919876543210");
    expect(normalizeWhatsAppPhone("09876543210")).toBe("919876543210");
    expect(normalizeWhatsAppPhone("+91 98765-43210")).toBe("919876543210");
    expect(normalizeWhatsAppPhone("+1 (415) 555-0100")).toBe("14155550100");
    expect(normalizeWhatsAppPhone("1234")).toBeNull();
  });

  it("creates an encoded direct-chat URL with the editable message", () => {
    const url = new URL(buildWhatsAppUrl("919876543210", "Respected Parent,\nBalance due ₹250.00"));
    expect(url.origin + url.pathname).toBe("https://wa.me/919876543210");
    expect(url.searchParams.get("text")).toBe("Respected Parent,\nBalance due ₹250.00");
  });

  it("includes the fee-order totals in a reminder", () => {
    const message = buildFeeReminderMessage({
      recipientName: "Asha Rao",
      studentName: "Riya Rao",
      campusName: "Wisdom Wings",
      feeName: "Grade 5 Annual Fee",
      className: "Grade 5 · A",
      orderNumber: "FEE/26-27/000123",
      totalMinor: 100_000,
      paidMinor: 25_000,
      balanceMinor: 75_000,
    });

    expect(message).toContain("Respected Asha Rao,");
    expect(message).toContain("Balance due: ₹750.00");
    expect(message).toContain("Fee order: FEE/26-27/000123");
    expect(message).toContain("Wisdom Wings");
  });

  it("creates a receipt confirmation with amount, date, and method", () => {
    const message = buildPaymentReceiptMessage({
      recipientName: "Asha Rao",
      studentName: "Riya Rao",
      campusName: "Wisdom Wings",
      receiptNumber: "RCP/26-27/000123",
      amountMinor: 25_000,
      paidDate: "05 Dec 2026",
      method: "UPI",
    });

    expect(message).toContain("Receipt: RCP/26-27/000123");
    expect(message).toContain("Amount: ₹250.00");
    expect(message).toContain("Paid on: 05 Dec 2026");
    expect(message).toContain("Method: UPI");
  });
});
