import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { TeacherWorkloadWorkspace } from "../../teacher-workload/model/teacher-workload.types";
import { TeacherWorkspaceLayout } from "./teacher-workspace-layout";

const mocks = vi.hoisted(() => ({
  getTeacherWorkloadWorkspace: vi.fn(),
  activeRole: "PRINCIPAL",
  selectedCampus: { id: "campus-home", name: "Taralabalu Vidyanagara Campus" },
  campuses: [
    { id: "campus-home", name: "Taralabalu Vidyanagara Campus", status: "ACTIVE" },
    { id: "campus-responsibility", name: "Aarohan North Learning Campus", status: "ACTIVE" },
    { id: "campus-unassigned", name: "Aarohan Central Learning Campus QA", status: "ACTIVE" },
  ],
  selectCampus: vi.fn(),
}));

vi.mock("../../session/model/session-provider", () => ({
  useSession: () => ({
    session: {
      user: {
        id: "user-principal",
        email: "teaching.staff@example.com",
        role: mocks.activeRole,
        roles: [{ code: mocks.activeRole, name: mocks.activeRole }],
        permissions: ["academics.teacher-workload.read", "academics.faculty-planning.read"],
        scopes: [
          {
            assignmentId: "principal-assignment",
            roleId: "principal-role",
            roleCode: mocks.activeRole,
            scope: { scopeType: "TENANT" },
          },
        ],
        source: "jwt-claims",
      },
      tenant: { tenantId: "tenant-qa" },
      selectedTenant: { tenantId: "tenant-qa" },
      capabilities: { ACADEMICS: true },
    },
  }),
}));

vi.mock("../../tenant-settings/model/selected-campus-provider", () => ({
  SelectedCampusProvider: ({ children }: { children: React.ReactNode }) => children,
  useSelectedCampus: () => ({
    campuses: mocks.campuses,
    selectedCampus: mocks.selectedCampus,
    loading: false,
    error: null,
    selectCampus: mocks.selectCampus,
    refreshCampuses: vi.fn(),
  }),
}));

vi.mock("../../tenant-settings/model/selected-academic-year-provider", () => ({
  SelectedAcademicYearProvider: ({ children }: { children: React.ReactNode }) => children,
  useSelectedAcademicYear: () => ({
    academicYears: [{ id: "year-2026", code: "2026-27", name: "Academic Year 2026-27" }],
    selectedAcademicYear: { id: "year-2026", code: "2026-27", name: "Academic Year 2026-27" },
    selectedAcademicYearId: "year-2026",
    loading: false,
    error: null,
    selectAcademicYear: vi.fn(),
    refreshAcademicYears: vi.fn(),
  }),
}));

vi.mock("../../teacher-workload/api/teacher-workload.api", () => ({
  getTeacherWorkloadWorkspace: mocks.getTeacherWorkloadWorkspace,
}));

vi.mock("../../session/api/session.api", () => ({
  getSessionDashboardPath: () => "/workspace/dashboard",
  hasSessionPermission: () => true,
  isTenantCapabilityEnabled: () => true,
}));

vi.mock("../../session/model/use-member-profile-photo", () => ({
  useMemberProfilePhoto: () => null,
}));

vi.mock("../../tenant-settings/model/use-institution-branding", () => ({
  useInstitutionBranding: () => ({ name: "Taralabalu", logoUrl: null }),
}));

const workspace = {
  teacher: {
    id: "employee-principal",
    employeeCode: "EMP-1",
    fullName: "QA Principal",
    staffType: "PRINCIPAL",
    primaryCampusId: "campus-home",
    campusIds: ["campus-home"],
  },
  academicYear: { id: "year-2026", name: "Academic Year 2026-27" },
  viewMode: "PUBLISHED",
  weekStartDate: "2026-12-07T00:00:00.000Z",
  selectedVersions: [],
  policy: {
    scopeType: "DEFAULT",
    inheritedFrom: "DEFAULT",
    isOverride: false,
    maximumWeeklyPeriods: 30,
    maximumDailyPeriods: 8,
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
    maximumConsecutivePeriods: 0,
    weightedUnits: 0,
  },
  campusBreakdown: [
    {
      campusId: "campus-home",
      campusName: "Taralabalu Vidyanagara Campus",
      requiredPeriods: 0,
      scheduledPeriods: 0,
      actualPeriods: 0,
    },
    {
      campusId: "campus-responsibility",
      campusName: "Aarohan North Learning Campus",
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
} as unknown as TeacherWorkloadWorkspace;

function RouteScopeProbe() {
  const location = useLocation();
  const state = location.state as { scopeId?: string } | null;
  return <div data-testid="route-scope">{state?.scopeId ?? "no-scope"}</div>;
}

describe("TeacherWorkspaceLayout campus selection", () => {
  afterEach(cleanup);

  it.each([
    ["TEACHER", "Teacher"],
    ["CLASS_TEACHER", "Teacher"],
  ])(
    "shows subject teaching for %s without a class responsibility at the selected campus",
    async (role, label) => {
      mocks.activeRole = role;
      mocks.getTeacherWorkloadWorkspace.mockResolvedValue({
        ...workspace,
        assignments: [
          { campusId: "campus-home" } as TeacherWorkloadWorkspace["assignments"][number],
        ],
        teacher: {
          ...workspace.teacher,
          fullName: "teaching.staff@example.com",
          staffType: "TEACHER",
        },
      });
      render(
        <MemoryRouter initialEntries={["/workspace/dashboard"]}>
          <Routes>
            <Route path="/workspace/:pageSlug" element={<TeacherWorkspaceLayout />} />
          </Routes>
        </MemoryRouter>,
      );
      await screen.findByRole("navigation", { name: label + " workspace navigation" });
      const sidebar = screen.getByRole("complementary");
      const footer = within(sidebar).getByRole("link", { name: "Sign out" }).parentElement!;
      expect(within(footer).getByText(label)).toBeVisible();
      expect(within(footer).getByText("Teaching Staff")).toBeVisible();
      expect(sidebar).not.toHaveTextContent("@example.com");
      const shortcuts = within(screen.getByRole("navigation", { name: "Teaching shortcuts" }));
      expect(shortcuts.getByRole("button", { name: "Home" })).toHaveAttribute(
        "aria-current",
        "page",
      );
      expect(shortcuts.getByRole("button", { name: "Classes" })).toBeInTheDocument();
      fireEvent.click(shortcuts.getByRole("button", { name: "More" }));
      expect(screen.getByRole("dialog", { name: "Workspace navigation" })).toBeInTheDocument();
      fireEvent.keyDown(document, { key: "Escape" });
      expect(shortcuts.getByRole("button", { name: "More" })).toHaveAttribute(
        "aria-expanded",
        "false",
      );
    },
  );

  it("offers every active campus in the authenticated role scope, not only the employee home campus", async () => {
    mocks.activeRole = "PRINCIPAL";
    mocks.selectedCampus = { id: "campus-home", name: "Taralabalu Vidyanagara Campus" };
    mocks.getTeacherWorkloadWorkspace.mockResolvedValue(workspace);

    render(
      <MemoryRouter initialEntries={["/workspace/institution-overview"]}>
        <Routes>
          <Route path="/workspace/:pageSlug" element={<TeacherWorkspaceLayout />}>
            <Route index element={<div>Workspace page</div>} />
          </Route>
        </Routes>
      </MemoryRouter>,
    );

    await screen.findByText("Workspace page");
    await waitFor(() => expect(mocks.getTeacherWorkloadWorkspace).toHaveBeenCalled());
    const shortcuts = within(screen.getByRole("navigation", { name: "Teaching shortcuts" }));
    await waitFor(() =>
      expect(shortcuts.getByRole("button", { name: "Home" })).toHaveAttribute(
        "aria-current",
        "page",
      ),
    );

    fireEvent.click(screen.getByRole("combobox", { name: "Operating campus" }));

    expect(
      await screen.findByRole("option", { name: "Aarohan North Learning Campus" }),
    ).toBeVisible();
    expect(screen.getByRole("option", { name: "Taralabalu Vidyanagara Campus" })).toBeVisible();
    expect(
      screen.getByRole("option", { name: "Aarohan Central Learning Campus QA" }),
    ).toBeVisible();
  });

  it("limits an HOD selector to campuses with an HOD responsibility and repairs an out-of-scope selection", async () => {
    mocks.activeRole = "HOD";
    mocks.selectedCampus = {
      id: "campus-unassigned",
      name: "Aarohan Central Learning Campus QA",
    };
    mocks.selectCampus.mockImplementation((campusId: string) => {
      const campus = mocks.campuses.find((item) => item.id === campusId);
      if (campus) mocks.selectedCampus = { id: campus.id, name: campus.name };
    });
    mocks.getTeacherWorkloadWorkspace.mockResolvedValue({
      ...workspace,
      responsibilities: [
        {
          id: "hod-responsibility-home",
          responsibilityType: "HOD",
          campusId: "campus-home",
          campusName: "Taralabalu Vidyanagara Campus",
          effectiveFrom: "2026-06-01",
        },
        {
          id: "hod-responsibility-north",
          responsibilityType: "HOD",
          campusId: "campus-responsibility",
          campusName: "Aarohan North Learning Campus",
          effectiveFrom: "2026-06-01",
        },
      ],
    });

    render(
      <MemoryRouter initialEntries={["/workspace/department-overview"]}>
        <Routes>
          <Route path="/workspace/:pageSlug" element={<TeacherWorkspaceLayout />}>
            <Route index element={<div>Workspace page</div>} />
          </Route>
        </Routes>
      </MemoryRouter>,
    );

    await screen.findByText("Workspace page");
    await waitFor(() => expect(mocks.selectCampus).toHaveBeenCalledWith("campus-home"));

    fireEvent.click(screen.getByRole("combobox", { name: "Operating campus" }));

    expect(
      await screen.findByRole("option", { name: "Taralabalu Vidyanagara Campus" }),
    ).toBeVisible();
    expect(screen.getByRole("option", { name: "Aarohan North Learning Campus" })).toBeVisible();
    expect(
      screen.queryByRole("option", { name: "Aarohan Central Learning Campus QA" }),
    ).not.toBeInTheDocument();
  });

  it("preserves the selected HOD responsibility when navigating between workspace pages", async () => {
    mocks.activeRole = "HOD";
    mocks.selectedCampus = { id: "campus-home", name: "Taralabalu Vidyanagara Campus" };
    mocks.getTeacherWorkloadWorkspace.mockResolvedValue({
      ...workspace,
      responsibilities: [
        {
          id: "hod-responsibility-home",
          responsibilityType: "HOD",
          campusId: "campus-home",
          campusName: "Taralabalu Vidyanagara Campus",
          programId: "program-primary",
          programName: "Primary School",
          effectiveFrom: "2026-06-01",
        },
      ],
    });

    render(
      <MemoryRouter
        initialEntries={[
          {
            pathname: "/workspace/department-overview",
            state: { scopeId: "hod-responsibility-home" },
          },
        ]}
      >
        <Routes>
          <Route path="/workspace/:pageSlug" element={<TeacherWorkspaceLayout />}>
            <Route
              index
              element={
                <>
                  <div>Workspace page</div>
                  <RouteScopeProbe />
                </>
              }
            />
          </Route>
        </Routes>
      </MemoryRouter>,
    );

    await screen.findByText("Workspace page");
    expect(screen.getByTestId("route-scope")).toHaveTextContent("hod-responsibility-home");

    fireEvent.click(screen.getByRole("button", { name: "Academic Reports" }));

    await waitFor(() =>
      expect(screen.getByTestId("route-scope")).toHaveTextContent("hod-responsibility-home"),
    );
  });
});
