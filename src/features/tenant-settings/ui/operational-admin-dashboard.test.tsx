import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import { getTenantAdminDashboard } from "../api/settings.api";
import type { TenantAdminDashboard } from "../model/settings.types";
import { OperationalAdminDashboard } from "./operational-admin-dashboard";

vi.mock("../api/settings.api", () => ({ getTenantAdminDashboard: vi.fn() }));
vi.mock("../model/selected-campus-provider", () => ({
  useSelectedCampus: () => ({
    selectedCampus: { id: "campus-1", name: "Aarohan North Learning Campus" },
  }),
}));
vi.mock("../model/selected-academic-year-provider", () => ({
  useSelectedAcademicYear: () => ({
    selectedAcademicYear: { id: "year-1", name: "2026–27", code: "2026-27" },
  }),
}));

const dashboard = (
  upcomingBirthdays: TenantAdminDashboard["upcomingBirthdays"] = [],
): TenantAdminDashboard => ({
  activeStudents: 0,
  activeStaff: 0,
  applicationsAwaitingAction: 0,
  admissionsConfirmed: 0,
  collectedTodayMinor: 0,
  outstandingMinor: 0,
  openWorkItems: 0,
  studentsMissingSections: 0,
  studentsMissingFeeOrders: 0,
  enquiriesToday: 0,
  pendingEnquiryFollowUps: 0,
  applicationsSubmittedToday: 0,
  paymentsToday: 0,
  unpaidStudents: 0,
  failedStaffInvites: 0,
  failedFinanceEvents: 0,
  failedAdmissionEvents: 0,
  applicationCount: 0,
  applicationStatusDistribution: [],
  studentClassDistribution: [],
  admissionsTrend: [],
  collectionTrend: [],
  collectionByPaymentMethod: [],
  topOutstandingClasses: [],
  recentSecurityChanges: [],
  recentApplications: [],
  recentActivity: [],
  upcomingBirthdays,
  generatedAt: "2026-12-11T00:00:00.000Z",
});

describe("OperationalAdminDashboard birthdays", () => {
  beforeEach(() => {
    vi.mocked(getTenantAdminDashboard).mockResolvedValue(
      dashboard([
        {
          id: "student-1",
          name: "Mira Rao",
          category: "STUDENT",
          upcomingDate: "2026-12-15",
          detail: "Class 4",
        },
        {
          id: "teacher-1",
          name: "Ananya Rao",
          category: "TEACHER",
          upcomingDate: "2026-12-19",
          detail: "Teacher",
        },
      ]),
    );
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("shows student and teacher birthdays directly below the KPI row", async () => {
    render(
      <MemoryRouter>
        <OperationalAdminDashboard />
      </MemoryRouter>,
    );

    const birthdaysHeading = await screen.findByRole("heading", { name: "Upcoming birthdays" });
    const nextDashboardSection = screen.getByText("Today's Operational Realization");

    expect(
      screen.getByText("Students and teachers · next 30 days · Aarohan North Learning Campus"),
    ).toBeInTheDocument();
    expect(screen.getByText("Mira Rao")).toBeInTheDocument();
    expect(screen.getByText("Ananya Rao")).toBeInTheDocument();
    expect(
      birthdaysHeading.compareDocumentPosition(nextDashboardSection) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("keeps a clear empty state for both groups when there are no upcoming birthdays", async () => {
    vi.mocked(getTenantAdminDashboard).mockResolvedValue(dashboard());

    render(
      <MemoryRouter>
        <OperationalAdminDashboard />
      </MemoryRouter>,
    );

    expect(
      await screen.findByText("No student birthdays in the next 30 days."),
    ).toBeInTheDocument();
    expect(screen.getByText("No teacher birthdays in the next 30 days.")).toBeInTheDocument();
  });
});
