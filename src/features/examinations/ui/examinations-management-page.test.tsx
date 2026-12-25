import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  listClasses,
  listPrograms,
  listSections,
} from "../../academic-structure/api/academic-structure.api";
import { listSubjectOfferings } from "../../academic-planning/api/academic-planning.api";
import {
  freezeExaminationRoster,
  getExaminationEvent,
  getExaminationRoster,
  listExaminationEvents,
  listExaminationSchemes,
  saveExaminationEvent,
} from "../api/examinations.api";
import { ExaminationsManagementPage } from "./examinations-management-page";

vi.mock("../../academic-structure/api/academic-structure.api", () => ({
  listClasses: vi.fn(),
  listPrograms: vi.fn(),
  listSections: vi.fn(),
}));
vi.mock("../../academic-planning/api/academic-planning.api", () => ({
  listSubjectOfferings: vi.fn(),
}));
vi.mock("../api/examinations.api", () => ({
  deleteExaminationEvent: vi.fn(),
  getExaminationEvent: vi.fn(),
  getExaminationRoster: vi.fn(),
  freezeExaminationRoster: vi.fn(),
  listExaminationEvents: vi.fn(),
  listExaminationSchemes: vi.fn(),
  saveExaminationEvent: vi.fn(),
  transitionExaminationEvent: vi.fn(),
  amendExaminationRoster: vi.fn(),
}));
vi.mock("../../session/model/session-provider", () => ({
  useSession: () => ({ session: { user: { role: "TENANT_ADMIN", permissions: [] } } }),
}));
vi.mock("../../tenant-settings/model/selected-campus-provider", () => {
  const value = {
    selectedCampus: { id: "campus-1", name: "Main Campus" },
    loading: false,
  };
  return { useSelectedCampus: () => value };
});
vi.mock("../../tenant-settings/model/selected-academic-year-provider", () => {
  const value = {
    selectedAcademicYear: { id: "year-1", name: "2026-27" },
    loading: false,
  };
  return { useSelectedAcademicYear: () => value };
});

const createdEvent = {
  id: "exam-1",
  campusId: "campus-1",
  academicYearId: "year-1",
  programIds: ["program-1"],
  classIds: ["class-1"],
  name: "Semester 1 Examination",
  eventType: "INSTITUTION" as const,
  mode: "ON_CAMPUS" as const,
  startDate: "2026-12-01",
  endDate: "2026-12-02",
  papers: [
    {
      id: "paper-1",
      subjectOfferingId: "offering-1",
      examDate: "2026-12-01",
      startTime: "09:00",
      durationMinutes: 180,
      maximumMarks: 100,
      passingMarks: 35,
    },
  ],
  paperCount: 1,
  status: "DRAFT" as const,
  version: 1,
  history: [
    { version: 1, action: "CREATED", actorId: "admin-1", occurredAt: "2026-11-23T10:00:00Z" },
  ],
  createdAt: "2026-11-23T10:00:00Z",
  updatedAt: "2026-11-23T10:00:00Z",
};

function renderManagement(initialEntries = ["/admin/examinations"]) {
  return render(
    <MemoryRouter initialEntries={initialEntries}>
      <Routes>
        <Route path="/admin/examinations" element={<ExaminationsManagementPage />} />
        <Route path="/admin/examinations/:eventId" element={<ExaminationsManagementPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("ExaminationsManagementPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(listExaminationEvents).mockResolvedValue({
      items: [],
      page: 1,
      pageSize: 25,
      total: 0,
      totalPages: 1,
    });
    vi.mocked(listExaminationSchemes).mockResolvedValue({
      items: [],
      page: 1,
      pageSize: 100,
      total: 0,
      totalPages: 1,
    });
    vi.mocked(listPrograms).mockResolvedValue([
      {
        id: "program-1",
        campusId: "campus-1",
        code: "BA",
        name: "Bachelor of Arts",
        status: "ACTIVE",
      },
    ]);
    vi.mocked(listClasses).mockResolvedValue([
      {
        id: "class-1",
        campusId: "campus-1",
        programId: "program-1",
        code: "Y1",
        name: "Year 1",
        status: "ACTIVE",
      },
    ]);
    vi.mocked(listSections).mockResolvedValue([
      {
        id: "section-1",
        campusId: "campus-1",
        programId: "program-1",
        classId: "class-1",
        code: "A",
        name: "Section A",
        status: "ACTIVE",
      },
    ]);
    vi.mocked(listSubjectOfferings).mockResolvedValue([
      {
        id: "offering-1",
        campusId: "campus-1",
        academicYearId: "year-1",
        subjectPlanId: "plan-1",
        curriculumSubjectId: "subject-1",
        subjectComponentId: "component-1",
        subjectName: "Applied Mathematics",
        targetType: "SECTION",
        sectionId: "section-1",
        requiredPeriodsPerWeek: 4,
        preferredSessionLength: 1,
        readinessStatus: "READY",
        status: "ACTIVE",
      },
    ]);
    vi.mocked(saveExaminationEvent).mockResolvedValue(createdEvent);
    vi.mocked(getExaminationEvent).mockResolvedValue({
      event: createdEvent,
      issues: [],
      canManage: true,
    });
    vi.mocked(getExaminationRoster).mockResolvedValue({
      eventId: createdEvent.id,
      roster: null,
      candidates: { items: [], page: 1, pageSize: 25, total: 0, totalPages: 1 },
    });
    vi.mocked(freezeExaminationRoster).mockResolvedValue({
      id: "roster-exam-1",
      eventId: createdEvent.id,
      campusId: "campus-1",
      academicYearId: "year-1",
      status: "FROZEN",
      version: 1,
      candidateCount: 2,
      frozenBy: "admin-1",
      frozenAt: "2026-11-23T10:00:00Z",
      history: [],
      updatedAt: "2026-11-23T10:00:00Z",
    });
  });
  afterEach(cleanup);

  it("creates a formal exam draft with selected campus, year, class, subject and paper schedule", async () => {
    const user = userEvent.setup();
    renderManagement();
    await user.click(await screen.findByRole("button", { name: "Create examination" }));
    const dialog = within(screen.getByRole("dialog"));
    fireEvent.change(dialog.getByLabelText("Examination name"), {
      target: { value: "Semester 1 Examination" },
    });
    fireEvent.change(dialog.getByLabelText("First examination date"), {
      target: { value: "2026-12-01" },
    });
    fireEvent.change(dialog.getByLabelText("Last examination date"), {
      target: { value: "2026-12-02" },
    });
    await user.click(dialog.getByLabelText(/Bachelor of Arts/));
    await user.click(dialog.getByLabelText("Year 1"));
    await user.click(dialog.getByLabelText("Subject paper"));
    await user.click(await screen.findByRole("option", { name: /Applied Mathematics/ }));
    fireEvent.change(dialog.getByLabelText("Date"), { target: { value: "2026-12-01" } });
    await user.click(dialog.getByRole("button", { name: "Save draft" }));

    await waitFor(() => expect(saveExaminationEvent).toHaveBeenCalledTimes(1));
    expect(saveExaminationEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        campusId: "campus-1",
        academicYearId: "year-1",
        programIds: ["program-1"],
        classIds: ["class-1"],
        name: "Semester 1 Examination",
        papers: [
          expect.objectContaining({ subjectOfferingId: "offering-1", examDate: "2026-12-01" }),
        ],
      }),
    );
    expect(await screen.findByText("Examination draft created.")).toBeInTheDocument();
  });

  it("sends type, mode, class and date filters to the server-paginated list", async () => {
    const user = userEvent.setup();
    renderManagement();

    expect(screen.getByRole("combobox", { name: "Examination section" })).toBeDisabled();

    await user.click(await screen.findByRole("combobox", { name: "Examination type" }));
    await user.click(await screen.findByRole("option", { name: "Board examination" }));
    await user.click(screen.getByRole("combobox", { name: "Examination mode" }));
    await user.click(await screen.findByRole("option", { name: "Online" }));
    await user.click(screen.getByRole("combobox", { name: "Examination class" }));
    await user.click(await screen.findByRole("option", { name: "Year 1" }));
    expect(screen.getByRole("combobox", { name: "Examination section" })).toBeEnabled();
    await user.click(screen.getByRole("combobox", { name: "Examination section" }));
    await user.click(await screen.findByRole("option", { name: "Section A" }));
    fireEvent.change(screen.getByLabelText("Examination date from"), {
      target: { value: "2026-12-01" },
    });
    fireEvent.change(screen.getByLabelText("Examination date to"), {
      target: { value: "2026-12-20" },
    });

    await waitFor(() =>
      expect(listExaminationEvents).toHaveBeenLastCalledWith(
        expect.objectContaining({
          eventType: "BOARD",
          mode: "ONLINE",
          classId: "class-1",
          sectionId: "section-1",
          dateFrom: "2026-12-01",
          dateTo: "2026-12-20",
          page: 1,
          pageSize: 25,
        }),
      ),
    );
  });

  it.each(["VALIDATED", "PUBLISHED"] as const)(
    "explains why the next action is blocked for a %s schedule",
    async (status) => {
      const event = {
        ...createdEvent,
        status,
        startDate: "2020-01-01",
        endDate: "2099-12-31",
        papers: [
          {
            ...createdEvent.papers[0]!,
            subjectName: "Applied Mathematics",
            className: "Class 1",
            sectionName: "B",
          },
        ],
      };
      vi.mocked(getExaminationEvent).mockResolvedValue({
        event,
        issues: [
          {
            code: "REQUIRED_RESULT_COMPONENT_UNSCHEDULED",
            paperId: "paper-1",
            message: "Paper 1: add Periodic Assessment for the same subject and group.",
          },
        ],
        canManage: true,
      });
      vi.mocked(getExaminationRoster).mockResolvedValue({
        eventId: event.id,
        roster: {
          id: "roster-exam-1",
          eventId: event.id,
          campusId: event.campusId,
          academicYearId: event.academicYearId,
          status: "FROZEN",
          version: 1,
          candidateCount: 2,
          frozenBy: "admin-1",
          frozenAt: "2026-11-23T10:00:00Z",
          history: [],
          updatedAt: "2026-11-23T10:00:00Z",
        },
        candidates: { items: [], page: 1, pageSize: 25, total: 2, totalPages: 1 },
      });
      renderManagement(["/admin/examinations/exam-1"]);
      const action = await screen.findByRole("button", {
        name: status === "PUBLISHED" ? "Start examination" : "Publish timetable",
      });
      expect(action).toBeDisabled();
      expect(action).toHaveAccessibleDescription(
        /Applied Mathematics · Class 1 · B.*Add Periodic Assessment/,
      );
    },
  );

  it("requires a candidate roster freeze before showing timetable publication", async () => {
    const user = userEvent.setup();
    const validated = { ...createdEvent, status: "VALIDATED" as const, version: 3 };
    vi.mocked(listExaminationEvents).mockResolvedValue({
      items: [validated],
      page: 1,
      pageSize: 25,
      total: 1,
      totalPages: 1,
    });
    vi.mocked(getExaminationEvent).mockResolvedValue({
      event: validated,
      issues: [],
      canManage: true,
    });
    vi.mocked(getExaminationRoster)
      .mockResolvedValueOnce({
        eventId: validated.id,
        roster: null,
        candidates: { items: [], page: 1, pageSize: 25, total: 0, totalPages: 1 },
      })
      .mockResolvedValueOnce({
        eventId: validated.id,
        roster: {
          id: "roster-exam-1",
          eventId: validated.id,
          campusId: "campus-1",
          academicYearId: "year-1",
          status: "FROZEN",
          version: 1,
          candidateCount: 2,
          frozenBy: "admin-1",
          frozenAt: "2026-11-23T10:00:00Z",
          history: [],
          updatedAt: "2026-11-23T10:00:00Z",
        },
        candidates: { items: [], page: 1, pageSize: 25, total: 2, totalPages: 1 },
      });
    renderManagement();
    await user.click(await screen.findByRole("button", { name: "Open" }));
    expect(
      await screen.findByRole("button", { name: "Freeze candidate roster" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Publish timetable" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Freeze candidate roster" }));
    expect(await screen.findByRole("button", { name: "Publish timetable" })).toBeInTheDocument();
    expect(freezeExaminationRoster).toHaveBeenCalledWith({
      eventId: validated.id,
      expectedEventVersion: validated.version,
    });
  });

  it("waits for the candidate roster before offering a freeze action", async () => {
    const user = userEvent.setup();
    const validated = { ...createdEvent, status: "VALIDATED" as const, version: 3 };
    vi.mocked(listExaminationEvents).mockResolvedValue({
      items: [validated],
      page: 1,
      pageSize: 25,
      total: 1,
      totalPages: 1,
    });
    vi.mocked(getExaminationEvent).mockResolvedValue({
      event: validated,
      issues: [],
      canManage: true,
    });
    let resolveRoster!: (value: {
      eventId: string;
      roster: {
        id: string;
        eventId: string;
        campusId: string;
        academicYearId: string;
        status: "FROZEN";
        version: number;
        candidateCount: number;
        frozenBy: string;
        frozenAt: string;
        history: [];
        updatedAt: string;
      };
      candidates: { items: []; page: number; pageSize: number; total: number; totalPages: number };
    }) => void;
    vi.mocked(getExaminationRoster).mockReturnValue(
      new Promise((resolve) => {
        resolveRoster = resolve;
      }),
    );
    renderManagement();

    await user.click(await screen.findByRole("button", { name: "Open" }));
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Loading the candidate roster snapshot",
    );
    expect(
      screen.queryByRole("button", { name: "Freeze candidate roster" }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/Not frozen/)).not.toBeInTheDocument();

    resolveRoster({
      eventId: validated.id,
      roster: {
        id: "roster-exam-1",
        eventId: validated.id,
        campusId: "campus-1",
        academicYearId: "year-1",
        status: "FROZEN",
        version: 1,
        candidateCount: 2,
        frozenBy: "admin-1",
        frozenAt: "2026-11-23T10:00:00Z",
        history: [],
        updatedAt: "2026-11-23T10:00:00Z",
      },
      candidates: { items: [], page: 1, pageSize: 25, total: 2, totalPages: 1 },
    });

    expect(await screen.findByRole("button", { name: "Publish timetable" })).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Freeze candidate roster" }),
    ).not.toBeInTheDocument();
  });

  it("keeps roster actions blocked after a failed load and offers a retry", async () => {
    const user = userEvent.setup();
    const validated = { ...createdEvent, status: "VALIDATED" as const, version: 3 };
    vi.mocked(listExaminationEvents).mockResolvedValue({
      items: [validated],
      page: 1,
      pageSize: 25,
      total: 1,
      totalPages: 1,
    });
    vi.mocked(getExaminationEvent).mockResolvedValue({
      event: validated,
      issues: [],
      canManage: true,
    });
    vi.mocked(getExaminationRoster).mockRejectedValueOnce(new Error("Network unavailable"));
    renderManagement();

    await user.click(await screen.findByRole("button", { name: "Open" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Could not confirm the candidate roster",
    );
    expect(
      screen.queryByRole("button", { name: "Freeze candidate roster" }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Publish timetable" })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Retry" }));
    expect(
      await screen.findByRole("button", { name: "Freeze candidate roster" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("loads full event details before rendering a summary row as an examination", async () => {
    const user = userEvent.setup();
    const summary = { ...createdEvent, papers: undefined } as unknown as typeof createdEvent;
    vi.mocked(listExaminationEvents).mockResolvedValue({
      items: [summary],
      page: 1,
      pageSize: 25,
      total: 1,
      totalPages: 1,
    });
    let resolveWorkspace!: (value: {
      event: typeof createdEvent;
      issues: [];
      canManage: boolean;
    }) => void;
    vi.mocked(getExaminationEvent).mockReturnValue(
      new Promise((resolve) => {
        resolveWorkspace = resolve;
      }),
    );
    renderManagement();

    await user.click(await screen.findByRole("button", { name: "Open" }));
    expect(await screen.findByText("Loading examination details")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Back to examination management/ }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("textbox", { name: "Search examinations" })).not.toBeInTheDocument();
    expect(screen.queryByText("Papers and sessions (1)")).not.toBeInTheDocument();

    resolveWorkspace({ event: createdEvent, issues: [], canManage: true });
    expect(await screen.findByText("Papers and sessions (1)")).toBeInTheDocument();
  });
});
