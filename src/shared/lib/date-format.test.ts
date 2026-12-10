import { describe, expect, it } from "vitest";
import { formatAppDate } from "./date-format";

describe("formatAppDate", () => {
  it("formats dates in India time without showing the clock", () => {
    const formatted = formatAppDate("2026-10-28T20:00:00.000Z");

    expect(formatted).toBe("29 Oct 2026");
    expect(formatted).not.toMatch(/\b\d{1,2}:\d{2}\b/);
  });

  it("returns a safe placeholder for missing or invalid dates", () => {
    expect(formatAppDate()).toBe("—");
    expect(formatAppDate("not-a-date")).toBe("—");
  });
});
