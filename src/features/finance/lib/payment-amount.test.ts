import { describe, expect, it } from "vitest";
import {
  constrainPaymentAmountInput,
  isPaymentAmountAllowed,
  parsePaymentAmountMinor,
} from "./payment-amount";

describe("fee payment amount limits", () => {
  it("parses plain decimal rupees, including a zero minimum, into whole paise", () => {
    expect(parsePaymentAmountMinor("0")).toBe(0);
    expect(parsePaymentAmountMinor(" 5000.25 ")).toBe(500025);
    expect(parsePaymentAmountMinor("1.1")).toBe(110);
    expect(parsePaymentAmountMinor("0.29")).toBe(29);
    for (const text of [
      "",
      ".",
      "1.000",
      "-1",
      "5e3",
      "0x10",
      "5,000",
      "2 000",
      "9007199254740992",
    ]) {
      expect(parsePaymentAmountMinor(text)).toBeNull();
    }
  });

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
