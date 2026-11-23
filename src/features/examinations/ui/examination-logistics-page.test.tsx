import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import {
  generateExaminationSeating,
  getExaminationEvent,
  getExaminationLogistics,
  saveExaminationLogistics,
} from "../api/examinations.api";
import { ExaminationLogisticsPage } from "./examination-logistics-page";

vi.mock("../api/examinations.api", () => ({
  generateExaminationSeating: vi.fn(),
  getExaminationEvent: vi.fn(),
  getExaminationLogistics: vi.fn(),
  saveExaminationLogistics: vi.fn(),
}));
vi.mock("../../session/model/session-provider", () => ({
  useSession: () => ({ session: { user: { role: "TENANT_ADMIN", permissions: [] } } }),
}));
vi.mock("../../session/api/session.api", () => ({ hasSessionPermission: () => true }));

const examEvent = {
  id: "event-1",
  campusId: "campus-1",
  academicYearId: "year-1",
  examinationSchemeId: "scheme-1",
  programIds: ["program-1"],
  classIds: ["class-1"],
  name: "Semester 1 Final Examination",
  eventType: "UNIVERSITY" as const,
  mode: "ON_CAMPUS" as const,
  startDate: "2026-12-01",
  endDate: "2026-12-01",
  papers: [
    {
      id: "paper-1",
      subjectOfferingId: "offering-1",
      examDate: "2026-12-01",
      startTime: "09:00",
      durationMinutes: 120,
      maximumMarks: 100,
      passingMarks: 35,
    },
  ],
  paperCount: 1,
  status: "VALIDATED" as const,
  version: 3,
  history: [],
  createdAt: "2026-11-23T10:00:00Z",
  updatedAt: "2026-11-23T10:00:00Z",
};

const emptyWorkspace = {
  eventId: "event-1",
  paperId: "paper-1",
  plan: null,
  rooms: [
    { id: "room-a", code: "R-A", name: "Hall A", capacity: 2, roomType: "EXAMINATION_HALL" },
    { id: "room-b", code: "R-B", name: "Hall B", capacity: 2, roomType: "EXAMINATION_HALL" },
  ],
  activeCandidateCount: 3,
  seatingCurrent: false,
  seats: { items: [], page: 1, pageSize: 50, total: 0, totalPages: 1 },
};

const savedWorkspace = {
  ...emptyWorkspace,
  plan: {
    id: "logistics-1",
    eventId: "event-1",
    paperId: "paper-1",
    campusId: "campus-1",
    roomIds: ["room-a", "room-b"],
    version: 1,
    candidateCount: 3,
    history: [],
    createdBy: "admin-1",
    createdAt: "2026-11-23T10:00:00Z",
    updatedBy: "admin-1",
    updatedAt: "2026-11-23T10:00:00Z",
  },
};

const generatedWorkspace = {
  ...savedWorkspace,
  plan: {
    ...savedWorkspace.plan,
    version: 2,
    rosterVersion: 1,
    seatingGeneration: "generation-1",
    seatingRoomIds: ["room-a", "room-b"],
    seatingGeneratedBy: "admin-1",
    seatingGeneratedAt: "2026-11-23T10:05:00Z",
  },
  seatingCurrent: true,
  seats: {
    items: [
      {
        id: "seat-1",
        eventId: "event-1",
        paperId: "paper-1",
        candidateId: "candidate-1",
        studentId: "student-1",
        studentName: "Aarav Bhat",
        admissionNumber: "ADM/26-27/0001",
        registrationNumber: "REG/26-27/0001",
        classId: "class-1",
        sectionId: "section-a",
        rollNumber: "01",
        roomId: "room-a",
        roomCode: "R-A",
        roomName: "Hall A",
        seatLabel: "R-A-001",
        createdAt: "2026-11-23T10:05:00Z",
      },
    ],
    page: 1,
    pageSize: 50,
    total: 3,
    totalPages: 1,
  },
};

describe("ExaminationLogisticsPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getExaminationEvent).mockResolvedValue({
      event: examEvent,
      issues: [],
      canManage: true,
    });
    vi.mocked(getExaminationLogistics)
      .mockResolvedValueOnce(emptyWorkspace)
      .mockResolvedValueOnce(savedWorkspace)
      .mockResolvedValueOnce(generatedWorkspace);
    vi.mocked(saveExaminationLogistics).mockResolvedValue(savedWorkspace.plan);
    vi.mocked(generateExaminationSeating).mockResolvedValue(generatedWorkspace.plan);
  });

  afterEach(() => cleanup());

  it("saves selected room capacity, generates seats and displays the generated candidate list", async () => {
    render(
      <MemoryRouter initialEntries={["/admin/examinations/event-1/papers/paper-1/logistics"]}>
        <Routes>
          <Route
            path="/admin/examinations/:eventId/papers/:paperId/logistics"
            element={<ExaminationLogisticsPage />}
          />
        </Routes>
      </MemoryRouter>,
    );

    expect(await screen.findByRole("heading", { name: "Rooms and seating" })).toBeTruthy();
    expect(screen.getByText("3 more seats are required.")).toBeTruthy();

    fireEvent.click(screen.getByLabelText(/Hall A/));
    fireEvent.click(screen.getByLabelText(/Hall B/));
    fireEvent.click(screen.getByRole("button", { name: "Save room allocation" }));
    await waitFor(() =>
      expect(saveExaminationLogistics).toHaveBeenCalledWith({
        eventId: "event-1",
        paperId: "paper-1",
        roomIds: ["room-a", "room-b"],
      }),
    );

    fireEvent.click(await screen.findByRole("button", { name: "Generate seating" }));
    await waitFor(() =>
      expect(generateExaminationSeating).toHaveBeenCalledWith({
        eventId: "event-1",
        paperId: "paper-1",
        expectedVersion: 1,
      }),
    );
    const seatRow = await screen.findByRole("row", { name: /Aarav Bhat/ });
    expect(within(seatRow).getByText("Hall A")).toBeTruthy();
    expect(within(seatRow).getByText("R-A-001")).toBeTruthy();
  });
});
