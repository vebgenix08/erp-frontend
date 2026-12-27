import { describe, expect, it } from "vitest";
import {
  directoryPageNumbers,
  degreeFilters,
  normalizeStudentSort,
  normalizeStudentStatus,
} from "./student-directory";

describe("student directory state", () => {
  it("keeps all intake options while limiting semester and class choices to the selected intake", () => {
    const degrees = [
      { batchId: "a", batchName: "2025-2029", classId: "maths", semesterNumber: 3, studyYear: 2 },
      { batchId: "b", batchName: "2026-2030", classId: "physics", semesterNumber: 1, studyYear: 1 },
    ];
    const filters = degreeFilters(degrees, "a", "3", new Map());
    expect(filters.batches.map((b) => b.label)).toEqual(["2025-2029", "2026-2030"]);
    expect(filters.semesters.map((s) => s.label)).toEqual(["Semester 3"]);
    expect([...filters.classIds]).toEqual(["maths"]);
    expect(degreeFilters([], "", "", new Map()).batches).toHaveLength(0);
  });
  it("rejects unsupported status and sort query values", () => {
    expect(normalizeStudentStatus("ACTIVE")).toBe("ACTIVE");
    expect(normalizeStudentStatus("DELETED")).toBe("");
    expect(normalizeStudentSort("admissionNumber")).toBe("name");
    expect(normalizeStudentSort("rollNumber")).toBe("name");
  });

  it("keeps the pagination window around the current page", () => {
    expect(directoryPageNumbers(1, 12)).toEqual([1, 2, 3, 4, 5]);
    expect(directoryPageNumbers(7, 12)).toEqual([5, 6, 7, 8, 9]);
    expect(directoryPageNumbers(12, 12)).toEqual([8, 9, 10, 11, 12]);
    expect(directoryPageNumbers(1, 2)).toEqual([1, 2]);
  });
});
