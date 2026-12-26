import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { createAcademicRoom } from "../../academic-planning/api/academic-planning.api";
import {
  getAllHallTicketCandidates,
  generateExaminationSeating,
  getExaminationEvent,
  getExaminationLogistics,
  saveExaminationLogistics,
} from "../api/examinations.api";
import { ExaminationLogisticsPage } from "./examination-logistics-page";

vi.mock("../api/examinations.api", () => ({
  getAllHallTicketCandidates: vi.fn(),
  generateExaminationSeating: vi.fn(),
  getExaminationEvent: vi.fn(),
  getExaminationLogistics: vi.fn(),
  saveExaminationLogistics: vi.fn(),
}));
vi.mock("../../academic-planning/api/academic-planning.api", () => ({
  createAcademicRoom: vi.fn(),
}));
vi.mock("../../tenant-settings/model/selected-academic-year-provider", () => ({
  useSelectedAcademicYear: () => ({ academicYears: [] }),
}));
vi.mock("../../tenant-settings/model/selected-campus-provider", () => ({
  useSelectedCampus: () => ({ selectedCampus: { id: "campus-1", name: "Main Campus" } }),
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
      subjectName: "Environmental Studies",
      componentName: "Internal Assessment",
      classId: "class-1",
      className: "Class 1",
      sectionId: "section-a",
      sectionName: "A",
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
  availableStaff: { items: [], page: 1, pageSize: 25, total: 0, totalPages: 0 },
  availableEvaluators: { items: [], page: 1, pageSize: 25, total: 0, totalPages: 0 },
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
    invigilatorEmployeeIds: [],
    evaluatorEmployeeIds: [],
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
    vi.mocked(createAcademicRoom).mockResolvedValue({
      id: "room-new",
      campusId: "campus-1",
      code: "QA-HALL-01",
      name: "Development QA Examination Hall",
      roomType: "AUDITORIUM",
      capacity: 160,
      status: "ACTIVE",
    });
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

  it("creates a campus-scoped examination room from the seating workflow", async () => {
    const user = userEvent.setup();
    const emptyRooms = { ...emptyWorkspace, rooms: [] };
    vi.mocked(getExaminationLogistics).mockReset().mockResolvedValue(emptyRooms);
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

    await screen.findByRole("heading", { name: "Rooms and seating" });
    fireEvent.click(screen.getByRole("button", { name: "Add room" }));
    const dialog = within(screen.getByRole("dialog"));
    fireEvent.change(dialog.getByLabelText("Room code"), {
      target: { value: "QA-HALL-01" },
    });
    fireEvent.change(dialog.getByLabelText("Room name"), {
      target: { value: "Development QA Examination Hall" },
    });
    await user.click(dialog.getByLabelText("Room type"));
    await user.click(await screen.findByRole("option", { name: "Auditorium" }));
    fireEvent.change(dialog.getByLabelText("Seat capacity"), { target: { value: "160" } });
    fireEvent.click(dialog.getByRole("button", { name: "Add room" }));

    await waitFor(() =>
      expect(createAcademicRoom).toHaveBeenCalledWith({
        campusId: "campus-1",
        code: "QA-HALL-01",
        name: "Development QA Examination Hall",
        roomType: "AUDITORIUM",
        capacity: 160,
      }),
    );
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Development QA Examination Hall added to Main Campus.",
    );
  });

  it("uses the examination campus when another campus is selected in the workspace", async () => {
    vi.mocked(getExaminationEvent).mockResolvedValue({
      event: { ...examEvent, campusId: "exam-campus-2" },
      issues: [],
      canManage: true,
    });
    vi.mocked(getExaminationLogistics)
      .mockReset()
      .mockResolvedValue({
        ...emptyWorkspace,
        rooms: [],
      });
    vi.mocked(createAcademicRoom).mockResolvedValue({
      id: "room-new",
      campusId: "exam-campus-2",
      code: "QA-HALL-02",
      name: "Development QA Examination Hall",
      roomType: "AUDITORIUM",
      capacity: 160,
      status: "ACTIVE",
    });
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

    await screen.findByRole("heading", { name: "Rooms and seating" });
    fireEvent.click(screen.getByRole("button", { name: "Add room" }));
    const dialog = within(screen.getByRole("dialog"));
    fireEvent.change(dialog.getByLabelText("Room code"), {
      target: { value: "QA-HALL-02" },
    });
    fireEvent.change(dialog.getByLabelText("Room name"), {
      target: { value: "Development QA Examination Hall" },
    });
    fireEvent.change(dialog.getByLabelText("Seat capacity"), { target: { value: "160" } });
    fireEvent.click(dialog.getByRole("button", { name: "Add room" }));

    await waitFor(() =>
      expect(createAcademicRoom).toHaveBeenCalledWith({
        campusId: "exam-campus-2",
        code: "QA-HALL-02",
        name: "Development QA Examination Hall",
        roomType: "CLASSROOM",
        capacity: 160,
      }),
    );
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Development QA Examination Hall added to the examination campus.",
    );
  });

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

  it("saves campus-scoped invigilator and evaluator assignments", async () => {
    const staffWorkspace = {
      ...savedWorkspace,
      availableStaff: {
        items: [
          {
            id: "admin-staff-1",
            fullName: "Charu Desai",
            employeeCode: "EMP-00423",
            staffCategory: "NON_TEACHING" as const,
            staffType: "ADMIN_STAFF",
          },
        ],
        page: 1,
        pageSize: 25,
        total: 1,
        totalPages: 1,
      },
      availableEvaluators: {
        items: [
          {
            id: "teacher-1",
            fullName: "Ada Raman",
            employeeCode: "EMP-00421",
            staffCategory: "TEACHING" as const,
            staffType: "TEACHER",
          },
        ],
        page: 1,
        pageSize: 25,
        total: 1,
        totalPages: 1,
      },
    };
    vi.mocked(getExaminationLogistics).mockReset().mockResolvedValue(staffWorkspace);
    vi.mocked(saveExaminationLogistics).mockResolvedValue({
      ...savedWorkspace.plan,
      evaluatorEmployeeIds: ["teacher-1"],
    });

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

    fireEvent.click(await screen.findByRole("checkbox", { name: /Ada Raman/ }));
    fireEvent.click(screen.getByRole("button", { name: "Save staff assignments" }));

    await waitFor(() =>
      expect(saveExaminationLogistics).toHaveBeenCalledWith({
        eventId: "event-1",
        paperId: "paper-1",
        roomIds: ["room-a", "room-b"],
        invigilatorEmployeeIds: [],
        evaluatorEmployeeIds: ["teacher-1"],
        expectedVersion: 1,
      }),
    );
  });

  it("loads the active roster without seats and starts the printable hall-ticket sheet", async () => {
    vi.mocked(getExaminationLogistics).mockReset().mockResolvedValue(emptyWorkspace);
    const candidate = {
      eventId: "event-1",
      status: "ACTIVE" as const,
      programId: "primary",
      classId: "class-1",
      sectionId: "section-a",
      paperIds: ["paper-1"],
    };
    vi.mocked(getAllHallTicketCandidates).mockResolvedValue([
      {
        ...candidate,
        id: "1",
        studentId: "1",
        registrationNumber: "REG-01",
        studentName: "Aarav Bhat",
      },
      {
        ...candidate,
        id: "2",
        studentId: "2",
        registrationNumber: "REG-02",
        studentName: "Ishita Rao",
        photoUrl: "/portrait.jpg",
      },
      {
        ...candidate,
        id: "3",
        studentId: "3",
        registrationNumber: "REG-03",
        studentName: "Aarav Sharma",
      },
    ]);
    const print = vi.fn();
    Object.defineProperty(window, "print", { configurable: true, value: print });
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

    const printButton = await screen.findByRole("button", { name: "Print all hall tickets" });
    expect(printButton).toBeEnabled();
    fireEvent.click(printButton);

    await waitFor(() => expect(getAllHallTicketCandidates).toHaveBeenCalledWith("event-1"));
    expect(await screen.findByText("Ishita Rao")).toBeTruthy();
    expect(screen.getByAltText("Student photograph")).toHaveAttribute("src", "/portrait.jpg");
    const tickets = document.querySelectorAll(".exam-hall-ticket");
    expect(tickets).toHaveLength(3);
    for (const ticket of tickets) {
      expect(ticket).not.toHaveTextContent(/Room|Seat|Office copy|Candidate copy|Version/i);
      expect(ticket).toHaveTextContent("Main Campus");
      expect(ticket).toHaveTextContent(examEvent.name);
      for (const item of [
        "Environmental Studies",
        "Internal Assessment",
        "100 marks",
        "1 Dec 2026",
        /9:00 am/i,
        "120 min",
        "Class 1 · A",
        "Register no.",
      ])
        expect(ticket).toHaveTextContent(item);
    }
    expect(print).not.toHaveBeenCalled();
    const input = screen.getByRole("searchbox", { name: "Find a candidate" });
    fireEvent.change(input, { target: { value: "nobody" } });
    expect(screen.getByRole("button", { name: "Print / Save PDF" })).toBeDisabled();
    fireEvent.change(input, { target: { value: "REG-02" } });
    expect(document.querySelectorAll(".exam-hall-ticket")).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Print / Save PDF" }));
    await waitFor(() => expect(print).toHaveBeenCalledOnce());
    fireEvent.click(screen.getByRole("button", { name: "Close preview" }));
    await waitFor(() => expect(document.querySelector(".exam-hall-ticket")).toBeNull());
  });
});
