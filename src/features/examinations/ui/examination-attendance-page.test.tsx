import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import {
  getExaminationAttendance,
  getExaminationEvent,
  saveExaminationAttendance,
} from "../api/examinations.api";
import { ExaminationAttendancePage } from "./examination-attendance-page";

vi.mock("../api/examinations.api", () => ({
  getExaminationAttendance: vi.fn(),
  getExaminationEvent: vi.fn(),
  saveExaminationAttendance: vi.fn(),
}));
vi.mock("../../session/model/session-provider", () => ({
  useSession: () => ({ session: { user: { role: "TEACHER", roles: [] } } }),
}));

const event = {
  id: "event-1",
  campusId: "campus-1",
  academicYearId: "year-1",
  programIds: ["program-1"],
  classIds: ["class-1"],
  name: "Semester 1 Examination",
  eventType: "INSTITUTION" as const,
  mode: "ON_CAMPUS" as const,
  startDate: "2026-12-01",
  endDate: "2026-12-01",
  papers: [
    {
      id: "paper-1",
      subjectOfferingId: "offering-1",
      subjectName: "Applied Mathematics",
      examDate: "2026-12-01",
      startTime: "09:00",
      durationMinutes: 120,
      maximumMarks: 100,
      passingMarks: 35,
    },
  ],
  paperCount: 1,
  status: "IN_PROGRESS" as const,
  version: 4,
  history: [],
  createdAt: "2026-11-23T10:00:00Z",
  updatedAt: "2026-11-23T10:00:00Z",
};

const candidate = {
  id: "candidate-1",
  studentId: "student-1",
  studentName: "Aarav Bhat",
  admissionNumber: "ADM/26-27/0001",
  registrationNumber: "REG/26-27/0001",
  classId: "class-1",
  sectionId: "section-a",
  rollNumber: "01",
  roomCode: "HALL-A",
  seatLabel: "HALL-A-001",
  attendance: null,
};

const workspace = {
  eventId: "event-1",
  paperId: "paper-1",
  eventStatus: "IN_PROGRESS" as const,
  canMark: true,
  candidates: { items: [candidate], page: 1, pageSize: 50, total: 1, totalPages: 1 },
  summary: {
    candidateCount: 1,
    recordedCount: 0,
    pendingCount: 1,
    counts: [
      { status: "PRESENT" as const, count: 0 },
      { status: "ABSENT" as const, count: 0 },
      { status: "LATE" as const, count: 0 },
      { status: "EXEMPT" as const, count: 0 },
      { status: "MALPRACTICE" as const, count: 0 },
      { status: "INTERRUPTED" as const, count: 0 },
    ],
  },
};

function renderPage() {
  return render(
    <MemoryRouter initialEntries={["/examinations/events/event-1/papers/paper-1/attendance"]}>
      <Routes>
        <Route
          path="/examinations/events/:eventId/papers/:paperId/attendance"
          element={<ExaminationAttendancePage />}
        />
      </Routes>
    </MemoryRouter>,
  );
}

describe("ExaminationAttendancePage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getExaminationEvent).mockResolvedValue({ event, issues: [], canManage: false });
    vi.mocked(getExaminationAttendance).mockResolvedValue(workspace);
    vi.mocked(saveExaminationAttendance).mockResolvedValue({
      savedCount: 1,
      rejectedCount: 0,
      results: [
        {
          candidateId: candidate.id,
          saved: true,
          attendance: {
            id: "attendance-1",
            candidateId: candidate.id,
            status: "LATE",
            lateMinutes: 7,
            note: null,
            version: 1,
            updatedAt: "2026-12-01T04:00:00Z",
          },
        },
      ],
    });
  });

  afterEach(() => cleanup());

  it("does not silently mark unrecorded candidates present", async () => {
    renderPage();
    const row = await screen.findByRole("row", { name: /Aarav Bhat/ });
    expect(
      within(row).getByRole("combobox", { name: "Attendance for Aarav Bhat" }),
    ).toHaveTextContent("Not marked");
    expect(screen.getByText("Not recorded")).toBeTruthy();
  });

  it("records exam attendance with late minutes and the roster version", async () => {
    const user = userEvent.setup();
    renderPage();
    const status = await screen.findByRole("combobox", { name: "Attendance for Aarav Bhat" });
    await user.click(status);
    await user.click(await screen.findByRole("option", { name: "Late" }));
    fireEvent.change(screen.getByRole("spinbutton", { name: "Late minutes for Aarav Bhat" }), {
      target: { value: "7" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save marked rows" }));

    await waitFor(() =>
      expect(saveExaminationAttendance).toHaveBeenCalledWith({
        eventId: "event-1",
        paperId: "paper-1",
        entries: [
          {
            candidateId: "candidate-1",
            status: "LATE",
            lateMinutes: 7,
            expectedVersion: 0,
          },
        ],
      }),
    );
    expect(await screen.findByRole("status")).toHaveTextContent("1 row saved");
  });

  it("shows the missing late-arrival minutes before submitting", async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole("combobox", { name: "Attendance for Aarav Bhat" }));
    await user.click(await screen.findByRole("option", { name: "Late" }));
    fireEvent.click(screen.getByRole("button", { name: "Save marked rows" }));

    expect(await screen.findByText("Enter late minutes from 1 to 120.")).toBeTruthy();
    expect(saveExaminationAttendance).not.toHaveBeenCalled();
  });

  it("requires a note for an exempt candidate before submitting", async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole("combobox", { name: "Attendance for Aarav Bhat" }));
    await user.click(await screen.findByRole("option", { name: "Exempt" }));
    fireEvent.click(screen.getByRole("button", { name: "Save marked rows" }));

    expect(await screen.findByText("Add a note for this attendance status.")).toBeTruthy();
    expect(saveExaminationAttendance).not.toHaveBeenCalled();
  });

  it("requires a reason before correcting saved attendance", async () => {
    const user = userEvent.setup();
    vi.mocked(getExaminationAttendance).mockResolvedValue({
      ...workspace,
      candidates: {
        ...workspace.candidates,
        items: [
          {
            ...candidate,
            attendance: {
              id: "attendance-1",
              candidateId: candidate.id,
              status: "PRESENT",
              lateMinutes: null,
              note: null,
              version: 1,
              updatedAt: "2026-12-01T04:00:00Z",
            },
          },
        ],
      },
    } as unknown as typeof workspace);
    renderPage();
    await user.click(await screen.findByRole("combobox", { name: "Attendance for Aarav Bhat" }));
    await user.click(await screen.findByRole("option", { name: "Absent" }));
    fireEvent.click(screen.getByRole("button", { name: "Save marked rows" }));

    expect(
      await screen.findByText("Enter a reason to correct this saved attendance record."),
    ).toBeTruthy();
    expect(saveExaminationAttendance).not.toHaveBeenCalled();
  });

  it("keeps attendance read-only when the employee is not assigned", async () => {
    vi.mocked(getExaminationAttendance).mockResolvedValue({
      ...workspace,
      canMark: false,
    });
    renderPage();
    expect(await screen.findByText(/Attendance is read-only/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Save marked rows" })).toBeNull();
  });
});
