import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import {
  generateExaminationOperationsReport,
  getExaminationEvent,
  getExaminationLogistics,
  getExaminationResults,
  getExaminationRoster,
  listExaminationEvents,
} from "../api/examinations.api";
import { listClasses, listSections } from "../../academic-structure/api/academic-structure.api";
import type { ExaminationEventPage } from "../model/examinations.types";
import { ExaminationReportCenterPage } from "./examination-report-center-page";
import {
  exportRowsToCsv,
  exportRowsToExcel,
  exportRowsToPdf,
} from "../../../shared/lib/tabular-export";

const { selectedCampus, selectedAcademicYear } = vi.hoisted(() => ({
  selectedCampus: { id: "campus-1", name: "North Campus" },
  selectedAcademicYear: { id: "year-1", name: "2026-27" },
}));

vi.mock("../api/examinations.api", () => ({
  generateExaminationOperationsReport: vi.fn(),
  getExaminationAttendance: vi.fn(),
  getExaminationEvent: vi.fn(),
  getExaminationLogistics: vi.fn(),
  getExaminationMarks: vi.fn(),
  getExaminationResults: vi.fn(),
  getExaminationRoster: vi.fn(),
  listExaminationResultRunHistory: vi.fn(),
  listExaminationEvents: vi.fn(),
}));
vi.mock("../../../shared/lib/tabular-export", () => ({
  exportRowsToCsv: vi.fn(),
  exportRowsToExcel: vi.fn(),
  exportRowsToPdf: vi.fn(),
}));
vi.mock("../../session/model/session-provider", () => ({ useSession: () => ({ session: {} }) }));
vi.mock("../../session/api/session.api", () => ({
  hasSessionPermission: (_session: unknown, permission: string) =>
    permission === "academics.examination.read",
}));
vi.mock("../../tenant-settings/model/selected-campus-provider", () => ({
  useSelectedCampus: () => ({ selectedCampus }),
}));
vi.mock("../../tenant-settings/model/selected-academic-year-provider", () => ({
  useSelectedAcademicYear: () => ({ selectedAcademicYear }),
}));
vi.mock("../../academic-structure/api/academic-structure.api", () => ({
  listClasses: vi.fn(),
  listSections: vi.fn(),
}));

const eventPage: ExaminationEventPage = {
  items: [
    {
      id: "event-1",
      campusId: "campus-1",
      academicYearId: "year-1",
      name: "Mid-Year Examination",
      eventType: "INSTITUTION",
      mode: "ON_CAMPUS",
      programIds: [],
      classIds: ["class-2"],
      papers: [],
      startDate: "2026-12-02",
      endDate: "2026-12-03",
      paperCount: 1,
      status: "PUBLISHED",
      version: 1,
      createdAt: "2026-11-01T09:00:00.000Z",
      updatedAt: "2026-11-01T09:00:00.000Z",
      history: [],
    },
  ],
  page: 1,
  pageSize: 100,
  total: 1,
  totalPages: 1,
};

describe("ExaminationReportCenterPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(exportRowsToCsv).mockReturnValue(undefined);
    vi.mocked(exportRowsToExcel).mockResolvedValue(undefined);
    vi.mocked(exportRowsToPdf).mockResolvedValue(undefined);
    vi.mocked(listExaminationEvents).mockResolvedValue(eventPage);
    vi.mocked(listClasses).mockResolvedValue([
      {
        id: "class-2",
        campusId: "campus-1",
        programId: "program-1",
        code: "G2",
        name: "Grade 2",
        status: "ACTIVE",
      },
      {
        id: "class-3",
        campusId: "campus-1",
        programId: "program-1",
        code: "G3",
        name: "Grade 3",
        status: "ACTIVE",
      },
    ]);
    vi.mocked(listSections).mockResolvedValue([
      {
        id: "section-2a",
        campusId: "campus-1",
        programId: "program-1",
        classId: "class-2",
        code: "A",
        name: "Section A",
        status: "ACTIVE",
      },
      {
        id: "section-2b",
        campusId: "campus-1",
        programId: "program-1",
        classId: "class-2",
        code: "B",
        name: "Section B",
        status: "ACTIVE",
      },
      {
        id: "section-3a",
        campusId: "campus-1",
        programId: "program-1",
        classId: "class-3",
        code: "A",
        name: "Section A",
        status: "ACTIVE",
      },
    ]);
    vi.mocked(getExaminationEvent).mockResolvedValue({
      event: {
        ...eventPage.items[0]!,
        programIds: [],
        classIds: [],
        examinationSchemeId: "scheme-1",
        papers: [
          {
            id: "paper-1",
            subjectOfferingId: "offering-1",
            subjectName: "Physics",
            examDate: "2026-12-02",
            startTime: "09:00",
            durationMinutes: 120,
            maximumMarks: 100,
            passingMarks: 35,
          },
        ],
        history: [],
      },
      issues: [],
      canManage: true,
    });
  });
  afterEach(() => cleanup());

  it("loads the report catalogue without generating report data", async () => {
    render(
      <MemoryRouter>
        <ExaminationReportCenterPage />
      </MemoryRouter>,
    );
    expect(await screen.findByText("Examination Reports")).toBeTruthy();
    await waitFor(() =>
      expect(screen.getByRole("combobox", { name: "Select examination" })).toHaveTextContent(
        /Mid-Year Examination/,
      ),
    );
    for (const category of ["Operations", "Academic", "Results", "Governance"]) {
      expect(screen.getByRole("button", { name: new RegExp(category) })).toHaveAttribute(
        "aria-expanded",
        "false",
      );
    }
    expect(screen.queryByText("Examination Capacity Plan")).toBeNull();
    expect(generateExaminationOperationsReport).not.toHaveBeenCalled();
    expect(getExaminationEvent).not.toHaveBeenCalled();
  });

  it("generates a selected report only after its Generate action is clicked", async () => {
    render(
      <MemoryRouter>
        <ExaminationReportCenterPage />
      </MemoryRouter>,
    );
    await waitFor(() =>
      expect(screen.getByRole("combobox", { name: "Select examination" })).toHaveTextContent(
        /Mid-Year Examination/,
      ),
    );
    fireEvent.click(screen.getByRole("button", { name: /Operations/ }));
    const generateButtons = await screen.findAllByRole("button", { name: "Generate" });
    fireEvent.click(generateButtons[1]!);
    expect((await screen.findAllByText("Paper / Session Schedule")).length).toBeGreaterThan(0);
    expect(await screen.findByText("Physics")).toBeTruthy();
    expect(await screen.findByText("9:00 AM")).toBeTruthy();
    expect(getExaminationEvent).toHaveBeenCalledWith("event-1");
    expect(generateExaminationOperationsReport).not.toHaveBeenCalled();
  });

  it("applies date filters to audit timestamps", async () => {
    const user = userEvent.setup();
    vi.mocked(getExaminationEvent).mockResolvedValueOnce({
      event: {
        ...eventPage.items[0]!,
        papers: [],
        history: [
          {
            version: 2,
            action: "PUBLISHED",
            fromStatus: "VALIDATED",
            toStatus: "PUBLISHED",
            actorId: "user-1",
            occurredAt: "2026-12-02T12:30:00.000Z",
          },
        ],
      },
      issues: [],
      canManage: true,
    });

    render(
      <MemoryRouter>
        <ExaminationReportCenterPage />
      </MemoryRouter>,
    );
    await user.type(
      screen.getByRole("textbox", { name: "Search reports" }),
      "Examination Audit History",
    );
    await user.click(await screen.findByRole("button", { name: "Generate" }));
    expect(await screen.findByText("Showing 1 of 1 records")).toBeTruthy();

    fireEvent.change(screen.getByLabelText("Report date from"), {
      target: { value: "2026-12-01" },
    });
    fireEvent.change(screen.getByLabelText("Report date to"), {
      target: { value: "2026-12-03" },
    });

    expect(screen.getByText("Showing 1 of 1 records")).toBeTruthy();
    expect(screen.getAllByText("Published").length).toBeGreaterThan(0);
  });

  it("keeps class-wide examination schedule rows visible through the separate section filter", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <ExaminationReportCenterPage />
      </MemoryRouter>,
    );
    await waitFor(() =>
      expect(screen.getByRole("combobox", { name: "Select examination" })).toHaveTextContent(
        /Mid-Year Examination/,
      ),
    );

    await user.click(screen.getByRole("button", { name: /Operations/ }));
    await user.click((await screen.findAllByRole("button", { name: "Generate" }))[0]!);
    expect(await screen.findByText("Showing 1 of 1 records")).toBeTruthy();
    expect(screen.getAllByText("All sections").length).toBeGreaterThan(0);

    await user.click(screen.getByRole("combobox", { name: "Filter report class" }));
    await user.click(await screen.findByRole("option", { name: "Grade 2" }));
    expect(screen.getByText("Showing 1 of 1 records")).toBeTruthy();

    await user.click(screen.getByRole("combobox", { name: "Filter report section" }));
    await user.click(await screen.findByRole("option", { name: "Section A" }));
    expect(screen.getByText("Showing 1 of 1 records")).toBeTruthy();
    expect(screen.getByText("Mid-Year Examination")).toBeTruthy();
  });

  it("filters candidate reports by class and then by that class's sections", async () => {
    const user = userEvent.setup();
    const candidate = (id: string, classId: string, sectionId: string, studentName: string) => ({
      id,
      eventId: "event-1",
      enrollmentId: `enrollment-${id}`,
      studentId: `student-${id}`,
      campusId: "campus-1",
      academicYearId: "year-1",
      programId: "program-1",
      classId,
      sectionId,
      studentName,
      registrationNumber: `REG-${id}`,
      status: "ACTIVE" as const,
      version: 1,
      history: [],
      createdAt: "2026-11-01T09:00:00.000Z",
      updatedAt: "2026-11-01T09:00:00.000Z",
    });
    vi.mocked(getExaminationRoster).mockResolvedValue({
      eventId: "event-1",
      roster: null,
      candidates: {
        items: [
          candidate("candidate-a", "class-2", "section-2a", "Ananya Rao"),
          candidate("candidate-b", "class-3", "section-3a", "Bharath Kumar"),
        ],
        page: 1,
        pageSize: 100,
        total: 2,
        totalPages: 1,
      },
    });

    render(
      <MemoryRouter>
        <ExaminationReportCenterPage />
      </MemoryRouter>,
    );
    await user.type(screen.getByRole("textbox", { name: "Search reports" }), "Candidate Register");
    await user.click(await screen.findByRole("button", { name: "Generate" }));
    expect(await screen.findByText("Ananya Rao")).toBeTruthy();
    expect(screen.getByText("Bharath Kumar")).toBeTruthy();

    await user.click(screen.getByRole("combobox", { name: "Filter report class" }));
    await user.click(await screen.findByRole("option", { name: "Grade 2" }));
    await user.click(screen.getByRole("combobox", { name: "Filter report section" }));
    await user.click(await screen.findByRole("option", { name: "Section A" }));
    expect(screen.getByText("Ananya Rao")).toBeTruthy();
    expect(screen.queryByText("Bharath Kumar")).toBeNull();

    await user.click(screen.getByRole("combobox", { name: "Filter report class" }));
    await user.click(await screen.findByRole("option", { name: "Grade 3" }));
    expect(screen.getByRole("combobox", { name: "Filter report section" })).toHaveTextContent(
      "All sections",
    );
    await user.click(screen.getByRole("combobox", { name: "Filter report section" }));
    expect(screen.queryByRole("option", { name: "Section B" })).toBeNull();
    await user.click(await screen.findByRole("option", { name: "Section A" }));
    expect(screen.getByText("Bharath Kumar")).toBeTruthy();
    expect(screen.queryByText("Ananya Rao")).toBeNull();
  });

  it("generates the capacity plan from assigned rooms and candidate counts", async () => {
    vi.mocked(getExaminationLogistics).mockResolvedValue({
      eventId: "event-1",
      paperId: "paper-1",
      plan: {
        id: "plan-1",
        eventId: "event-1",
        paperId: "paper-1",
        campusId: "campus-1",
        roomIds: ["room-1"],
        invigilatorEmployeeIds: [],
        evaluatorEmployeeIds: [],
        version: 1,
        candidateCount: 48,
        history: [],
        createdBy: "user-1",
        createdAt: "2026-11-01T09:00:00.000Z",
        updatedBy: "user-1",
        updatedAt: "2026-11-01T09:00:00.000Z",
      },
      rooms: [{ id: "room-1", code: "H-01", name: "Main Hall", capacity: 60, roomType: "HALL" }],
      availableStaff: { items: [], page: 1, pageSize: 100, total: 0, totalPages: 1 },
      availableEvaluators: { items: [], page: 1, pageSize: 100, total: 0, totalPages: 1 },
      activeCandidateCount: 48,
      seatingCurrent: false,
      seats: { items: [], page: 1, pageSize: 100, total: 0, totalPages: 1 },
    });
    render(
      <MemoryRouter>
        <ExaminationReportCenterPage />
      </MemoryRouter>,
    );
    await waitFor(() =>
      expect(screen.getByRole("combobox", { name: "Select examination" })).toHaveTextContent(
        /Mid-Year Examination/,
      ),
    );
    fireEvent.click(screen.getByRole("button", { name: /Operations/ }));
    const buttons = await screen.findAllByRole("button", { name: "Generate" });
    fireEvent.click(buttons[5]!);
    expect(await screen.findByText("Capacity covered")).toBeTruthy();
    expect(await screen.findByText("60")).toBeTruthy();
  });

  it("generates the schedule validation report without surfacing record identifiers", async () => {
    render(
      <MemoryRouter>
        <ExaminationReportCenterPage />
      </MemoryRouter>,
    );
    await waitFor(() =>
      expect(screen.getByRole("combobox", { name: "Select examination" })).toHaveTextContent(
        /Mid-Year Examination/,
      ),
    );
    fireEvent.click(screen.getByRole("button", { name: /Operations/ }));
    const buttons = await screen.findAllByRole("button", { name: "Generate" });
    fireEvent.click(buttons[2]!);
    expect(await screen.findByText("No schedule or setup conflicts were reported.")).toBeTruthy();
    expect(screen.queryByText("event-1")).toBeNull();
  });

  it("builds report-card assessment columns from the configured result components", async () => {
    vi.mocked(getExaminationResults).mockResolvedValueOnce({
      eventId: "event-1",
      eventStatus: "PUBLISHED",
      run: { resultVersion: 1, status: "PUBLISHED" },
      approvals: [],
      results: {
        items: [
          {
            id: "result-1",
            eventId: "event-1",
            runId: "run-1",
            resultVersion: 1,
            candidateId: "candidate-1",
            studentId: "student-1",
            studentName: "Aarav Rao",
            registrationNumber: "REG-1001",
            rollNumber: "12",
            subjects: [
              {
                subjectOfferingId: "offering-1",
                subjectName: "Applied Mathematics",
                credits: 4,
                components: [
                  {
                    componentId: "component-ia",
                    componentCode: "IA-1",
                    componentName: "Internal Assessment 1",
                    status: "SCORED",
                    score: 18,
                    maximumMarks: 20,
                  },
                  {
                    componentId: "component-final",
                    componentCode: "FINAL",
                    componentName: "Final Examination",
                    status: "SCORED",
                    score: 68,
                    maximumMarks: 80,
                  },
                ],
                percentage: 86,
                grade: "A",
                gradePoint: 9,
                status: "PASS",
              },
              {
                subjectOfferingId: "offering-2",
                subjectName: "Physics",
                credits: 3,
                classesHeld: 44,
                classesAttended: 41,
                grade: "A",
                percentage: 80,
                status: "PASS",
                components: [
                  {
                    componentId: "component-ia",
                    componentCode: "IA-1",
                    componentName: "Internal Assessment 1",
                    status: "SCORED",
                    score: 16,
                    maximumMarks: 20,
                  },
                  {
                    componentId: "lab",
                    componentCode: "LAB",
                    componentName: "Laboratory",
                    status: "SCORED",
                    score: 64,
                    maximumMarks: 80,
                  },
                ],
              },
            ],
            percentage: 86,
            grade: "A",
            gradePointAverage: 9,
            status: "PASS",
            calculatedAt: "2026-11-20T10:00:00.000Z",
          },
        ],
        page: 1,
        pageSize: 100,
        total: 1,
        totalPages: 1,
      },
      corrections: [],
      canCalculate: false,
      canApprove: false,
      canPublish: false,
      canRequestCorrection: false,
    } as never);
    vi.mocked(getExaminationRoster).mockResolvedValueOnce({
      eventId: "event-1",
      candidates: {
        items: [
          {
            id: "candidate-1",
            eventId: "event-1",
            enrollmentId: "enrollment-1",
            studentId: "student-1",
            campusId: "campus-1",
            academicYearId: "year-1",
            programId: "program-1",
            classId: "class-2",
            sectionId: "section-2a",
            studentName: "Aarav Rao",
            registrationNumber: "REG-1001",
            status: "ACTIVE",
            version: 1,
            history: [],
            createdAt: "2026-11-01T09:00:00.000Z",
            updatedAt: "2026-11-01T09:00:00.000Z",
          },
        ],
        page: 1,
        pageSize: 100,
        total: 1,
        totalPages: 1,
      },
    } as never);
    render(
      <MemoryRouter>
        <ExaminationReportCenterPage />
      </MemoryRouter>,
    );
    await waitFor(() =>
      expect(screen.getByRole("combobox", { name: "Select examination" })).toHaveTextContent(
        /Mid-Year Examination/,
      ),
    );
    fireEvent.click(screen.getByRole("button", { name: /Results/ }));
    const reportName = screen.getByText("Examination Report Card Data");
    const reportRow = reportName.closest(".grid");
    fireEvent.click(within(reportRow as HTMLElement).getByRole("button", { name: "Generate" }));

    expect(await screen.findAllByText("Aarav Rao")).toHaveLength(2);
    expect(screen.getByText("Laboratory / 80")).toBeTruthy();
    expect(screen.getByText("Classes attended")).toBeTruthy();
    expect(screen.getByText("41")).toBeTruthy();
    expect(screen.getByText("Internal Assessment 1 / 20")).toBeTruthy();
    expect(screen.getByText("Final Examination / 80")).toBeTruthy();
    expect(screen.getByText("Applied Mathematics")).toBeTruthy();
    expect(screen.getAllByText("REG-1001")).toHaveLength(2);
    expect(screen.getByText("18")).toBeTruthy();
    expect(screen.getByText("68")).toBeTruthy();
  });

  it("searches reports across collapsed groups", async () => {
    render(
      <MemoryRouter>
        <ExaminationReportCenterPage />
      </MemoryRouter>,
    );
    await waitFor(() =>
      expect(screen.getByRole("combobox", { name: "Select examination" })).toHaveTextContent(
        /Mid-Year Examination/,
      ),
    );
    fireEvent.change(screen.getByRole("textbox", { name: "Search reports" }), {
      target: { value: "Room Utilization" },
    });
    expect(await screen.findByText("Room Utilization")).toBeTruthy();
    expect(screen.getByRole("button", { name: /Generate/ })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Operations/ })).toBeNull();
  });

  it("shows export progress and confirms the filtered report rows were handed to each exporter", async () => {
    render(
      <MemoryRouter>
        <ExaminationReportCenterPage />
      </MemoryRouter>,
    );
    await waitFor(() =>
      expect(screen.getByRole("combobox", { name: "Select examination" })).toHaveTextContent(
        /Mid-Year Examination/,
      ),
    );
    fireEvent.click(screen.getByRole("button", { name: /Operations/ }));
    fireEvent.click((await screen.findAllByRole("button", { name: "Generate" }))[0]!);
    await screen.findByRole("button", { name: "CSV" });

    fireEvent.click(screen.getByRole("button", { name: "Excel" }));
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Excel export requested for 1 filtered record.",
    );
    expect(exportRowsToExcel).toHaveBeenCalledOnce();

    fireEvent.click(screen.getByRole("button", { name: "CSV" }));
    expect(await screen.findByRole("status")).toHaveTextContent(
      "CSV export requested for 1 filtered record.",
    );
    expect(exportRowsToCsv).toHaveBeenCalledOnce();

    fireEvent.click(screen.getByRole("button", { name: "PDF" }));
    expect(await screen.findByRole("status")).toHaveTextContent(
      "PDF export requested for 1 filtered record.",
    );
    expect(exportRowsToPdf).toHaveBeenCalledOnce();
  });

  it("shows an export failure instead of silently swallowing it", async () => {
    vi.mocked(exportRowsToPdf).mockRejectedValueOnce(new Error("PDF engine unavailable"));
    render(
      <MemoryRouter>
        <ExaminationReportCenterPage />
      </MemoryRouter>,
    );
    await waitFor(() =>
      expect(screen.getByRole("combobox", { name: "Select examination" })).toHaveTextContent(
        /Mid-Year Examination/,
      ),
    );
    fireEvent.click(screen.getByRole("button", { name: /Operations/ }));
    fireEvent.click((await screen.findAllByRole("button", { name: "Generate" }))[0]!);
    await screen.findByRole("button", { name: "PDF" });
    fireEvent.click(screen.getByRole("button", { name: "PDF" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("PDF engine unavailable");
  });
});
