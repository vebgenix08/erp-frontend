import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { getVisibleTeacherNavigation } from "../model/teacher-workspace.config";
import { TeacherMobileNavigation } from "./teacher-mobile-navigation";

afterEach(cleanup);

it("reserves the dock without showing provisional shortcuts while assignments load", () => {
  render(
    <TeacherMobileNavigation
      loading
      groups={[]}
      currentId="dashboard"
      open={false}
      onSelect={vi.fn()}
      onMore={vi.fn()}
    />,
  );
  expect(screen.getByRole("status")).toHaveAttribute("aria-busy", "true");
  expect(screen.queryByRole("button")).toBeNull();
});

it("gives a section-only teacher useful shortcuts without offering empty subject tools", () => {
  const groups = getVisibleTeacherNavigation({
    hasEmployee: true,
    hasTeachingAssignments: false,
    hasFormalExaminationAccess: false,
    responsibilityTypes: new Set(["CLASS_TEACHER", "MENTOR"]),
    roleCodes: new Set(["CLASS_TEACHER"]),
  });
  render(
    <TeacherMobileNavigation
      groups={groups}
      hasSubjectClasses={false}
      currentId="section_workspace"
      open={false}
      onSelect={vi.fn()}
      onMore={vi.fn()}
    />,
  );
  expect(screen.getByRole("button", { name: "My Section" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  expect(screen.getByRole("button", { name: "Mentoring" })).toBeVisible();
  expect(screen.queryByRole("button", { name: /Attendance|Marks|Classes/ })).toBeNull();
});

it.each([
  ["CLASS_TEACHER", "CLASS_TEACHER", "dashboard"],
  ["TEACHER", "MENTOR", "dashboard"],
  ["PRINCIPAL", "", "leadership_dashboard"],
  ["VICE_PRINCIPAL", "", "leadership_dashboard"],
  ["DEAN", "", "leadership_dashboard"],
  ["ACADEMIC_COORDINATOR", "PROGRAM_COORDINATOR", "coord_overview"],
  ["HOD", "HOD", "dept_overview"],
])("uses the assigned %s home and teaching shortcuts", (role, responsibility, id) => {
  const groups = getVisibleTeacherNavigation({
    hasEmployee: true,
    hasTeachingAssignments: true,
    hasFormalExaminationAccess: false,
    responsibilityTypes: new Set([responsibility]),
    roleCodes: new Set([role]),
  });
  const select = vi.fn();
  render(
    <TeacherMobileNavigation
      groups={groups}
      currentId={id}
      open={false}
      onSelect={select}
      onMore={vi.fn()}
    />,
  );
  const home = screen.getByRole("button", { name: "Home" });
  expect(home).toHaveAttribute("aria-current", "page");
  fireEvent.click(home);
  expect(select).toHaveBeenCalledWith(expect.objectContaining({ id }));
  const isSection = responsibility === "CLASS_TEACHER";
  fireEvent.click(screen.getByRole("button", { name: isSection ? "My Section" : "Classes" }));
  expect(select).toHaveBeenCalledWith(
    expect.objectContaining({ id: isSection ? "section_workspace" : "classes" }),
  );
});

it("omits unavailable tools and highlights Classes inside a teaching group", () => {
  const groups = getVisibleTeacherNavigation({
    hasEmployee: true,
    hasTeachingAssignments: true,
    hasFormalExaminationAccess: false,
    responsibilityTypes: new Set(),
    roleCodes: new Set(["TEACHER"]),
    tenantCapabilities: { ATTENDANCE: false, EXAMS_RESULTS: false },
  });
  const select = vi.fn();
  render(
    <TeacherMobileNavigation
      groups={groups}
      currentId="class_workspace"
      open={false}
      onSelect={select}
      onMore={vi.fn()}
    />,
  );
  expect(screen.queryByRole("button", { name: "Attendance" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Marks" })).toBeNull();
  const classes = screen.getByRole("button", { name: "Classes" });
  expect(classes).toHaveAttribute("aria-current", "page");
  fireEvent.click(classes);
  expect(select).toHaveBeenCalledWith(expect.objectContaining({ id: "classes" }));
});
