import { describe, expect, it } from "vitest";
import { formatExamDate, formatExamDateRange, formatExamDateTime } from "./date-format";

describe("examination date formatting", () => {
  it("formats date-only values without changing the calendar day", () => {
    expect(formatExamDate("2026-12-02")).toBe("2 Dec 2026");
  });

  it("formats same-day and multi-day schedules clearly", () => {
    expect(formatExamDateRange("2026-12-02", "2026-12-02")).toBe("2 Dec 2026");
    expect(formatExamDateRange("2026-12-02", "2026-12-03")).toBe("2 Dec 2026 – 3 Dec 2026");
  });

  it("preserves values that are not ISO date-only strings", () => {
    expect(formatExamDate("schedule pending")).toBe("schedule pending");
    expect(formatExamDate("2026-02-30")).toBe("2026-02-30");
  });

  it("formats timestamps in India time with a 12-hour clock", () => {
    expect(formatExamDateTime("2026-11-29T04:38:00.000Z")).toBe("29 Nov 2026, 10:08 AM");
    expect(formatExamDateTime("2026-11-29T18:45:00.000Z")).toBe("30 Nov 2026, 12:15 AM");
    expect(formatExamDateTime("invalid timestamp")).toBe("—");
  });
});
