import { describe, expect, it } from "vitest";
import type { PortalStudentSummary } from "./portal.types";
import {
  getPortalAcademicPresentation,
  normalizePortalSectionName,
} from "./portal-academic-context";

const student = (values: Partial<PortalStudentSummary> = {}): PortalStudentSummary => ({
  studentId: "student-1",
  registrationNumber: "REG-1",
  fullName: "Learner",
  attendance: {
    held: 0,
    attended: 0,
    absent: 0,
    percentage: null,
    bySubject: [],
    recentSessions: [],
  },
  timetable: [],
  examinations: [],
  results: [],
  learningResources: [],
  notices: [],
  ...values,
});

describe("portal academic presentation", () => {
  it("uses school grade and section language", () => {
    const academic = getPortalAcademicPresentation(
      student({
        academicUnitType: "SCHOOL",
        className: "Grade 5",
        sectionName: "B",
      }),
    );

    expect(academic.timetableLabel).toBe("Class timetable");
    expect(academic.levelFieldLabel).toBe("Class / grade");
    expect(academic.groupLabel).toBe("Grade 5 · Section B");
  });

  it("does not repeat section prefixes from stored values", () => {
    const academic = getPortalAcademicPresentation(
      student({
        academicUnitType: "SCHOOL",
        className: "Class 1",
        sectionName: "Section A",
      }),
    );

    expect(academic.groupLabel).toBe("Class 1 · Section A");
    expect(normalizePortalSectionName("Section A")).toBe("A");
    expect(normalizePortalSectionName("A")).toBe("A");
  });

  it("uses PU stream and year language", () => {
    const academic = getPortalAcademicPresentation(
      student({
        academicUnitType: "PU",
        programName: "PCMB",
        className: "1st PUC",
      }),
    );

    expect(academic.programLabel).toBe("Stream");
    expect(academic.resultsLabel).toBe("Tests & results");
    expect(academic.groupLabel).toBe("PCMB · 1st PUC");
  });

  it("uses degree programme and semester language", () => {
    const academic = getPortalAcademicPresentation(
      student({
        academicUnitType: "DEGREE",
        programName: "Bachelor of Commerce",
        className: "Semester 3",
      }),
    );

    expect(academic.programLabel).toBe("Programme");
    expect(academic.levelFieldLabel).toBe("Semester / year");
    expect(academic.timetableLabel).toBe("Course timetable");
  });

  it("uses diploma programme and term language", () => {
    const academic = getPortalAcademicPresentation(
      student({ academicUnitType: "DIPLOMA", className: "Term 2" }),
    );

    expect(academic.unitLabel).toBe("Diploma college");
    expect(academic.resultsLabel).toBe("Examinations & grades");
  });
});
