import { describe, expect, it } from "vitest";
import type {
  AcademicClass,
  Section,
} from "../../academic-structure/model/academic-structure.types";
import {
  directoryPageNumbers,
  groupStudentsByClassAndSection,
  normalizeStudentSort,
  normalizeStudentStatus,
  shouldGroupStudentDirectory,
} from "./student-directory";
import type { Student } from "./student.types";

const makeStudent = (id: string, name: string, classId: string, sectionId?: string): Student => ({
  id,
  admissionApplicationId: `app-${id}`,
  registrationNumber: `REG-${id}`,
  name,
  phone: "",
  guardian: {},
  status: "ACTIVE",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  enrollment: {
    id: `enrollment-${id}`,
    campusId: "campus-1",
    academicYearId: "year-1",
    programId: "program-1",
    classId,
    ...(sectionId ? { sectionId } : {}),
    status: "ACTIVE",
    enrolledAt: "2026-01-01T00:00:00.000Z",
  },
});

const makeClass = (id: string, name: string): AcademicClass => ({
  id,
  campusId: "campus-1",
  academicUnitId: "unit-1",
  programId: "program-1",
  code: id,
  name,
  status: "ACTIVE",
});

const makeSection = (id: string, name: string, classId: string): Section => ({
  ...makeClass(id, name),
  classId,
});

describe("student directory state", () => {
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

  it("uses a flat list after a class or section filter is selected", () => {
    expect(shouldGroupStudentDirectory("", "")).toBe(true);
    expect(shouldGroupStudentDirectory("class-1", "")).toBe(false);
    expect(shouldGroupStudentDirectory("class-1", "section-a")).toBe(false);
    expect(shouldGroupStudentDirectory("", "section-a")).toBe(false);
  });

  it("groups the current page by class and section with stable class ordering", () => {
    const groups = groupStudentsByClassAndSection(
      [
        makeStudent("3", "Zara", "class-2", "section-b"),
        makeStudent("2", "Maya", "class-1", "section-a"),
        makeStudent("1", "Aarav", "class-1", "section-a"),
      ],
      [makeClass("class-1", "Grade 1"), makeClass("class-2", "Grade 2")],
      [makeSection("section-a", "A", "class-1"), makeSection("section-b", "B", "class-2")],
    );

    expect(groups.map((group) => group.name)).toEqual(["Grade 1", "Grade 2"]);
    expect(groups[0]?.sections[0]?.students.map((student) => student.name)).toEqual([
      "Aarav",
      "Maya",
    ]);
    expect(groups[1]?.sections[0]?.name).toBe("B");
  });

  it("keeps students without placement in an explicit group", () => {
    const groups = groupStudentsByClassAndSection([makeStudent("1", "Aarav", "")], [], []);

    expect(groups[0]?.name).toBe("Class not assigned");
    expect(groups[0]?.sections[0]?.name).toBe("Section not assigned");
  });
});
