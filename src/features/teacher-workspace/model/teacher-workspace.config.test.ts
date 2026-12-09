import { describe, expect, it } from "vitest";
import {
  findTeacherPage,
  getVisibleTeacherNavigation,
  teacherWorkspacePages,
} from "./teacher-workspace.config";
import type { TeacherWorkspaceCapabilities } from "./teacher-workspace.types";
import type { TenantCapabilityCode } from "../../session/model/session.types";

function capabilities(
  input: Partial<{
    hasTeachingAssignments: boolean;
    hasFormalExaminationAccess: boolean;
    responsibilityTypes: string[];
    roleCodes: string[];
    tenantCapabilities: Partial<Record<TenantCapabilityCode, boolean>>;
  }> = {},
): TeacherWorkspaceCapabilities {
  return {
    hasEmployee: true,
    hasTeachingAssignments: input.hasTeachingAssignments ?? false,
    hasFormalExaminationAccess: input.hasFormalExaminationAccess ?? false,
    responsibilityTypes: new Set(input.responsibilityTypes ?? []),
    roleCodes: new Set(input.roleCodes ?? ["TEACHER"]),
    ...(input.tenantCapabilities ? { tenantCapabilities: input.tenantCapabilities } : {}),
  };
}

function visiblePageIds(input: TeacherWorkspaceCapabilities) {
  return getVisibleTeacherNavigation(input).flatMap((group) => group.pages.map((page) => page.id));
}

describe("teacher workspace navigation", () => {
  it("registers one canonical list of unique Teacher Workspace pages", () => {
    expect(teacherWorkspacePages.length).toBeGreaterThan(0);
    expect(new Set(teacherWorkspacePages.map((page) => page.id)).size).toBe(
      teacherWorkspacePages.length,
    );
    expect(new Set(teacherWorkspacePages.map((page) => page.slug)).size).toBe(
      teacherWorkspacePages.length,
    );
    expect(findTeacherPage("unknown-route").id).toBe("dashboard");
  });

  it("uses the formal examinations navigation context for event detail pages", () => {
    expect(findTeacherPage("formal-examinations").id).toBe("formal_examinations");
  });

  it("keeps core teaching pages visible before class assignment while hiding assignment-only tools", () => {
    const ids = visiblePageIds(capabilities());
    for (const required of [
      "dashboard",
      "schedule",
      "classes",
      "attendance",
      "marks_entry",
      "coursework",
      "academic_reports",
      "workload",
      "profile",
    ]) {
      expect(ids).toContain(required);
    }
    for (const assignmentOnly of [
      "substitutions",
      "daily_updates",
      "lesson_plans",
      "teaching_diary",
      "teaching_resources",
      "submission_review",
      "academic_doubts",
      "attendance_history",
      "marks_history",
    ]) {
      expect(ids).not.toContain(assignmentOnly);
    }
  });

  it("shows the exam work queue to an evaluator with no regular teaching assignment", () => {
    const ids = visiblePageIds(capabilities({ hasFormalExaminationAccess: true }));
    expect(ids).toContain("formal_examinations");
    expect(ids).toContain("schedule");
    expect(ids).toContain("classes");
    expect(ids).toContain("attendance");
  });

  it("keeps the exam work queue hidden when the role has no examination permission", () => {
    expect(visiblePageIds(capabilities())).not.toContain("formal_examinations");
  });

  it("hides teacher and leadership areas when their tenant modules are disabled", () => {
    const ids = visiblePageIds(
      capabilities({
        hasTeachingAssignments: true,
        hasFormalExaminationAccess: true,
        responsibilityTypes: ["CLASS_TEACHER", "HOD", "PROGRAM_COORDINATOR"],
        roleCodes: ["TEACHER", "PRINCIPAL"],
        tenantCapabilities: {
          STUDENT_MANAGEMENT: false,
          ATTENDANCE: false,
          TIMETABLE: false,
          EXAMS_RESULTS: false,
          COMMUNICATIONS: false,
          STAFF_MANAGEMENT: false,
          REPORTING: false,
        },
      }),
    );

    for (const disabledPage of [
      "classes",
      "section_workspace",
      "mentoring",
      "attendance",
      "attendance_history",
      "coord_attendance",
      "schedule",
      "dept_timetable",
      "coord_timetable",
      "marks_entry",
      "formal_examinations",
      "dept_gradebook",
      "academic_reports",
      "dept_reports",
      "coord_reports",
      "leadership_reports",
      "daily_updates",
      "workload",
      "dept_faculty",
      "leadership_faculty",
    ]) {
      expect(ids).not.toContain(disabledPage);
    }
    expect(ids).toContain("profile");
    expect(ids).not.toContain("dashboard");
    expect(ids).toContain("dept_overview");
  });

  it("shows no workspace navigation without an authoritative employee record", () => {
    expect(visiblePageIds({ ...capabilities(), hasEmployee: false })).toEqual([]);
  });

  it("adds assignment-specific teaching tools after an active teaching assignment exists", () => {
    const ids = visiblePageIds(capabilities({ hasTeachingAssignments: true }));
    for (const required of [
      "schedule",
      "classes",
      "attendance",
      "marks_entry",
      "lesson_plans",
      "academic_reports",
      "workload",
    ]) {
      expect(ids).toContain(required);
    }
    expect(findTeacherPage("class-workspace").id).toBe("class_workspace");
    expect(ids).not.toContain("class_workspace");
    expect(ids).not.toContain("section_workspace");
    expect(ids).not.toContain("dept_overview");
  });

  it("shows the whole-section workspace to a Class Teacher without requiring a subject allocation", () => {
    const ids = visiblePageIds(capabilities({ responsibilityTypes: ["CLASS_TEACHER"] }));
    expect(ids).toContain("section_workspace");
    expect(ids).toContain("classes");
    expect(ids).not.toContain("substitutions");
  });

  it("combines teaching, section, mentoring, department, coordination and leadership capabilities", () => {
    const ids = visiblePageIds(
      capabilities({
        hasTeachingAssignments: true,
        responsibilityTypes: ["CLASS_TEACHER", "MENTOR", "HOD", "PROGRAM_COORDINATOR"],
        roleCodes: ["TEACHER", "PRINCIPAL"],
      }),
    );
    for (const required of [
      "classes",
      "section_workspace",
      "mentoring",
      "dept_overview",
      "dept_gradebook",
      "coord_overview",
      "leadership_dashboard",
      "leadership_faculty",
      "profile",
    ]) {
      expect(ids).toContain(required);
    }
  });

  it("does not unlock scoped department or coordinator pages from a role code alone", () => {
    const ids = visiblePageIds(capabilities({ roleCodes: ["HOD", "ACADEMIC_COORDINATOR"] }));
    expect(ids).not.toContain("dept_overview");
    expect(ids).not.toContain("coord_overview");
  });

  it("replaces the generic dashboard with the appropriate scoped dashboard", () => {
    expect(visiblePageIds(capabilities({ responsibilityTypes: ["HOD"] }))).toContain(
      "dept_overview",
    );
    expect(visiblePageIds(capabilities({ responsibilityTypes: ["HOD"] }))).not.toContain(
      "dashboard",
    );
    expect(
      visiblePageIds(capabilities({ responsibilityTypes: ["PROGRAM_COORDINATOR"] })),
    ).toContain("coord_overview");
    expect(
      visiblePageIds(capabilities({ responsibilityTypes: ["PROGRAM_COORDINATOR"] })),
    ).not.toContain("dashboard");
    expect(visiblePageIds(capabilities({ roleCodes: ["PRINCIPAL"] }))).toContain(
      "leadership_dashboard",
    );
    expect(visiblePageIds(capabilities({ roleCodes: ["PRINCIPAL"] }))).not.toContain("dashboard");
  });

  it("gives scoped dashboards distinct navigation labels", () => {
    const labels = getVisibleTeacherNavigation(
      capabilities({
        responsibilityTypes: ["HOD", "PROGRAM_COORDINATOR"],
        roleCodes: ["PRINCIPAL"],
      }),
    ).flatMap((group) => group.pages.map((page) => page.label));
    expect(labels).toContain("Department Overview");
    expect(labels).toContain("Academic Operations Overview");
    expect(labels).toContain("Institution Overview");
    expect(labels.filter((label) => label === "Dashboard")).toHaveLength(0);
  });

  it("uses canonical route slugs and resolves legacy links", () => {
    expect(findTeacherPage("dept-overview").slug).toBe("department-overview");
    expect(findTeacherPage("department-overview").id).toBe("dept_overview");
    expect(findTeacherPage("attendance-timetable-mon").slug).toBe("attendance-timetable");
    expect(findTeacherPage("marks-entry").slug).toBe("marks-register");
    expect(findTeacherPage("leadership-overview").slug).toBe("institution-overview");
    expect(findTeacherPage("leadership-reports").slug).toBe("institution-reports");
  });

  it("keeps legacy teaching coverage routes available without duplicating HOD navigation", () => {
    const ids = visiblePageIds(capabilities({ responsibilityTypes: ["HOD"] }));
    expect(ids).not.toContain("dept_coverage");
    expect(findTeacherPage("dept-coverage").id).toBe("dept_coverage");
  });

  it("contains the approved marks, report and responsibility workspaces", () => {
    const pageIds = new Set(teacherWorkspacePages.map((page) => page.id));
    for (const required of [
      "marks_entry",
      "marks_history",
      "academic_reports",
      "mentoring",
      "section_workspace",
      "dept_workload",
      "dept_gradebook",
      "coord_timetable",
      "leadership_faculty",
      "leadership_reports",
    ]) {
      expect(pageIds.has(required)).toBe(true);
    }
    expect(
      [...pageIds].filter((id) => id.startsWith("mentoring") || id.startsWith("mentee")),
    ).toEqual(["mentoring"]);
  });
});
