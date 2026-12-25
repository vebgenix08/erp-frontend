import { describe, it, expect } from "vitest";
import type { ExaminationPaper } from "./examinations.types";
import { assembleHallTickets } from "./hall-tickets";

const paper = (id: string, examDate: string): ExaminationPaper => ({
  id,
  examDate,
  subjectOfferingId: id,
  subjectName: id,
  startTime: "09:00",
  durationMinutes: 120,
  maximumMarks: 100,
  passingMarks: 35,
});

const papers = [paper("English", "2027-01-23"), paper("Science", "2027-01-19")];
const first = {
  eventId: "annual",
  status: "ACTIVE" as const,
  programId: "primary",
  classId: "grade-1",
  studentId: "1",
  id: "a",
  studentName: "Devika Rao",
  registrationNumber: "R1",
  paperIds: ["English", "Science"],
};
const second = {
  ...first,
  id: "b",
  studentId: "2",
  registrationNumber: "R2",
  studentName: "Manish Rao",
  paperIds: ["Science"],
};
describe("hall tickets", () => {
  it("prints registered papers in chronological order and scopes a single paper", () => {
    expect(
      assembleHallTickets("annual", papers, [first, second]).map((t) =>
        t.sittings.map((p) => p.id),
      ),
    ).toEqual([["Science", "English"], ["Science"]]);
    expect(
      assembleHallTickets("annual", papers, [first, second], "English").map((t) => t.candidate.id),
    ).toEqual(["a"]);
  });
  it("rejects duplicate and out of scope candidates and missing papers", () => {
    for (const candidate of [
      first,
      { ...second, studentId: first.studentId },
      { ...second, eventId: "other" },
      { ...second, paperIds: [] },
      { ...second, paperIds: ["other"] },
      { ...second, status: "WITHDRAWN" as const },
    ])
      expect(() => assembleHallTickets("annual", papers, [first, candidate])).toThrow();
  });
});
