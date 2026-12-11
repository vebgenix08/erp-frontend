import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import { getTeacherWorkloadWorkspace } from "../api/teacher-workload.api";
import type { TeacherWorkloadWorkspace } from "../model/teacher-workload.types";
import { TeacherWorkloadPage } from "./teacher-workload-page";

const { sessionState } = vi.hoisted(() => ({ sessionState: { current: null as unknown } }));

vi.mock("../../session/model/session-provider", () => ({
  useSession: () => ({ session: sessionState.current }),
}));
vi.mock("../../session/api/session.api", () => ({
  hasSessionPermission: (
    session: { user?: { permissions?: string[] } } | null,
    permission: string,
  ) => session?.user?.permissions?.includes(permission) ?? false,
}));
vi.mock("../../tenant-settings/model/selected-academic-year-provider", () => ({
  useSelectedAcademicYear: () => ({
    academicYears: [{ id: "year-1", name: "2026–27", startDate: "2026-06-01" }],
    selectedAcademicYear: { id: "year-1", name: "2026–27", startDate: "2026-06-01" },
    selectAcademicYear: vi.fn(),
    loading: false,
  }),
}));
vi.mock("../api/teacher-workload.api", () => ({
  getTeacherWorkloadWorkspace: vi.fn(),
  saveTeacherAvailability: vi.fn(),
  saveTeacherWorkloadOverride: vi.fn(),
}));

const workspace: TeacherWorkloadWorkspace = {
  teacher: {
    id: "teacher-1",
    employeeCode: "EMP-001",
    fullName: "Ananya Rao",
    staffType: "TEACHER",
    primaryCampusId: "campus-1",
    campusIds: ["campus-1"],
  },
  academicYear: { id: "year-1", name: "2026–27", startDate: "2026-06-01" },
  viewMode: "PUBLISHED",
  weekStartDate: "2026-12-07T00:00:00.000Z",
  timetableAvailable: true,
  selectedVersions: [],
  policy: {
    scopeType: "DEFAULT",
    inheritedFrom: "DEFAULT",
    isOverride: false,
    maximumWeeklyPeriods: 30,
    maximumDailyPeriods: 7,
    maximumConsecutivePeriods: 3,
  },
  summary: {
    requiredPeriods: 0,
    scheduledPeriods: 0,
    unscheduledPeriods: 0,
    permanentPeriods: 0,
    actualWeeklyPeriods: 0,
    teachingSessions: 0,
    substitutionPeriods: 0,
    cancelledPeriods: 0,
    maximumWeeklyPeriods: 30,
    remainingCapacity: 30,
    overloadPeriods: 0,
    maximumConsecutivePeriods: 3,
    weightedUnits: 0,
  },
  campusBreakdown: [
    {
      campusId: "campus-1",
      campusName: "North Campus",
      requiredPeriods: 0,
      scheduledPeriods: 0,
      actualPeriods: 0,
    },
  ],
  componentBreakdown: [],
  dailyBreakdown: [],
  assignments: [],
  timetableEntries: [],
  availabilityExceptions: [],
  responsibilities: [],
  issues: [],
};

function renderWorkload(permissions: string[]) {
  sessionState.current = { user: { permissions } };
  vi.mocked(getTeacherWorkloadWorkspace).mockResolvedValue(workspace);
  return render(
    <MemoryRouter>
      <TeacherWorkloadPage teacherId="teacher-1" embedded />
    </MemoryRouter>,
  );
}

describe("TeacherWorkloadPage permissions", () => {
  afterEach(() => {
    cleanup();
  });

  it("shows workload as read-only without edit controls when the user has read access only", async () => {
    renderWorkload(["academics.teacher-workload.read"]);

    expect(
      await screen.findByRole("heading", { name: "Workload & Timetable" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent(
      "View-only access: you can review workload and availability, but cannot change them.",
    );
    expect(screen.queryByRole("button", { name: /^Add$/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Override/ })).not.toBeInTheDocument();
  });

  it("shows availability and policy controls when the user has workload management access", async () => {
    renderWorkload(["academics.teacher-workload.read", "academics.faculty-planning.manage"]);

    await waitFor(() => expect(screen.getByRole("button", { name: /^Add$/ })).toBeInTheDocument());
    expect(screen.getByRole("button", { name: /Override/ })).toBeInTheDocument();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });
});
