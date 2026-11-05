import { describe, expect, it } from "vitest";
import { formatFinanceDate } from "./finance-date";

describe("formatFinanceDate", () => {
  it("shows the India-local date without a time", () => {
    const formatted = formatFinanceDate("2026-10-13T07:28:00.000Z");

    expect(formatted).toBe("13 Oct 2026");
    expect(formatted).not.toMatch(/\b\d{1,2}:\d{2}\b/);
  });
});
