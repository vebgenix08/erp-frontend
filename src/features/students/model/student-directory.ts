import type { StudentPage } from "../api/students.api";
import type { DegreeOption, Student } from "./student.types";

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

export function degreeFilters(
  terms: DegreeOption[],
  batchId: string,
  semester: string,
  classes: Map<string, string>,
) {
  const batches = new Map<string, string>();
  const semesters = new Set<number>();
  const classIds = new Set<string>();
  for (const t of terms) {
    batches.set(t.batchId, t.batchName);
    if (batchId && t.batchId !== batchId) continue;
    semesters.add(t.semesterNumber);
    if (!semester || String(t.semesterNumber) === semester) classIds.add(t.classId);
  }
  return {
    batches: [...batches].map(([value, name]) => {
      const duplicate = [...batches.values()].filter((v) => v === name).length > 1;
      const current = terms.find((t) => t.batchId === value);
      const label = duplicate && current && classes.get(current.classId);
      return { value, label: label ? name + " / " + label : name };
    }),
    semesters: [...semesters]
      .sort((a, b) => a - b)
      .map((n) => ({ value: String(n), label: "Semester " + n })),
    classIds,
  };
}
