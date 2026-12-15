import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { listClasses, listSections } from "../../academic-structure/api/academic-structure.api";
import {
  listSubjectBatches,
  listSubjectOfferings,
  listSubjectPlans,
} from "../../academic-planning/api/academic-planning.api";
import {
  deleteAssessmentDefinition,
  listAssessmentDefinitionPage,
  saveAssessmentDefinition,
} from "../api/assessments.api";
import type { AssessmentDefinition } from "../model/assessment.types";
import { AssessmentSetupPage } from "./assessment-setup-page";

vi.mock("../../academic-structure/api/academic-structure.api", () => ({
  listClasses: vi.fn(),
  listSections: vi.fn(),
}));

vi.mock("../../academic-planning/api/academic-planning.api", () => ({
  listSubjectBatches: vi.fn(),
  listSubjectOfferings: vi.fn(),
  listSubjectPlans: vi.fn(),
}));

vi.mock("../api/assessments.api", () => ({
  deleteAssessmentDefinition: vi.fn(),
  listAssessmentDefinitionPage: vi.fn(),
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
  subjectOfferingId: "offering-1",
  name: "Unit Test 3",
  assessmentKind: "INSTITUTION_TEST",
  assessmentDate: "2026-11-15",
  attendanceWindowStart: "2026-10-01",
  attendanceWindowEnd: "2026-11-14",
  maximumMarks: 25,
  passMarks: 9,
  weightage: 100,
  decimalPlaces: 0,
  deliveryMode: "OFFLINE",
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
  fireEvent.change(dialog.getByLabelText("Examination or test name"), {
    target: { value: savedAssessment.name },
  });
  fireEvent.change(dialog.getByLabelText("Class / course level"), {
    target: { value: "class-1" },
  });
  await screen.findByRole("option", { name: "Mathematics · Section A" });
  fireEvent.change(dialog.getByLabelText("Subject and section / course group"), {
    target: { value: "offering-1" },
  });
  fireEvent.change(dialog.getByLabelText("Scheduled date"), {
    target: { value: savedAssessment.assessmentDate },
  });
  fireEvent.change(dialog.getByLabelText("List position"), { target: { value: "3" } });
  fireEvent.change(dialog.getByLabelText("Total marks"), { target: { value: "25" } });
  fireEvent.change(dialog.getByLabelText("Marks needed to pass"), { target: { value: "9" } });
}

describe("AssessmentSetupPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    vi.mocked(listClasses).mockResolvedValue([
      { id: "class-1", name: "Class 8", status: "ACTIVE" },
    ] as never);
    vi.mocked(listSections).mockResolvedValue([
      { id: "section-1", classId: "class-1", name: "Section A", status: "ACTIVE" },
    ] as never);
    vi.mocked(listSubjectOfferings).mockResolvedValue([
      {
        id: "offering-1",
        subjectPlanId: "plan-1",
        subjectName: "Mathematics",
        sectionId: "section-1",
        status: "ACTIVE",
      },
      {
        id: "offering-batch-1",
        subjectPlanId: "plan-1",
        subjectName: "Physics",
        subjectBatchId: "batch-1",
        status: "ACTIVE",
      },
    ] as never);
    vi.mocked(listSubjectPlans).mockResolvedValue([
      { id: "plan-1", academicLevelId: "class-1", status: "ACTIVE" },
    ] as never);
    vi.mocked(listSubjectBatches).mockResolvedValue([
      {
        id: "batch-1",
        name: "Semester 1 · Group A",
        academicLevelId: "class-1",
        status: "ACTIVE",
      },
    ] as never);
    vi.mocked(listAssessmentDefinitionPage).mockResolvedValue({
      items: [],
      page: 1,
      pageSize: 25,
      total: 0,
      totalPages: 1,
    });
  });

  afterEach(cleanup);

  it("shows a newly saved draft immediately and clears filters that could hide it", async () => {
    const user = userEvent.setup();
    vi.mocked(saveAssessmentDefinition).mockResolvedValue(savedAssessment);
    vi.mocked(listAssessmentDefinitionPage)
      .mockResolvedValueOnce({ items: [], page: 1, pageSize: 25, total: 0, totalPages: 1 })
      .mockResolvedValue({
        items: [savedAssessment],
        page: 1,
        pageSize: 25,
        total: 1,
        totalPages: 1,
      });

    render(<AssessmentSetupPage />);
    await user.click(await screen.findByRole("button", { name: "Create examination or test" }));
    await completeRequiredFields();
    await user.click(screen.getByRole("button", { name: "Save draft" }));

    expect(vi.mocked(saveAssessmentDefinition)).toHaveBeenCalledWith(
      expect.objectContaining({
        assessmentKind: "INSTITUTION_TEST",
        deliveryMode: "OFFLINE",
        subjectOfferingId: "offering-1",
      }),
    );

    expect(await screen.findByText(/Unit Test 3.*saved as a draft/i)).toBeInTheDocument();
    expect(screen.getByLabelText("Search examinations and tests")).toHaveValue("Unit Test 3");
    const table = screen.getByRole("table");
    expect(within(table).getByText("Unit Test 3")).toBeInTheDocument();
    expect(within(table).getByText("Draft setup")).toBeInTheDocument();
  });

  it("keeps save errors visible inside the open assessment form", async () => {
    const user = userEvent.setup();
    vi.mocked(saveAssessmentDefinition).mockRejectedValue(
      new Error("Assessment dates overlap an existing test"),
    );

    render(<AssessmentSetupPage />);
    await user.click(await screen.findByRole("button", { name: "Create examination or test" }));
    await completeRequiredFields();
    await user.click(screen.getByRole("button", { name: "Save draft" }));

    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent(
        "Assessment dates overlap an existing test",
      ),
    );
    expect(screen.getByRole("heading", { name: "Create examination or test" })).toBeInTheDocument();
  });

  it("shows course-group subject offerings for higher-education levels", async () => {
    const user = userEvent.setup();
    render(<AssessmentSetupPage />);
    await user.click(await screen.findByRole("button", { name: "Create examination or test" }));
    fireEvent.change(screen.getByLabelText("Class / course level"), {
      target: { value: "class-1" },
    });

    expect(
      await screen.findByRole("option", { name: "Physics · Semester 1 · Group A" }),
    ).toBeInTheDocument();
  });

  it("requests the next assessment page from the server", async () => {
    const user = userEvent.setup();
    vi.mocked(listAssessmentDefinitionPage)
      .mockResolvedValueOnce({
        items: [savedAssessment],
        page: 1,
        pageSize: 25,
        total: 26,
        totalPages: 2,
      })
      .mockResolvedValueOnce({
        items: [],
        page: 2,
        pageSize: 25,
        total: 26,
        totalPages: 2,
      });

    render(<AssessmentSetupPage />);
    expect(await screen.findByText("Showing 1–25 of 26")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Next" }));
    await waitFor(() =>
      expect(vi.mocked(listAssessmentDefinitionPage)).toHaveBeenLastCalledWith(
        expect.objectContaining({ page: 2, pageSize: 25 }),
      ),
    );
    expect(await screen.findByText("Showing 26–26 of 26")).toBeInTheDocument();
  });

  it("applies examination filters on the server and clears them together", async () => {
    const user = userEvent.setup();
    render(<AssessmentSetupPage />);
    await screen.findByRole("button", { name: "Create examination or test" });

    await user.selectOptions(screen.getByLabelText("Examination or test type"), "EXAMINATION");
    await user.selectOptions(screen.getByLabelText("Delivery mode"), "ONLINE");
    fireEvent.change(screen.getByLabelText("Examination date from"), {
      target: { value: "2026-10-01" },
    });
    fireEvent.change(screen.getByLabelText("Examination date to"), {
      target: { value: "2026-10-31" },
    });

    await waitFor(() =>
      expect(listAssessmentDefinitionPage).toHaveBeenLastCalledWith(
        expect.objectContaining({
          assessmentKind: "EXAMINATION",
          deliveryMode: "ONLINE",
          dateFrom: "2026-10-01",
          dateTo: "2026-10-31",
          page: 1,
        }),
      ),
    );

    await user.click(screen.getByRole("button", { name: "Clear all filters" }));
    expect(screen.getByLabelText("Examination or test type")).toHaveValue("ALL");
    expect(screen.getByLabelText("Delivery mode")).toHaveValue("ALL");
    expect(screen.getByLabelText("Examination date from")).toHaveValue("");
    expect(screen.getByLabelText("Examination date to")).toHaveValue("");
  });

  it("deletes a draft after explicit confirmation", async () => {
    const user = userEvent.setup();
    vi.spyOn(window, "confirm").mockReturnValue(true);
    vi.mocked(deleteAssessmentDefinition).mockResolvedValue(true);
    vi.mocked(listAssessmentDefinitionPage)
      .mockResolvedValueOnce({
        items: [savedAssessment],
        page: 1,
        pageSize: 25,
        total: 1,
        totalPages: 1,
      })
      .mockResolvedValue({ items: [], page: 1, pageSize: 25, total: 0, totalPages: 1 });

    render(<AssessmentSetupPage />);
    await user.click(await screen.findByRole("button", { name: "Delete Unit Test 3" }));

    expect(window.confirm).toHaveBeenCalledWith(
      "Delete the draft “Unit Test 3”? This cannot be undone.",
    );
    expect(deleteAssessmentDefinition).toHaveBeenCalledWith({
      id: savedAssessment.id,
      expectedVersion: savedAssessment.version,
    });
    expect(await screen.findByText("“Unit Test 3” was deleted.")).toBeInTheDocument();
  });
});
