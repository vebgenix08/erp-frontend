import { describe, expect, it } from "vitest";
import { planYearCopy } from "./year-copy";
import type { FeeConfiguration } from "./fee-configuration.types";
const base = {
  feeHeads: [{ id: "head", status: "ACTIVE" }],
  schedules: [
    {
      id: "sc",
      name: "Annual 2026-27",
      status: "ACTIVE",
      pattern: "ANNUAL",
      collectionPolicy: "PARTIAL_ALLOWED",
    },
  ],
  structures: [
    {
      id: "st",
      name: "Class 2 2026-27",
      status: "ACTIVE",
      components: [{ feeHeadId: "head", amountMinor: 250000, allocationPriority: 1 }],
    },
  ],
  mappings: [
    {
      id: "map",
      status: "ACTIVE",
      target: { classId: "c", sectionId: "s" },
      scheduleId: "sc",
      structureId: "st",
    },
  ],
} as FeeConfiguration;
const empty = { feeHeads: base.feeHeads, schedules: [], structures: [], mappings: [] };
const existing = {
  ...base,
  schedules: [{ ...base.schedules[0]!, name: "Annual Fee Schedule 2027-28" }],
  structures: [{ ...base.structures[0]!, name: "Class 2 2027-28" }],
};
const plan = (target: FeeConfiguration, from = base, section = "s") =>
  planYearCopy(
    from,
    target,
    "2026-27",
    "2027-28",
    [{ id: "c", name: "Class 2", programId: "p" }],
    [{ classId: "c", id: section, name: "B" }],
  );
describe("Fee year setup", () => {
  it("creates a reviewed new year using the same heads and separate schedule", () => {
    const result = plan(empty);
    expect(result.counts).toEqual([1, 1, 1]);
    expect(result.issues).toEqual([]);
    expect(result.schedules[0]?.name).toBe("Annual Fee Schedule 2027-28");
    expect(result.structures[0]?.name).toBe("Class 2 2027-28");
  });
  it("can resume halfway and rerun without duplicating charges", () => {
    expect(plan({ ...existing, mappings: [] }).counts).toEqual([0, 0, 1]);
    expect(plan(existing)).toMatchObject({ issues: [], hasNew: false });
  });
  it("blocks inactive heads, missing sections, conflicting amounts or policies and duplicate mappings", () => {
    expect(plan({ ...empty, feeHeads: [] }).issues.length).toBeGreaterThan(0);
    expect(plan(empty, base, "moved").issues.length).toBeGreaterThan(0);
    expect(
      plan({ ...existing, structures: [{ ...existing.structures[0]!, components: [] }] }).issues
        .length,
    ).toBeGreaterThan(0);
    expect(
      plan({
        ...existing,
        schedules: [{ ...existing.schedules[0]!, collectionPolicy: "FULL_ONLY" }],
      }).issues.length,
    ).toBeGreaterThan(0);
    expect(
      plan(empty, { ...base, mappings: [...base.mappings, ...base.mappings] }).issues.length,
    ).toBeGreaterThan(0);
  });
});
