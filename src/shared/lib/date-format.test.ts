import { describe, expect, it } from "vitest";
import { appDateInput, formatAppDate, formatAppDateTime, formatAppMonth } from "./date-format";

describe("appDateInput", () => {
  it("uses the institution calendar date when UTC is still on the prior day", () => {
    expect(appDateInput(new Date("2026-12-11T20:00:00.000Z"))).toBe("2026-12-12");
  });
});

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

describe("report date and time formatting", () => {
  it("uses India time and a consistent 12-hour clock for timestamps", () => {
    expect(formatAppDateTime("2026-11-29T04:38:00.000Z")).toBe("29 Nov 2026, 10:08 AM");
    expect(formatAppDateTime("invalid timestamp")).toBe("—");
  });

  it("formats year-month keys without timezone shifts", () => {
    expect(formatAppMonth("2026-11")).toBe("November 2026");
    expect(formatAppMonth("invalid")).toBe("—");
  });
});
