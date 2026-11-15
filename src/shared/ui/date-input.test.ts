import { describe, expect, it } from "vitest";
import { formatDateInputValue, parseDateInputValue } from "./date-input";

describe("date input format", () => {
  it("shows ISO dates as day/month/year", () => {
    expect(formatDateInputValue("2026-11-15")).toBe("15/11/2026");
  });

  it("parses valid day-first dates", () => {
    expect(parseDateInputValue("15/11/2026")).toBe("2026-11-15");
    expect(parseDateInputValue("15-11-2026")).toBe("2026-11-15");
  });

  it("rejects impossible or ambiguous dates", () => {
    expect(parseDateInputValue("31/02/2026")).toBeNull();
    expect(parseDateInputValue("2/3/2026")).toBeNull();
  });
});
