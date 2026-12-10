import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, Outlet, RouterProvider } from "react-router-dom";
import {
  getExaminationEvent,
  getExaminationMarks,
  saveExaminationMarks,
  submitExaminationMarkSheet,
} from "../api/examinations.api";
import { ExaminationMarksPage } from "./examination-marks-page";
import { UnsavedChangesProvider } from "../../../shared/navigation/unsaved-changes";

vi.mock("../api/examinations.api", () => ({
  getExaminationEvent: vi.fn(),
  getExaminationMarks: vi.fn(),
  reviewExaminationMarkSheet: vi.fn(),
  saveExaminationMarks: vi.fn(),
  submitExaminationMarkSheet: vi.fn(),
}));

vi.mock("../../session/model/session-provider", () => ({
  useSession: () => ({
    session: {
      user: {
        role: "TEACHER",
        roles: [],
        permissions: ["academics.examination.evaluate"],
      },
    },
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
  startDate: "2026-12-01",
  endDate: "2026-12-01",
  papers: [
    {
      id: "paper-1",
      subjectOfferingId: "offering-1",
      subjectName: "Applied Mathematics",
      className: "Grade 2",
      sectionName: "A",
      examDate: "2026-12-01",
      startTime: "09:00",
      durationMinutes: 120,
      maximumMarks: 100,
      passingMarks: 35,
    },
  ],
  paperCount: 1,
  status: "EVALUATION_PENDING" as const,
  version: 4,
  history: [],
  createdAt: "2026-11-23T10:00:00Z",
  updatedAt: "2026-11-23T10:00:00Z",
};

const candidate = {
  id: "candidate-1",
  studentId: "student-1",
  studentName: "Aarav Bhat",
  registrationNumber: "REG/26-27/0001",
  rollNumber: "01",
  attendanceStatus: "PRESENT",
  mark: null,
};

const workspace = {
  eventId: "event-1",
  paperId: "paper-1",
  eventStatus: "EVALUATION_PENDING" as const,
  paperMaximumMarks: 100,
  passingMarks: 35,
  decimalPlaces: 1,
  schemeComponentId: "component-final",
  canEdit: true,
  canSubmit: false,
  canReview: false,
  candidates: { items: [candidate], page: 1, pageSize: 50, total: 1, totalPages: 1 },
  summary: {
    candidateCount: 1,
    enteredCount: 0,
    missingCount: 1,
    counts: [{ status: "RECORDED" as const, count: 0 }],
  },
  sheet: {
    id: "sheet-1",
    eventId: "event-1",
    paperId: "paper-1",
    evaluatorEmployeeIds: ["employee-1"],
    status: "DRAFT" as const,
    version: 1,
    candidateCount: 1,
    recordedCount: 0,
    history: [],
  },
};

function renderPage() {
  function Layout() {
    return (
      <UnsavedChangesProvider>
        <Outlet />
      </UnsavedChangesProvider>
    );
  }

  const router = createMemoryRouter(
    [
      {
        element: <Layout />,
        children: [
          {
            path: "/examinations/events/:eventId/papers/:paperId/marks",
            element: <ExaminationMarksPage />,
          },
          { path: "/admin/examinations", element: <div>Examination management</div> },
        ],
      },
    ],
    { initialEntries: ["/examinations/events/event-1/papers/paper-1/marks"] },
  );

  return render(<RouterProvider router={router} />);
}

async function createMarksWorkbook() {
  const { default: ExcelJS } = await import("exceljs");
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("Marks");
  sheet.addRow(["Candidate ID", "Marks status", "Marks", "Note", "Correction reason"]);
  sheet.addRow([candidate.id, "RECORDED", 87.5, "", ""]);
  const buffer = await workbook.xlsx.writeBuffer();
  const bytes = new Uint8Array(buffer);
  const file = new File([bytes.buffer as ArrayBuffer], "marks.xlsx", {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  Object.defineProperty(file, "arrayBuffer", {
    value: async () => bytes.buffer.slice(0),
  });
  return file;
}

describe("ExaminationMarksPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getExaminationEvent).mockResolvedValue({ event, issues: [], canManage: false });
    vi.mocked(getExaminationMarks).mockResolvedValue(workspace);
    vi.mocked(saveExaminationMarks).mockResolvedValue({
      savedCount: 1,
      rejectedCount: 0,
      results: [{ candidateId: candidate.id, saved: true }],
      sheet: workspace.sheet,
    });
    vi.mocked(submitExaminationMarkSheet).mockResolvedValue({
      ...workspace.sheet,
      status: "SUBMITTED",
      version: 2,
    });
  });

  afterEach(() => cleanup());

  it("keeps an unentered mark blank and records zero only when entered", async () => {
    renderPage();
    const row = await screen.findByRole("row", { name: /Aarav Bhat/ });
    const status = within(row).getByRole("combobox", { name: "Marks status for Aarav Bhat" });
    expect(status).toHaveTextContent("Not recorded");
    await userEvent.setup().click(status);
    await userEvent.setup().click(await screen.findByRole("option", { name: "Recorded" }));
    fireEvent.change(within(row).getByRole("spinbutton", { name: "Marks for Aarav Bhat" }), {
      target: { value: "0" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save marks" }));
    await waitFor(() =>
      expect(saveExaminationMarks).toHaveBeenCalledWith({
        eventId: "event-1",
        paperId: "paper-1",
        entries: [{ candidateId: "candidate-1", status: "RECORDED", score: 0, expectedVersion: 0 }],
      }),
    );
  });

  it("explains a missing exemption note before sending marks to the server", async () => {
    vi.mocked(getExaminationMarks).mockResolvedValue({
      ...workspace,
      candidates: {
        ...workspace.candidates,
        items: [{ ...candidate, attendanceStatus: "EXEMPT" }],
      },
    });
    const user = userEvent.setup();
    renderPage();
    const row = await screen.findByRole("row", { name: /Aarav Bhat/ });
    await user.click(within(row).getByRole("combobox", { name: "Marks status for Aarav Bhat" }));
    await user.click(await screen.findByRole("option", { name: "Exempt" }));
    fireEvent.click(screen.getByRole("button", { name: "Save marks" }));

    expect(
      await screen.findByText("Correct the highlighted mark entries before saving."),
    ).toBeTruthy();
    expect(within(row).getByText("Add a note for exempt or withheld marks.")).toBeTruthy();
    expect(saveExaminationMarks).not.toHaveBeenCalled();

    await user.type(
      within(row).getByRole("textbox", { name: "Marks note for Aarav Bhat" }),
      "Exempted for development QA.",
    );
    fireEvent.click(screen.getByRole("button", { name: "Save marks" }));
    await waitFor(() =>
      expect(saveExaminationMarks).toHaveBeenCalledWith({
        eventId: "event-1",
        paperId: "paper-1",
        entries: [
          {
            candidateId: "candidate-1",
            status: "EXEMPT",
            note: "Exempted for development QA.",
            expectedVersion: 0,
          },
        ],
      }),
    );
  });

  it("requires correction reason for an existing mark change", async () => {
    vi.mocked(getExaminationMarks).mockResolvedValue({
      ...workspace,
      candidates: {
        ...workspace.candidates,
        items: [
          {
            ...candidate,
            mark: {
              id: "mark-1",
              candidateId: candidate.id,
              status: "RECORDED",
              score: 45,
              note: null,
              version: 2,
              history: [],
              updatedAt: "2026-12-01T10:00:00Z",
            },
          },
        ],
      },
    });
    renderPage();
    const row = await screen.findByRole("row", { name: /Aarav Bhat/ });
    fireEvent.change(within(row).getByRole("spinbutton", { name: "Marks for Aarav Bhat" }), {
      target: { value: "50" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save marks" }));
    expect(
      await screen.findByText(/Add a correction reason before changing saved marks/),
    ).toBeTruthy();
    expect(saveExaminationMarks).not.toHaveBeenCalled();
    fireEvent.change(
      within(row).getByRole("textbox", { name: "Correction reason for Aarav Bhat" }),
      { target: { value: "Arithmetic correction" } },
    );
    fireEvent.click(screen.getByRole("button", { name: "Save marks" }));
    await waitFor(() =>
      expect(saveExaminationMarks).toHaveBeenCalledWith(
        expect.objectContaining({
          entries: [
            expect.objectContaining({
              expectedVersion: 2,
              score: 50,
              correctionReason: "Arithmetic correction",
            }),
          ],
        }),
      ),
    );
  });

  it("refreshes saved marks and blocks submission while edits are unsaved", async () => {
    const savedCandidate = {
      ...candidate,
      mark: {
        id: "mark-1",
        candidateId: candidate.id,
        status: "RECORDED" as const,
        score: 45,
        note: null,
        version: 2,
        history: [],
        updatedAt: "2026-12-01T10:00:00Z",
      },
    };
    vi.mocked(getExaminationMarks).mockResolvedValue({
      ...workspace,
      canSubmit: true,
      candidates: { ...workspace.candidates, items: [savedCandidate] },
      summary: { ...workspace.summary, enteredCount: 1, missingCount: 0 },
    });

    renderPage();
    const row = await screen.findByRole("row", { name: /Aarav Bhat/ });
    const marksInput = within(row).getByRole("spinbutton", { name: "Marks for Aarav Bhat" });
    const submitButton = screen.getByRole("button", { name: "Submit for review" });
    expect(marksInput).toHaveValue(45);
    expect(submitButton).toBeEnabled();

    fireEvent.change(marksInput, { target: { value: "49" } });
    expect(submitButton).toBeDisabled();
    expect(screen.getByText(/1 unsaved mark change/)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Refresh" }));
    await waitFor(() => expect(getExaminationMarks).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(marksInput).toHaveValue(45));
    expect(submitButton).toBeEnabled();
    expect(screen.queryByText(/unsaved mark change/)).toBeNull();
  });

  it("warns before navigating away from unsaved marks", async () => {
    const savedCandidate = {
      ...candidate,
      mark: {
        id: "mark-1",
        candidateId: candidate.id,
        status: "RECORDED" as const,
        score: 45,
        note: null,
        version: 2,
        history: [],
        updatedAt: "2026-12-01T10:00:00Z",
      },
    };
    vi.mocked(getExaminationMarks).mockResolvedValue({
      ...workspace,
      canSubmit: true,
      candidates: { ...workspace.candidates, items: [savedCandidate] },
      summary: { ...workspace.summary, enteredCount: 1, missingCount: 0 },
    });

    const user = userEvent.setup();
    renderPage();
    const row = await screen.findByRole("row", { name: /Aarav Bhat/ });
    fireEvent.change(within(row).getByRole("spinbutton", { name: "Marks for Aarav Bhat" }), {
      target: { value: "49" },
    });
    await user.click(screen.getByRole("link", { name: "Examination workspace" }));

    expect(await screen.findByRole("heading", { name: "Discard unsaved changes?" })).toBeTruthy();
    expect(screen.queryByText("Examination management")).toBeNull();
  });

  it("does not allow an unassigned or reviewer-only user to edit a marks sheet", async () => {
    vi.mocked(getExaminationMarks).mockResolvedValue({
      ...workspace,
      canEdit: false,
      canReview: false,
    });
    renderPage();
    expect(await screen.findByText(/Marks are read-only/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Save marks" })).toBeNull();
  });

  it("keeps the marks roster focused on candidate and roll number", async () => {
    renderPage();

    expect(await screen.findByRole("heading", { name: "Marks progress" })).toBeTruthy();
    expect(screen.getByText("Grade 2 · A")).toBeTruthy();
    const row = await screen.findByRole("row", { name: /Aarav Bhat/ });
    expect(within(row).getByText("Roll no. 01")).toBeTruthy();
    expect(within(row).queryByText("REG/26-27/0001")).toBeNull();
  });

  it("previews a workbook and saves only after the evaluator confirms it", async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findByRole("heading", { name: "Marks progress" });
    await user.click(screen.getByRole("button", { name: "Import Excel" }));
    await user.upload(
      screen.getByLabelText("Import examination marks workbook"),
      await createMarksWorkbook(),
    );

    expect(await screen.findByRole("heading", { name: "Review marks import" })).toBeTruthy();
    const preview = screen.getByRole("dialog");
    expect(within(preview).getByText("Aarav Bhat")).toBeTruthy();
    expect(within(preview).getByText("Ready")).toBeTruthy();
    expect(saveExaminationMarks).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Confirm import" }));
    await waitFor(() =>
      expect(saveExaminationMarks).toHaveBeenCalledWith({
        eventId: "event-1",
        paperId: "paper-1",
        source: "XLSX",
        entries: [
          {
            candidateId: "candidate-1",
            status: "RECORDED",
            score: 87.5,
            expectedVersion: 0,
          },
        ],
      }),
    );
  }, 20_000);

  it("refreshes marks and explains the uncertain batch after an import request fails", async () => {
    vi.mocked(saveExaminationMarks).mockRejectedValueOnce(new Error("Connection interrupted"));
    const user = userEvent.setup();
    renderPage();
    await screen.findByRole("heading", { name: "Marks progress" });
    await user.click(screen.getByRole("button", { name: "Import Excel" }));
    await user.upload(
      screen.getByLabelText("Import examination marks workbook"),
      await createMarksWorkbook(),
    );
    await screen.findByRole("heading", { name: "Review marks import" });
    await user.click(screen.getByRole("button", { name: "Confirm import" }));

    expect(
      await screen.findByText(
        /Excel import stopped after 0 rows were confirmed saved.*last batch may also have reached the server/i,
      ),
    ).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "Review marks import" })).toBeNull();
    await waitFor(() => expect(getExaminationMarks).toHaveBeenCalledTimes(3));
  }, 20_000);
});
