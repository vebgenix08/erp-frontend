import { describe, expect, it } from "vitest";
import { paymentDateToIso, todayForPaymentInput } from "./payment-date";

describe("payment date", () => {
  it("uses the institution's India-local date for the collection default", () => {
    expect(todayForPaymentInput(new Date("2026-10-11T20:00:00.000Z"))).toBe("2026-10-12");
  });

  it("converts a selected date to midnight in India without shifting the receipt date", () => {
    const value = paymentDateToIso("2026-10-12");
    expect(value).toBe("2026-10-11T18:30:00.000Z");
    expect(todayForPaymentInput(new Date(value))).toBe("2026-10-12");
  });

  it("rejects malformed or impossible dates", () => {
    expect(() => paymentDateToIso("2026-02-30")).toThrow("Choose a valid payment date.");
    expect(() => paymentDateToIso("12-10-2026")).toThrow("Choose a valid payment date.");
  });
});
