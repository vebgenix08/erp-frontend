import { describe, expect, it } from "vitest";
import {
  currentPaymentTimeInput,
  paymentDateRangeForPreset,
  paymentDateToIso,
  todayForPaymentInput,
} from "./payment-date";

describe("payment date", () => {
  it("uses the institution's India-local date for the collection default", () => {
    expect(todayForPaymentInput(new Date("2026-10-11T20:00:00.000Z"))).toBe("2026-10-12");
  });

  it("converts a selected date to midnight in India without shifting the receipt date", () => {
    const value = paymentDateToIso("2026-10-12", "10:38 AM");
    expect(value).toBe("2026-10-12T05:08:00.000Z");
    expect(todayForPaymentInput(new Date(value))).toBe("2026-10-12");
  });

  it("rejects malformed or impossible dates", () => {
    expect(() => paymentDateToIso("2026-02-30", "10:38 AM")).toThrow(
      "Choose a valid payment date.",
    );
    expect(() => paymentDateToIso("12-10-2026", "10:38 AM")).toThrow(
      "Choose a valid payment date.",
    );
    expect(() => paymentDateToIso("2026-10-12", "13:38 PM")).toThrow(
      "Enter payment time as HH:MM AM/PM.",
    );
  });

  it("formats the local collection time in 12-hour IST notation", () => {
    expect(currentPaymentTimeInput(new Date("2026-10-12T05:08:00.000Z"))).toBe("10:38 AM");
    expect(currentPaymentTimeInput(new Date("2026-10-12T18:08:00.000Z"))).toBe("11:38 PM");
  });

  it("builds India-local preset ranges across month and year boundaries", () => {
    const instant = new Date("2026-01-01T01:00:00.000Z");
    expect(paymentDateRangeForPreset("TODAY", instant)).toEqual({
      from: "2026-01-01",
      to: "2026-01-01",
    });
    expect(paymentDateRangeForPreset("THIS_MONTH", instant)).toEqual({
      from: "2026-01-01",
      to: "2026-01-31",
    });
    expect(paymentDateRangeForPreset("LAST_MONTH", instant)).toEqual({
      from: "2025-12-01",
      to: "2025-12-31",
    });
    expect(paymentDateRangeForPreset("CUSTOM", instant)).toEqual({ from: "", to: "" });
  });
});
