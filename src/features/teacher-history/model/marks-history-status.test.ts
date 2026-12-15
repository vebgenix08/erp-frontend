import { describe, expect, it } from "vitest";
import { marksHistoryStatusLabel, marksHistoryStatusTone } from "./marks-history-status";

describe("marks history statuses", () => {
  it.each([
    ["DRAFT", "Draft", "neutral"],
    ["SUBMITTED", "Submitted", "warning"],
    ["CHANGES_REQUESTED", "Changes requested", "danger"],
    ["APPROVED", "Approved", "success"],
    ["LOCKED", "Locked", "success"],
  ] as const)("formats %s as %s", (status, label, tone) => {
    expect(marksHistoryStatusLabel(status)).toBe(label);
    expect(marksHistoryStatusTone(status)).toBe(tone);
  });
});
