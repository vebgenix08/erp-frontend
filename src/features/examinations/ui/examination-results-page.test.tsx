import { cleanup, render, screen, fireEvent } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createMemoryRouter, Outlet, RouterProvider } from "react-router-dom";
import { getExaminationEvent, getExaminationResults } from "../api/examinations.api";
import type { ExaminationResultsWorkspace } from "../model/examinations.types";
import { ExaminationResultsPage } from "./examination-results-page";

vi.mock("../api/examinations.api", () => ({
  approveExaminationResults: vi.fn(),
  applyExaminationCorrection: vi.fn(),
  calculateExaminationResults: vi.fn(),
  decideExaminationCorrection: vi.fn(),
  getExaminationEvent: vi.fn(),
  getExaminationResults: vi.fn(),
  openExaminationCorrection: vi.fn(),
  publishExaminationResults: vi.fn(),
}));

vi.mock("../../session/model/session-provider", () => ({
  useSession: () => ({
    session: { user: { role: "TENANT_ADMIN", roles: [], permissions: [] } },
  }),
}));

vi.mock("../../tenant-settings/model/selected-campus-provider", () => ({
  useSelectedCampus: () => ({ campuses: [{ id: "campus-1", name: "North Campus" }] }),
}));
vi.mock("../../tenant-settings/model/selected-academic-year-provider", () => ({
  useSelectedAcademicYear: () => ({
    academicYears: [{ id: "year-1", name: "Academic Year 2026–27" }],
  }),
}));
const event = {
  id: "event-1",
  campusId: "campus-1",
  academicYearId: "year-1",
  programIds: ["program-1"],
  classIds: ["class-1"],
  name: "Semester Examination",
  eventType: "INSTITUTION" as const,
  mode: "ON_CAMPUS" as const,
  startDate: "2026-11-27",
  endDate: "2026-11-27",
  papers: [
    {
      id: "paper-1",
      subjectOfferingId: "subject-1",
      subjectName: "Applied Mathematics",
      examDate: "2026-11-27",
      startTime: "09:00",
      durationMinutes: 120,
      maximumMarks: 100,
      passingMarks: 35,
    },
  ],
  paperCount: 1,
  status: "RESULTS_PUBLISHED" as const,
  version: 2,
  history: [],
  createdAt: "2026-11-20T10:00:00Z",
  updatedAt: "2026-11-28T10:00:00Z",
};

const run = {
  id: "run-1",
  eventId: "event-1",
  campusId: "campus-1",
  academicYearId: "year-1",
  resultVersion: 1,
  schemeId: "scheme-1",
  schemeVersion: 2,
  status: "PUBLISHED" as const,
  candidateCount: 1,
  passedCount: 1,
  failedCount: 0,
  withheldCount: 0,
  resultHash: "hash-1",
  sourceMarkVersions: [],
  approvalRoles: ["TENANT_ADMIN"],
  calculatedBy: "admin-1",
  calculatedAt: "2026-11-27T15:00:00Z",
  publishedAt: "2026-11-28T10:00:00Z",
  version: 2,
  createdAt: "2026-11-27T15:00:00Z",
  updatedAt: "2026-11-28T10:00:00Z",
};

const workspace = {
  eventId: "event-1",
  eventStatus: "RESULTS_PUBLISHED" as const,
  run,
  approvals: [
    {
      id: "approval-1",
      eventId: "event-1",
      runId: "run-1",
      resultVersion: 1,
      sequence: 1,
      role: "TENANT_ADMIN" as const,
      status: "APPROVED",
      actorId: "admin-1",
      actedAt: "2026-11-28T10:00:00Z",
      version: 1,
      createdAt: "2026-11-27T15:00:00Z",
      updatedAt: "2026-11-28T10:00:00Z",
    },
  ],
  results: {
    items: [
      {
        id: "result-1",
        eventId: "event-1",
        runId: "run-1",
        resultVersion: 1,
        candidateId: "candidate-1",
        studentId: "student-1",
        studentName: "Aarav Bhat",
        registrationNumber: "REG/26-27/0001",
        rollNumber: "01",
        subjects: [
          {
            subjectOfferingId: "subject-1",
            subjectName: "Applied Mathematics",
            components: [],
            percentage: 76,
            grade: "A",
            gradePoint: 8,
            status: "PASS" as const,
          },
        ],
        percentage: 76,
        grade: "A",
        gradePointAverage: 8,
        status: "PASS" as const,
        calculatedAt: "2026-11-27T15:00:00Z",
      },
    ],
    page: 1,
    pageSize: 50,
    total: 1,
    totalPages: 1,
  },
  corrections: [],
  canCalculate: false,
  canApprove: false,
  canPublish: false,
  canRequestCorrection: false,
} as ExaminationResultsWorkspace;

function renderPage() {
  function Layout() {
    return <Outlet />;
  }

  const router = createMemoryRouter(
    [
      {
        element: <Layout />,
        children: [
          { path: "/examinations/events/:eventId/results", element: <ExaminationResultsPage /> },
        ],
      },
    ],
    { initialEntries: ["/examinations/events/event-1/results"] },
  );
  return render(<RouterProvider router={router} />);
}

describe("ExaminationResultsPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getExaminationEvent).mockResolvedValue({ event, issues: [], canManage: false });
    vi.mocked(getExaminationResults).mockResolvedValue(workspace);
  });

  afterEach(() => cleanup());
  it("reloads published marksheets from the first page, independent of the displayed page size", async () => {
    const records = Array.from({ length: 101 }, (_, i) => ({
      ...workspace.results.items[0]!,
      id: "r" + i,
      candidateId: "c" + i,
      studentName: "Student " + (i + 1),
    }));
    const makePage = (page: number, size: number) => ({
      ...workspace,
      results: {
        ...workspace.results,
        page,
        pageSize: size,
        total: records.length,
        totalPages: Math.ceil(records.length / size),
        items: records.slice((page - 1) * size, page * size),
      },
    });
    vi.mocked(getExaminationResults).mockImplementation(async (args) =>
      makePage(args.page ?? 1, args.pageSize ?? 50),
    );
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: "Print marksheets" }));
    expect(
      await screen.findByText("Published marksheets (101)", {}, { timeout: 8000 }),
    ).toBeTruthy();
    expect(getExaminationResults).toHaveBeenCalledWith(
      expect.objectContaining({ page: 1, pageSize: 100 }),
      true,
    );
    expect(getExaminationResults).toHaveBeenCalledWith(
      expect.objectContaining({ page: 2, pageSize: 100 }),
      true,
    );
  }, 15000);
  it("refuses a stale published batch", async () => {
    renderPage();
    const btn = await screen.findByRole("button", { name: "Print marksheets" });
    vi.mocked(getExaminationResults).mockResolvedValueOnce({
      ...workspace,
      run: { ...workspace.run!, resultVersion: 2 },
    });
    fireEvent.click(btn);
    expect(await screen.findByText(/result version changed during export/i)).toBeTruthy();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("describes approval as history after the result version is published", async () => {
    renderPage();

    expect(await screen.findByRole("heading", { name: "Approval history" })).toBeTruthy();
    expect(
      screen.getByText("This version completed review and is available as the published result."),
    ).toBeTruthy();
    expect(screen.queryByText(/Required reviewers must approve this version/)).toBeNull();
  });

  it("shows compact candidate results without exposing the registration code", async () => {
    renderPage();

    const candidate = await screen.findByRole("heading", { name: "Aarav Bhat" });
    expect(candidate).toBeTruthy();
    expect(screen.getAllByText("76.00%").length).toBeGreaterThan(0);
    expect(screen.queryByText("REG/26-27/0001")).toBeNull();
  });

  it("labels published data correctly and omits GPA when the scheme has none", async () => {
    const result = workspace.results.items[0];
    if (!result) throw new Error("The fixture needs one candidate result.");
    const resultWithoutGpa = { ...result, gradePointAverage: null };
    vi.mocked(getExaminationResults).mockResolvedValueOnce({
      ...workspace,
      canRequestCorrection: true,
      results: { ...workspace.results, items: [resultWithoutGpa] },
    });

    renderPage();

    expect(await screen.findByText("Published result · 1 candidate")).toBeTruthy();
    expect(screen.queryByText("GPA")).toBeNull();
    expect(
      screen.getAllByRole("button", { name: /Request correction for Aarav Bhat/ }),
    ).toHaveLength(2);
    expect(screen.getByText("Action", { exact: true })).toBeTruthy();
  });
});
