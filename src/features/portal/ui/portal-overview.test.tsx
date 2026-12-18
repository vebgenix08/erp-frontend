import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it } from "vitest";
import type { PortalStudentSummary } from "../model/portal.types";
import { PortalOverview } from "./portal-overview";

const student: PortalStudentSummary = {
  studentId: "student-internal",
  registrationNumber: "REG-012",
  fullName: "Asha Rao",
  academicYear: "Academic Year 2026-2027",
  academicUnitType: "SCHOOL",
  className: "Class 1",
  sectionName: "Section A",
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
};

describe("portal overview", () => {
  afterEach(cleanup);

  it("shows the school placement, compact year and student shortcuts before the first register", () => {
    render(
      <MemoryRouter>
        <PortalOverview student={student} audience="student" />
      </MemoryRouter>,
    );
    expect(screen.getByText("Class 1 · Section A")).toBeInTheDocument();
    expect(screen.getByText("2026–27")).toBeInTheDocument();
    expect(screen.getByText("No classes recorded yet")).toBeInTheDocument();
    expect(screen.queryByText("0%")).not.toBeInTheDocument();
    expect(screen.getAllByRole("link").map((link) => link.getAttribute("href"))).toEqual([
      "/student/attendance",
      "/student/timetable",
      "/student/learning",
      "/student/fees",
    ]);
  });

  it("keeps the selected child's programme, term, attendance and links in the parent workspace", () => {
    const child: PortalStudentSummary = {
      ...student,
      academicUnitType: "DEGREE",
      programName: "B.Sc",
      className: "Semester 3",
      sectionName: null,
      attendance: { ...student.attendance, held: 3, attended: 2, absent: 1, percentage: 66.67 },
    };
    render(
      <MemoryRouter>
        <PortalOverview student={child} audience="parent" />
      </MemoryRouter>,
    );
    expect(screen.getByRole("heading", { name: child.fullName })).toBeInTheDocument();
    expect(screen.getByText("B.Sc · Semester 3")).toBeInTheDocument();
    expect(screen.getByText("2 of 3 classes attended")).toBeInTheDocument();
    expect(screen.getByText("67%")).toBeInTheDocument();
    expect(screen.getAllByRole("link").map((link) => link.getAttribute("href"))).toEqual([
      "/parent/attendance",
      "/parent/notices",
      "/parent/results",
      "/parent/fees",
    ]);
  });
});
