import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { listClasses, listPrograms } from "../../academic-structure/api/academic-structure.api";
import { listCampusAcademicUnits } from "../../tenant-settings/api/settings.api";
import {
  listCurricula,
  listCurriculumSubjects,
  listSubjectCatalogue,
  listSubjectComponents,
} from "../api/academic-planning.api";
import { CurriculumSubjectManagement } from "./curriculum-subject-management";

vi.mock("../../academic-structure/api/academic-structure.api", () => ({
  listClasses: vi.fn(),
  listPrograms: vi.fn(),
}));

vi.mock("../../tenant-settings/api/settings.api", () => ({
  listCampusAcademicUnits: vi.fn(),
}));

vi.mock("../api/academic-planning.api", () => ({
  createCurriculum: vi.fn(),
  createCurriculumSubject: vi.fn(),
  createSubjectCatalogueItem: vi.fn(),
  createSubjectComponent: vi.fn(),
  deactivateCurriculumSubject: vi.fn(),
  deactivateSubjectComponent: vi.fn(),
  listCurricula: vi.fn(),
  listCurriculumSubjects: vi.fn(),
  listSubjectCatalogue: vi.fn(),
  listSubjectComponents: vi.fn(),
}));

vi.mock("../../tenant-settings/model/selected-campus-provider", () => ({
  useSelectedCampus: () => ({
    selectedCampus: { id: "campus-1", name: "Aarohan North Learning Campus" },
    loading: false,
    error: null,
  }),
}));

const unit = {
  id: "unit-1",
  tenantId: "tenant-1",
  campusId: "campus-1",
  code: "SCHOOL",
  name: "Aarohan North School",
  type: "SCHOOL",
  curriculumOrAffiliationId: "curriculum-1",
  status: "ACTIVE",
  createdAt: "2026-12-10T00:00:00.000Z",
  updatedAt: "2026-12-10T00:00:00.000Z",
} as const;

const curriculum = {
  id: "curriculum-1",
  code: "CBSE",
  name: "CBSE",
  type: "SCHOOL_BOARD",
  authorityName: "CBSE",
  status: "ACTIVE",
};

const program = {
  id: "program-1",
  campusId: "campus-1",
  academicUnitId: "unit-1",
  code: "PRIMARY",
  name: "Primary School",
  status: "ACTIVE",
} as const;

const academicClass = {
  id: "class-1",
  campusId: "campus-1",
  programId: "program-1",
  code: "CLASS-1",
  name: "Class 1",
  status: "ACTIVE",
} as const;

describe("CurriculumSubjectManagement", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(listCampusAcademicUnits).mockResolvedValue([unit]);
    vi.mocked(listCurricula).mockResolvedValue([curriculum]);
    vi.mocked(listPrograms).mockResolvedValue([program]);
    vi.mocked(listClasses).mockResolvedValue([academicClass]);
    vi.mocked(listSubjectCatalogue).mockResolvedValue([]);
    vi.mocked(listCurriculumSubjects).mockResolvedValue([]);
    vi.mocked(listSubjectComponents).mockResolvedValue([]);
  });

  afterEach(cleanup);

  it("loads once, limits subject lookup to the selected class, and avoids an unnecessary component request", async () => {
    render(<CurriculumSubjectManagement />);

    expect(
      await screen.findByRole("button", { name: "Add curriculum subject" }),
    ).toBeInTheDocument();
    await new Promise((resolve) => window.setTimeout(resolve, 40));

    expect(listCampusAcademicUnits).toHaveBeenCalledTimes(1);
    expect(listCurricula).toHaveBeenCalledTimes(1);
    expect(listClasses).toHaveBeenCalledTimes(1);
    expect(listPrograms).toHaveBeenCalledTimes(1);
    expect(listSubjectCatalogue).toHaveBeenCalledTimes(1);
    expect(listCurriculumSubjects).toHaveBeenCalledTimes(1);
    expect(listCurriculumSubjects).toHaveBeenCalledWith({
      academicUnitId: "unit-1",
      academicLevelId: "class-1",
      curriculumId: "curriculum-1",
      status: "ACTIVE",
    });
    expect(listSubjectComponents).not.toHaveBeenCalled();
  });

  it("shows a retryable load error instead of claiming academic setup is incomplete", async () => {
    const user = userEvent.setup();
    vi.mocked(listCampusAcademicUnits)
      .mockRejectedValueOnce(new Error("The service is temporarily busy."))
      .mockResolvedValue([unit]);

    render(<CurriculumSubjectManagement />);

    expect(await screen.findByText("The service is temporarily busy.")).toBeInTheDocument();
    expect(screen.queryByText("Academic setup is incomplete")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Try again" }));

    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Add curriculum subject" })).toBeInTheDocument();
    });
    expect(listCampusAcademicUnits).toHaveBeenCalledTimes(2);
  });
});
