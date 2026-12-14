import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { findTeacherPage } from "../../teacher-workspace/model/teacher-workspace.config";
import type { TeacherDepartmentWorkspace } from "../model/teacher-department.types";
import { ScopedAcademicReports } from "./scoped-academic-reports";

const page = findTeacherPage("department-reports");

function workspace(campusId: string, campusName: string, sectionName: string) {
  const scope = {
    responsibilityId: `hod-${campusId}`,
    campusId,
    campusName,
    programId: `program-${campusId}`,
    programName: "Primary School",
  };
  const sectionId = `section-${campusId}`;
  return {
    scope,
    availableScopes: [scope],
    academicYear: { id: "year-2026", name: "2026-27" },
    date: "2026-12-14",
    summary: {
      faculty: 1,
      classes: 1,
      sections: 1,
      subjectOfferings: 1,
      unassignedOfferings: 0,
      incompleteAllocations: 0,
      publishedTimetables: 1,
      pendingAttendanceSections: 1,
      pendingMarksSheets: 1,
    },
    faculty: [],
    coverage: [],
    timetables: [
      {
        sectionId,
        className: "Class 1",
        sectionName,
        workingDays: ["MONDAY"],
        slots: [],
        entries: [],
        status: "PUBLISHED" as const,
        entryCount: 1,
        conflictCount: 0,
      },
    ],
    completion: [
      {
        sectionId,
        className: "Class 1",
        sectionName,
        attendanceStatus: "PENDING" as const,
        submittedAttendanceSessions: 0,
        marksSubmitted: 0,
        marksPending: 1,
      },
    ],
    issues: [],
    attendanceHistory: [],
    assessments: [],
  } satisfies TeacherDepartmentWorkspace;
}

function LocationProbe() {
  const location = useLocation();
  return <output data-testid="location">{location.pathname + location.search}</output>;
}

function pageTree(data: TeacherDepartmentWorkspace) {
  if (!page) throw new Error("Department reports page definition is missing");
  return (
    <MemoryRouter
      initialEntries={[
        "/workspace/department-reports?filter=attention&table_filterClass=Class%201&table_filterSection=B",
      ]}
    >
      <Routes>
        <Route
          path="/workspace/department-reports"
          element={
            <>
              <ScopedAcademicReports data={data} page={page} />
              <LocationProbe />
            </>
          }
        />
      </Routes>
    </MemoryRouter>
  );
}

describe("ScopedAcademicReports", () => {
  it("clears filters and invalidates the preview when the campus scope changes", async () => {
    const firstCampus = workspace("campus-a", "Campus A", "B");
    const secondCampus = workspace("campus-b", "Campus B", "Section B");
    const view = render(pageTree(firstCampus));

    fireEvent.click(await screen.findByRole("button", { name: "Generate report" }));
    expect(await screen.findByRole("row", { name: /Class 1 · B/ })).toBeInTheDocument();
    fireEvent.change(screen.getByRole("textbox", { name: "Search records" }), {
      target: { value: "Class 1" },
    });

    view.rerender(pageTree(secondCampus));

    expect(await screen.findByText("Report not generated")).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByTestId("location")).not.toHaveTextContent("table_filterClass");
      expect(screen.getByTestId("location")).not.toHaveTextContent("table_filterSection");
    });

    fireEvent.click(screen.getByRole("button", { name: "Generate report" }));
    expect(await screen.findByRole("row", { name: /Class 1 · Section B/ })).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Search records" })).toHaveValue("");
    expect(screen.getByRole("combobox", { name: "Filter by Class" })).toHaveValue("");
  });
});
