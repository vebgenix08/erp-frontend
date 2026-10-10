import { describe, expect, it } from "vitest";
import { constrainPaymentAmountInput, isPaymentAmountAllowed } from "./payment-amount";

describe("fee payment amount limits", () => {
  it("keeps partial and exact-balance amounts", () => {
    expect(constrainPaymentAmountInput("75.50", 10_000)).toEqual({
      value: "75.50",
      capped: false,
    });
    expect(constrainPaymentAmountInput("100.00", 10_000)).toEqual({
      value: "100.00",
      capped: false,
    });
  });

  it("caps an amount above the outstanding balance", () => {
    expect(constrainPaymentAmountInput("100.01", 10_000)).toEqual({
      value: "100.00",
      capped: true,
    });
  });

  it("rejects invalid precision, zero, and partial full-only payments", () => {
    expect(constrainPaymentAmountInput("10.001", 10_000)).toBeNull();
    expect(isPaymentAmountAllowed("0", 10_000, false)).toBe(false);
    expect(isPaymentAmountAllowed("50", 10_000, true)).toBe(false);
    expect(isPaymentAmountAllowed("100", 10_000, true)).toBe(true);
  });
});
