import userEvent from "@testing-library/user-event";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { findTeacherPage } from "../../teacher-workspace/model/teacher-workspace.config";
import type { TeacherDepartmentWorkspace } from "../model/teacher-department.types";
import { ScopedAcademicReports } from "./scoped-academic-reports";

import { getTeacherDepartmentWorkspace } from "../api/teacher-department.api";

vi.mock("../api/teacher-department.api", () => ({
  getTeacherDepartmentWorkspace: vi.fn(),
  getTeacherCoordinationWorkspace: vi.fn(),
  getTeacherLeadershipWorkspace: vi.fn(),
}));

const page = findTeacherPage("department-reports");

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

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
  const state = location.state as { scopeId?: string } | null;
  return (
    <output data-testid="location" data-scope-id={state?.scopeId ?? ""}>
      {location.pathname + location.search}
    </output>
  );
}

function pageTree(
  data: TeacherDepartmentWorkspace,
  state?: { scopeId?: string },
  search = "?report=SECTION_READINESS",
) {
  if (!page) throw new Error("Department reports page definition is missing");
  return (
    <MemoryRouter
      initialEntries={[
        {
          pathname: "/workspace/department-reports",
          search,
          state,
        },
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

function attendance(date: string) {
  return {
    date,
    submittedSections: 1,
    submittedSessions: 1,
    presentStudents: 12,
    absentStudents: 2,
  };
}

function deferredAttendance() {
  let resolve!: (value: TeacherDepartmentWorkspace) => void;
  const promise = new Promise<TeacherDepartmentWorkspace>((done) => {
    resolve = done;
  });
  vi.mocked(getTeacherDepartmentWorkspace).mockReturnValueOnce(promise);
  return resolve;
}

describe("ScopedAcademicReports", () => {
  it("waits for the exact requested dates before exposing the trend or its exports", async () => {
    const data = {
      ...workspace("campus-a", "Campus A", "B"),
      attendanceHistory: [attendance("2026-12-11")],
    };
    const user = userEvent.setup();
    const resolve = deferredAttendance();
    render(
      pageTree(
        data,
        undefined,
        "?report=ATTENDANCE_HISTORY&period=MONTH&from=2026-12-01&to=2026-12-14",
      ),
    );
    await user.click(screen.getByRole("combobox", { name: "Report period" }));
    await user.click(screen.getByRole("option", { name: "Today" }));
    expect(getTeacherDepartmentWorkspace).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Generate report" }));
    expect(getTeacherDepartmentWorkspace).toHaveBeenCalledWith(
      {
        academicYearId: "year-2026",
        responsibilityId: "hod-campus-a",
        date: "2026-12-14",
        dateFrom: "2026-12-14",
        dateTo: "2026-12-14",
      },
      { refresh: true },
    );
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Excel/i })).not.toBeInTheDocument();
    await act(async () => resolve({ ...data, attendanceHistory: [attendance("2026-12-14")] }));
    expect(await screen.findByRole("cell", { name: "14 Dec 2026" })).toBeInTheDocument();
    expect(screen.queryByRole("cell", { name: "11 Dec 2026" })).not.toBeInTheDocument();
  });

  it("discards an older period even if it finishes after the new preview", async () => {
    const data = workspace("campus-a", "Campus A", "B");
    const user = userEvent.setup();
    const finishMonth = deferredAttendance();
    const finishDay = deferredAttendance();
    render(
      pageTree(
        data,
        undefined,
        "?report=ATTENDANCE_HISTORY&period=MONTH&from=2026-12-01&to=2026-12-14",
      ),
    );
    await user.click(screen.getByRole("button", { name: "Generate report" }));
    await user.click(screen.getByRole("combobox", { name: "Report period" }));
    await user.click(screen.getByRole("option", { name: "Today" }));
    await user.click(screen.getByRole("button", { name: "Generate report" }));
    await act(async () => finishDay({ ...data, attendanceHistory: [attendance("2026-12-14")] }));
    await act(async () => finishMonth({ ...data, attendanceHistory: [attendance("2026-12-11")] }));
    expect(screen.getByRole("cell", { name: "14 Dec 2026" })).toBeInTheDocument();
    expect(screen.queryByRole("cell", { name: "11 Dec 2026" })).not.toBeInTheDocument();
  });

  it("waits for both periods and keeps the comparison unavailable if either fails", async () => {
    const data = workspace("campus-a", "Campus A", "B");
    const resolve = deferredAttendance();
    vi.mocked(getTeacherDepartmentWorkspace).mockRejectedValueOnce(
      new Error("Previous period unavailable"),
    );
    render(pageTree(data, undefined, "?report=PERIOD_COMPARISON&from=2026-12-07&to=2026-12-13"));
    fireEvent.click(screen.getByRole("button", { name: "Generate report" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Previous period unavailable");
    await act(async () => resolve(data));
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Generate report" })).toBeEnabled();
  });

  it("blocks malformed date ranges without calculating an invalid comparison", () => {
    render(
      pageTree(
        workspace("campus-a", "Campus A", "B"),
        undefined,
        "?report=PERIOD_COMPARISON&from=&to=2026-12-14",
      ),
    );
    expect(screen.getByRole("alert")).toHaveTextContent("Choose a start and end date");
    expect(screen.getByRole("button", { name: "Generate report" })).toBeDisabled();
    expect(getTeacherDepartmentWorkspace).not.toHaveBeenCalled();
  });
  it("preserves leadership campus scope while class and section filters update the URL", async () => {
    const scopeId = "leadership:campus-a";
    render(pageTree(workspace("campus-a", "Campus A", "B"), { scopeId }));

    fireEvent.click(await screen.findByRole("button", { name: "Generate report" }));
    const classFilter = await screen.findByRole("combobox", { name: "Filter by Class" });
    const user = userEvent.setup();
    await user.click(classFilter);
    await user.click(screen.getByRole("option", { name: "Class 1" }));
    const sectionFilter = screen.getByRole("combobox", { name: "Filter by Section" });
    await user.click(sectionFilter);
    await user.click(screen.getByRole("option", { name: "B" }));

    expect(screen.getByTestId("location")).toHaveAttribute("data-scope-id", scopeId);
    expect(screen.getByTestId("location")).toHaveTextContent("table_filterClass=Class+1");
    expect(screen.getByTestId("location")).toHaveTextContent("table_filterSection=B");
    expect(screen.queryByText("Primary School · Campus A")).not.toBeInTheDocument();
    expect(screen.getByRole("row", { name: /Class 1 · B/ })).toBeInTheDocument();
  });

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
    expect(screen.getByRole("combobox", { name: "Filter by Class" })).toHaveTextContent(
      "All classes",
    );
  });
});
