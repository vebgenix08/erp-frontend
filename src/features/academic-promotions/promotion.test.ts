import { describe, it, expect, vi } from "vitest";
import {
  feesThrough,
  planSections,
  destinationSizes,
  countSections,
  sameSizes,
  studentCharges,
  nextYear,
  yearLabel,
  feeSummary,
  roster,
  placementFee,
  type Charge,
} from "./promotion";
import { isNextClass, levelName } from "./study-level";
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

describe("Placement decisions", () => {
  const students = ["a", "b", "c", "d"].map((id) => ({
    id,
    name: id,
    enrollment: { id, sectionId: "old" },
  }));
  const from = [{ id: "old", name: "Section A" }],
    to = [
      { id: "b", name: "B" },
      { id: "a", name: "A" },
    ];
  it("matches old section names and flags missing or ambiguous matches", () => {
    expect([...planSections(students, from, to, "same", []).allocated.values()]).toEqual([
      "a",
      "a",
      "a",
      "a",
    ]);
    expect(planSections(students, from, to.slice(0, 1), "same", ["d"]).missing).toEqual([
      "a",
      "b",
      "c",
    ]);
    expect(planSections(students, from, [...to, ...to], "same", []).missing).toHaveLength(4);
  });
  it("leaves repeats unassigned and mixes only the remaining students", () => {
    expect([...planSections(students, from, to, "mixed", ["b"]).allocated.values()]).toEqual([
      "a",
      "",
      "b",
      "a",
    ]);
    expect([...planSections(students, from, to, "b", ["a"]).allocated.values()]).toEqual([
      "",
      "b",
      "b",
      "b",
    ]);
  });
  it("uses school and PU levels without limiting degree names", () => {
    expect(levelName("SCHOOL", "Grade 10")).toBe("Class 10");
    expect(levelName("PU", "1st Year")).toBe("I PUC");
    expect(levelName("SCHOOL", "Class 22")).toBeUndefined();
    expect(levelName("PU", "Grade 4")).toBeUndefined();
    expect(levelName("DEGREE", "BSc Physics")).toBe("BSc Physics");
  });
  it("keeps previous balances and excludes future charges", () => {
    const rows = ["2025", "2026", "2027"].map(
      (academicYearId) =>
        ({ studentId: "a", academicYearId, paidMinor: 50, balanceMinor: 100 }) as Charge,
    );
    expect(feesThrough(rows, [year(2025), year(2026), year(2027)], "2026").get("a")).toMatchObject({
      paid: 100,
      due: 200,
    });
  });
  it("loads fees once per 100 distinct students", async () => {
    const mock = vi.mocked(graphqlClient);
    mock.mockReset();
    mock.mockResolvedValue({ feeOrderPage: { items: [], total: 0 } });
    await studentCharges(["0", ...Array.from({ length: 101 }, (_, i) => String(i))], true);
    expect(mock).toHaveBeenCalledTimes(2);
    expect(mock.mock.calls[1]?.[1]).toMatchObject({
      filter: { studentIds: ["100"], payableOnly: true },
    });
  });
});

describe("Mixing students into existing classes", () => {
  const sections = [
    { id: "b", name: "B" },
    { id: "a", name: "A" },
  ];
  const incoming = (n: number) =>
    Array.from({ length: n }, (_, i) => ({
      id: String(i),
      name: String(i),
      enrollment: { id: String(i) },
    }));
  it("fills the smaller section first and leaves students who repeat out of the mix", () => {
    const counts = new Map([
      ["a", 32],
      ["b", 26],
      ["inactive", 1],
    ]);
    const plan = planSections(incoming(9), [], sections, "mixed", ["1"], counts);
    expect([...plan.allocated.values()]).toEqual(["b", "", "b", "b", "b", "b", "b", "a", "b"]);
    expect(plan.sizes.map((s) => [s.existing, s.added])).toEqual([
      [32, 1],
      [26, 7],
    ]);
    expect(counts.get("a")).toBe(32);
  });
  it("does not move existing students when the selected group cannot even out the roster", () => {
    const { sizes } = planSections(incoming(4), [], sections, "mixed", [], new Map([["a", 22]]));
    expect(sizes.map((s) => s.added)).toEqual([0, 4]);
  });
  it("breaks ties consistently with three sections for a large intake", () => {
    const plan = planSections(
      incoming(151),
      [],
      [...sections, { id: "c", name: "C" }],
      "mixed",
      [],
      new Map([
        ["a", 4],
        ["c", 2],
      ]),
    );
    expect(plan.sizes.map((s) => s.existing + s.added)).toEqual([53, 52, 52]);
  });
  it("counts only assigned students once and detects changes in active section totals", () => {
    const rows = [
      { id: "1", enrollment: { sectionId: "a" } },
      { id: "2", enrollment: { sectionId: null } },
    ];
    const counts = countSections([...rows, ...rows]);
    expect([...counts]).toEqual([["a", 1]]);
    expect(sameSizes(sections, counts, new Map([["b", 1]]))).toBe(false);
    expect(
      sameSizes(
        sections,
        counts,
        new Map([
          ["a", 1],
          ["b", 0],
          ["inactive", 25],
        ]),
      ),
    ).toBe(true);
  });
  it("reads all pages of the active destination year and class without the source section filter", async () => {
    const mock = vi.mocked(graphqlClient);
    mock.mockReset();
    const students = Array.from({ length: 103 }, (_, id) => ({
      id: String(id),
      enrollment: { sectionId: id < 10 ? "a" : "b" },
    }));
    for (const items of [students.slice(0, 100), students.slice(100)])
      mock.mockResolvedValueOnce({ studentPage: { items, total: 103, totalPages: 2 } });
    expect([...(await destinationSizes("north", "2027", "two"))]).toEqual([
      ["a", 10],
      ["b", 93],
    ]);
    expect(mock.mock.calls[1]?.[1]).toEqual({
      filter: {
        campusId: "north",
        academicYearId: "2027",
        classId: "two",
        status: "ACTIVE",
        sortBy: "name",
        sortDirection: "ASC",
        page: 2,
        pageSize: 100,
      },
    });
    expect(mock.mock.calls[1]?.[3]).toEqual({ bypassCache: true });
  });
  it("rejects incomplete or changing rosters instead of assuming missing students are zero", async () => {
    const mock = vi.mocked(graphqlClient);
    mock.mockReset();
    mock.mockResolvedValueOnce({ studentPage: { items: [], total: 3, totalPages: 1 } });
    await expect(destinationSizes("north", "2027", "two")).rejects.toThrow(/roster changed/);
    mock
      .mockResolvedValueOnce({ studentPage: { items: incoming(1), total: 2, totalPages: 2 } })
      .mockResolvedValueOnce({ studentPage: { items: incoming(1), total: 3, totalPages: 2 } });
    await expect(destinationSizes("north", "2027", "two")).rejects.toThrow(/roster changed/);
  });
});
