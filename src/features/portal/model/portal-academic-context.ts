import { levelName } from "../../academic-promotions/study-level";
import type { PortalStudentSummary } from "./portal.types";

export type PortalAcademicUnitType = NonNullable<PortalStudentSummary["academicUnitType"]>;

export interface PortalAcademicPresentation {
  unitType: PortalAcademicUnitType;
  unitLabel: string;
  levelLabel: string;
  levelFieldLabel: string;
  programLabel: string;
  sectionLabel: string;
  timetableLabel: string;
  resultsLabel: string;
  resourcesLabel: string;
  groupLabel: string;
}

const PORTAL_SECTION_PREFIX = /^(?:section|class\s+group|group|batch)\s*[-:]?\s*/i;

function inferUnitType(student: PortalStudentSummary): PortalAcademicUnitType {
  if (student.academicUnitType) return student.academicUnitType;
  const details = `${student.academicUnitName ?? ""} ${student.programName ?? ""} ${student.className ?? ""}`;
  if (/\b(pre[- ]?university|p\.?u\.?c?\.?|pu college)\b/i.test(details)) return "PU";
  if (/\bdiploma\b/i.test(details)) return "DIPLOMA";
  if (/\b(school|grade|standard|class\s*\d|primary|secondary)\b/i.test(details)) return "SCHOOL";
  if (
    /\b(degree|bachelor|master|semester|undergraduate|postgraduate|b\.?com|b\.?sc|bca|bba|mca|mba)\b/i.test(
      details,
    )
  )
    return "DEGREE";
  return "OTHER";
}

export function normalizePortalSectionName(sectionName?: string | null) {
  const value = sectionName?.trim();
  if (!value) return undefined;
  const normalized = value.replace(PORTAL_SECTION_PREFIX, "").trim();
  return normalized || value;
}

export function formatPortalSectionLabel(label: string, sectionName?: string | null) {
  const normalized = normalizePortalSectionName(sectionName);
  return normalized ? `${label} ${normalized}` : undefined;
}

export function getPortalAcademicPresentation(
  student: PortalStudentSummary,
): PortalAcademicPresentation {
  const unitType = inferUnitType(student);
  switch (unitType) {
    case "SCHOOL":
      return {
        unitType,
        unitLabel: student.academicUnitName || "School",
        levelLabel: student.className || "Class not assigned",
        levelFieldLabel: "Class / grade",
        programLabel: "School programme",
        sectionLabel: "Section",
        timetableLabel: "Class timetable",
        resultsLabel: "Exams & results",
        resourcesLabel: "Learning resources",
        groupLabel: [student.className, formatPortalSectionLabel("Section", student.sectionName)]
          .filter(Boolean)
          .join(" · "),
      };
    case "PU":
      return {
        unitType,
        unitLabel: student.academicUnitName || "Pre-university",
        levelLabel:
          levelName("PU", student.className ?? "") ?? (student.className || "PU year not assigned"),
        levelFieldLabel: "PU year / class",
        programLabel: /^(pre[- ]?university( college)?|pu(c| college)?)$/i.test(
          student.programName?.trim() ?? "",
        )
          ? "Programme"
          : "Stream",
        sectionLabel: "Class group",
        timetableLabel: "College timetable",
        resultsLabel: "Tests & results",
        resourcesLabel: "Study materials",
        groupLabel: [
          student.programName,
          levelName("PU", student.className ?? "") ?? student.className,
          formatPortalSectionLabel("Class group", student.sectionName),
        ]
          .filter(Boolean)
          .join(" · "),
      };
    case "DEGREE":
      if (student.degree) {
        const term = student.degree;
        return {
          unitType,
          unitLabel: student.academicUnitName || "Degree college",
          levelLabel: "Semester " + term.semesterNumber,
          levelFieldLabel: "Teaching class",
          programLabel: "Programme",
          sectionLabel: "Section",
          timetableLabel: "Course timetable",
          resultsLabel: "Examinations & grades",
          resourcesLabel: "Course resources",
          groupLabel: [
            student.programName,
            "Batch " + term.batchName,
            "Year " + term.studyYear,
            "Semester " + term.semesterNumber,
            formatPortalSectionLabel("Section", student.sectionName),
          ]
            .filter(Boolean)
            .join(" · "),
        };
      }
      return {
        unitType,
        unitLabel: student.academicUnitName || "Degree college",
        levelLabel: student.className || "Term not assigned",
        levelFieldLabel: "Semester / year",
        programLabel: "Programme",
        sectionLabel: "Section / batch",
        timetableLabel: "Course timetable",
        resultsLabel: "Examinations & grades",
        resourcesLabel: "Course resources",
        groupLabel: [
          student.programName,
          student.className,
          formatPortalSectionLabel("Section / batch", student.sectionName),
        ]
          .filter(Boolean)
          .join(" · "),
      };
    case "DIPLOMA":
      return {
        unitType,
        unitLabel: student.academicUnitName || "Diploma college",
        levelLabel: student.className || "Term not assigned",
        levelFieldLabel: "Semester / year",
        programLabel: "Diploma programme",
        sectionLabel: "Section / batch",
        timetableLabel: "Course timetable",
        resultsLabel: "Examinations & grades",
        resourcesLabel: "Course resources",
        groupLabel: [
          student.programName,
          student.className,
          formatPortalSectionLabel("Section / batch", student.sectionName),
        ]
          .filter(Boolean)
          .join(" · "),
      };
    default:
      return {
        unitType,
        unitLabel: student.academicUnitName || "Academic programme",
        levelLabel: student.className || "Current level not assigned",
        levelFieldLabel: "Current level",
        programLabel: "Programme",
        sectionLabel: "Section / group",
        timetableLabel: "Timetable",
        resultsLabel: "Assessments & results",
        resourcesLabel: "Learning resources",
        groupLabel: [
          student.programName,
          student.className,
          formatPortalSectionLabel("Section / group", student.sectionName),
        ]
          .filter(Boolean)
          .join(" · "),
      };
  }
}

export function getPortalAcademicPath(student: PortalStudentSummary) {
  const academic = getPortalAcademicPresentation(student);
  return academic.groupLabel || academic.levelLabel;
}
