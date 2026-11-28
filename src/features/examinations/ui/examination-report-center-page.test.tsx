import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import {
  generateExaminationOperationsReport,
  getExaminationEvent,
  getExaminationLogistics,
  listExaminationEvents,
} from "../api/examinations.api";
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
      classIds: [],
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
    expect(getExaminationEvent).toHaveBeenCalledWith("event-1");
    expect(generateExaminationOperationsReport).not.toHaveBeenCalled();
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
