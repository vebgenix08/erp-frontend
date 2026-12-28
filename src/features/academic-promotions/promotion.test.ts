import { describe, it, expect, vi } from "vitest";
import { nextYear, yearLabel, feeSummary, roster, placementFee, type Charge } from "./promotion";
import { isNextClass } from "./study-level";
import { graphqlClient } from "../../shared/api/graphql-client";
import type { AcademicYear } from "../tenant-settings/model/settings.types";
import type { AcademicClass } from "../academic-structure/model/academic-structure.types";
import type { FeeConfiguration } from "../finance/model/fee-configuration.types";
vi.mock("../../shared/api/graphql-client", () => ({ graphqlClient: vi.fn() }));
const year = (start: number, status = "ACTIVE") =>
  ({
    id: String(start),
    name: "Academic Year " + start + "-" + (start + 1),
    startDate: start + "-06-01",
    endDate: start + 1 + "-05-31",
    status,
  }) as AcademicYear;
describe("Academic promotion", () => {
  it("uses a consecutive year only, allowing draft placements and refusing closed years", () => {
    expect(nextYear([year(2028), year(2027, "DRAFT")], year(2026))?.id).toBe("2027");
    expect(yearLabel(year(2026))).toBe("2026-27");
    expect(nextYear([year(2027, "CLOSED"), year(2028)], year(2026))).toBeUndefined();
    expect(nextYear([year(2028)], year(2026))).toBeUndefined();
  });
  it("recognizes school and PU transitions while keeping non-standard changes explicit", () => {
    expect(isNextClass("LKG", "UKG")).toBe(true);
    expect(isNextClass("Grade 2", "Class 3")).toBe(true);
    expect(isNextClass("Class 10", "I PU")).toBe(true);
    expect(isNextClass("1st Year", "2nd Year")).toBe(true);
    expect(isNextClass("Class 1", "Class 5")).toBe(false);
    expect(isNextClass("Semester 1", "Semester 2")).toBe(false);
  });
  it("handles section-specific mappings and identifies a missing or ambiguous destination", () => {
    const target = { id: "c", programId: "p" } as AcademicClass;
    const general = {
      status: "ACTIVE",
      target: { classId: "c" },
      scheduleId: "a",
      structureId: "first",
    };
    const special = { ...general, target: { classId: "c", sectionId: "b" }, structureId: "second" };
    const config = {
      mappings: [general, special],
      structures: [
        { status: "ACTIVE", id: "first", totalAmountMinor: 2 },
        { status: "ACTIVE", id: "second", totalAmountMinor: 3 },
      ],
      schedules: [{ id: "a", status: "ACTIVE" }],
    } as unknown as FeeConfiguration;
    expect(placementFee(config, target, "")).toBe(2);
    expect(placementFee(config, target, "b")).toBe(3);
    config.mappings[0]!.status = "INACTIVE";
    expect(placementFee(config, target, "")).toBeNull();
    config.mappings.push(config.mappings[1]!);
    expect(placementFee(config, target, "b")).toBeNull();
  });
  it("keeps the annual amount separate from additional charges", () => {
    expect(
      feeSummary([
        { studentId: "s", paidMinor: 5, balanceMinor: 20, totalMinor: 25, sourceType: "ANNUAL" },
        { studentId: "s", paidMinor: 0, balanceMinor: 4, sourceType: "GENERAL" },
      ] as Charge[]).get("s"),
    ).toEqual({ paid: 5, due: 24, annual: 25 });
  });
  it("keeps transfer credits separate from new payments", () => {
    const result = feeSummary([
      {
        studentId: "s",
        paidMinor: 5000,
        transferCreditMinor: 10000,
        balanceMinor: 16000,
        totalMinor: 31000,
        sourceType: "ANNUAL",
      },
    ] as Charge[]);
    expect(result.get("s")).toEqual({ paid: 5000, credit: 10000, due: 16000, annual: 31000 });
  });
  it("reads beyond 100 students and deduplicates overlapping pages", async () => {
    const query = vi.mocked(graphqlClient);
    query
      .mockResolvedValueOnce({
        studentPage: { items: Array.from({ length: 100 }, (_, id) => ({ id })), totalPages: 2 },
      })
      .mockResolvedValueOnce({ studentPage: { items: [{ id: 99 }, { id: 100 }], totalPages: 2 } });
    expect(await roster("north", "2026", "one")).toHaveLength(101);
  });
});
