import type { StudentPage } from "../api/students.api";
import type {
  AcademicClass,
  Section,
} from "../../academic-structure/model/academic-structure.types";
import type { Student } from "./student.types";

const statuses = new Set<Student["status"]>(["ACTIVE", "INACTIVE", "GRADUATED", "TRANSFERRED"]);
const sortFields = new Set<StudentPage["sortBy"]>(["name", "registrationNumber", "createdAt"]);

export function normalizeStudentStatus(value: string | null): Student["status"] | "" {
  return value && statuses.has(value as Student["status"]) ? (value as Student["status"]) : "";
}

export function normalizeStudentSort(value: string | null): StudentPage["sortBy"] {
  return value && sortFields.has(value as StudentPage["sortBy"])
    ? (value as StudentPage["sortBy"])
    : "name";
}

export function directoryPageNumbers(page: number, totalPages: number, windowSize = 5): number[] {
  const safeTotal = Math.max(1, totalPages);
  const safePage = Math.min(Math.max(1, page), safeTotal);
  const start = Math.max(
    1,
    Math.min(safePage - Math.floor(windowSize / 2), safeTotal - windowSize + 1),
  );
  const end = Math.min(safeTotal, start + windowSize - 1);
  return Array.from({ length: end - start + 1 }, (_, index) => start + index);
}

export interface StudentSectionGroup {
  id: string;
  name: string;
  students: Student[];
}

export interface StudentClassGroup {
  id: string;
  name: string;
  students: Student[];
  sections: StudentSectionGroup[];
}

export function shouldGroupStudentDirectory(classId: string, sectionId: string): boolean {
  return !classId && !sectionId;
}

export function groupStudentsByClassAndSection(
  students: Student[],
  classes: AcademicClass[],
  sections: Section[],
): StudentClassGroup[] {
  const classById = new Map(classes.map((item) => [item.id, item]));
  const sectionById = new Map(sections.map((item) => [item.id, item]));
  const classOrder = new Map(classes.map((item, index) => [item.id, index]));
  const sectionOrder = new Map(sections.map((item, index) => [item.id, index]));
  const grouped = new Map<string, Map<string, Student[]>>();

  for (const student of students) {
    const classId = student.enrollment?.classId || "__unassigned__";
    const sectionId = student.enrollment?.sectionId || "__unassigned__";
    const bySection = grouped.get(classId) ?? new Map<string, Student[]>();
    const sectionStudents = bySection.get(sectionId) ?? [];
    sectionStudents.push(student);
    bySection.set(sectionId, sectionStudents);
    grouped.set(classId, bySection);
  }

  return [...grouped.entries()]
    .sort(([leftId], [rightId]) => {
      const leftOrder = classOrder.get(leftId) ?? Number.MAX_SAFE_INTEGER;
      const rightOrder = classOrder.get(rightId) ?? Number.MAX_SAFE_INTEGER;
      return leftOrder - rightOrder || leftId.localeCompare(rightId);
    })
    .map(([classId, bySection]) => {
      const sectionsForClass = [...bySection.entries()]
        .sort(([leftId], [rightId]) => {
          const leftOrder = sectionOrder.get(leftId) ?? Number.MAX_SAFE_INTEGER;
          const rightOrder = sectionOrder.get(rightId) ?? Number.MAX_SAFE_INTEGER;
          return leftOrder - rightOrder || leftId.localeCompare(rightId);
        })
        .map(([sectionId, sectionStudents]) => ({
          id: sectionId,
          name:
            sectionId === "__unassigned__"
              ? "Section not assigned"
              : ((sectionById.get(sectionId)?.classId === classId
                  ? sectionById.get(sectionId)?.name
                  : undefined) ?? "Section unavailable"),
          students: [...sectionStudents].sort((left, right) => left.name.localeCompare(right.name)),
        }));

      return {
        id: classId,
        name:
          classId === "__unassigned__"
            ? "Class not assigned"
            : (classById.get(classId)?.name ?? "Class unavailable"),
        students: sectionsForClass.flatMap((section) => section.students),
        sections: sectionsForClass,
      };
    });
}
