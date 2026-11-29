import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { generateExaminationOperationsReport } from "../api/examinations.api";
import type { ExaminationOperationsReport } from "../model/examinations.types";
import { ExaminationOperationsReportPage } from "./examination-operations-report-page";

vi.mock("../api/examinations.api", () => ({ generateExaminationOperationsReport: vi.fn() }));
vi.mock("../../session/model/session-provider", () => ({ useSession: () => ({ session: {} }) }));
vi.mock("../../session/api/session.api", () => ({
  hasSessionPermission: (_session: unknown, permission: string) =>
    permission === "academics.examination.read",
}));

const report: ExaminationOperationsReport = {
  generatedAt: "2026-11-23T10:00:00.000Z",
  event: {
    id: "event-1",
    campusId: "campus-1",
    academicYearId: "year-1",
    name: "Term 1 Examination",
    eventType: "INSTITUTION",
    mode: "ON_CAMPUS",
    status: "EVALUATION_PENDING",
    startDate: "2026-10-10",
    endDate: "2026-10-20",
  },
  roster: { status: "FROZEN", version: 2, candidateCount: 32 },
  summary: {
    paperCount: 1,
    attendanceExpected: 32,
    attendanceRecorded: 31,
    attendanceMissing: 1,
    marksExpected: 32,
    marksRecorded: 25,
    marksMissing: 7,
    currentSeatingPlans: 1,
    seatingPlansRequired: 1,
    pendingApprovals: 1,
    resultVersion: 0,
    resultStatus: "NOT_CALCULATED",
    corrections: [],
  },
  papers: [
    {
      paperId: "paper-1",
      subjectName: "Physics",
      examDate: "2026-10-10",
      startTime: "09:00",
      candidateCount: 32,
      attendanceRecorded: 31,
      attendanceMissing: 1,
      attendanceCounts: [{ status: "PRESENT", count: 31 }],
      marksRecorded: 25,
      marksMissing: 7,
      markCounts: [{ status: "RECORDED", count: 25 }],
      markSheetStatus: "SUBMITTED",
      assignedRooms: 2,
      roomCapacity: 60,
      seatingAssigned: 32,
      seatingCurrent: true,
      invigilators: 2,
      evaluators: 1,
    },
  ],
};

describe("ExaminationOperationsReportPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(generateExaminationOperationsReport).mockResolvedValue(report);
  });
  afterEach(() => cleanup());

  it("generates the report only after the user selects Generate report", async () => {
    render(
      <MemoryRouter initialEntries={["/examinations/events/event-1/report"]}>
        <Routes>
          <Route
            path="/examinations/events/:eventId/report"
            element={<ExaminationOperationsReportPage />}
          />
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.getByText("Report not generated")).toBeTruthy();
    expect(generateExaminationOperationsReport).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Generate report" }));
    expect(await screen.findByText("Term 1 Examination")).toBeTruthy();
    expect(screen.getAllByText("Physics").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/9:00 AM/).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("25 / 32").length).toBeGreaterThanOrEqual(2);
    expect(generateExaminationOperationsReport).toHaveBeenCalledWith("event-1");
  });
});
