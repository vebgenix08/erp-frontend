import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { listClasses } from "../../academic-structure/api/academic-structure.api";
import { listAssessmentDefinitions, saveAssessmentDefinition } from "../api/assessments.api";
import type { AssessmentDefinition } from "../model/assessment.types";
import { AssessmentSetupPage } from "./assessment-setup-page";

vi.mock("../../academic-structure/api/academic-structure.api", () => ({
  listClasses: vi.fn(),
}));

vi.mock("../api/assessments.api", () => ({
  listAssessmentDefinitions: vi.fn(),
  saveAssessmentDefinition: vi.fn(),
  setAssessmentDefinitionStatus: vi.fn(),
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

const savedAssessment: AssessmentDefinition = {
  id: "assessment-new",
  campusId: "campus-1",
  academicYearId: "year-1",
  classId: "class-1",
  name: "Unit Test 3",
  assessmentDate: "2026-11-15",
  attendanceWindowStart: "2026-10-01",
  attendanceWindowEnd: "2026-11-14",
  maximumMarks: 25,
  passMarks: 9,
  weightage: 100,
  decimalPlaces: 0,
  scoringMode: "MARKS",
  commentsEnabled: true,
  moderationRequired: true,
  gradeScale: [],
  rubricCriteria: [],
  sequence: 3,
  status: "DRAFT",
  version: 1,
};

async function completeRequiredFields() {
  const dialog = within(screen.getByRole("dialog"));
  fireEvent.change(dialog.getByLabelText("Assessment name"), {
    target: { value: savedAssessment.name },
  });
  fireEvent.change(dialog.getByLabelText("Class scope"), {
    target: { value: "class-1" },
  });
  fireEvent.change(dialog.getByLabelText("Assessment date"), {
    target: { value: savedAssessment.assessmentDate },
  });
  fireEvent.change(dialog.getByLabelText("Display order"), { target: { value: "3" } });
  fireEvent.change(dialog.getByLabelText("Attendance window starts"), {
    target: { value: savedAssessment.attendanceWindowStart },
  });
  fireEvent.change(dialog.getByLabelText("Attendance window ends"), {
    target: { value: savedAssessment.attendanceWindowEnd },
  });
  fireEvent.change(dialog.getByLabelText("Maximum marks"), { target: { value: "25" } });
  fireEvent.change(dialog.getByLabelText("Pass marks"), { target: { value: "9" } });
}

describe("AssessmentSetupPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(listClasses).mockResolvedValue([
      { id: "class-1", name: "Class 8", status: "ACTIVE" },
    ] as never);
    vi.mocked(listAssessmentDefinitions).mockResolvedValue([]);
  });

  afterEach(cleanup);

  it("shows a newly saved draft immediately and clears filters that could hide it", async () => {
    const user = userEvent.setup();
    vi.mocked(saveAssessmentDefinition).mockResolvedValue(savedAssessment);
    vi.mocked(listAssessmentDefinitions)
      .mockResolvedValueOnce([])
      .mockResolvedValue([savedAssessment]);

    render(<AssessmentSetupPage />);
    await user.click(await screen.findByRole("button", { name: "Add assessment" }));
    await completeRequiredFields();
    await user.click(screen.getByRole("button", { name: "Save draft" }));

    expect(await screen.findByText(/Unit Test 3.*saved as a draft/i)).toBeInTheDocument();
    expect(screen.getByLabelText("Search assessments")).toHaveValue("Unit Test 3");
    const table = screen.getByRole("table");
    expect(within(table).getByText("Unit Test 3")).toBeInTheDocument();
    expect(within(table).getByText("DRAFT")).toBeInTheDocument();
  });

  it("keeps save errors visible inside the open assessment form", async () => {
    const user = userEvent.setup();
    vi.mocked(saveAssessmentDefinition).mockRejectedValue(
      new Error("Assessment dates overlap an existing test"),
    );

    render(<AssessmentSetupPage />);
    await user.click(await screen.findByRole("button", { name: "Add assessment" }));
    await completeRequiredFields();
    await user.click(screen.getByRole("button", { name: "Save draft" }));

    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent(
        "Assessment dates overlap an existing test",
      ),
    );
    expect(screen.getByRole("heading", { name: "Add assessment" })).toBeInTheDocument();
  });
});
