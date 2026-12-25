import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { listClasses, listPrograms } from "../../academic-structure/api/academic-structure.api";
import { listCampusAcademicUnits } from "../../tenant-settings/api/settings.api";
import {
  createCurriculum,
  createCurriculumSubject,
  saveCourseCode,
  createSubjectComponent,
  listCurricula,
  listCurriculumSubjects,
  listSubjectCatalogue,
  listSubjectComponents,
} from "../api/academic-planning.api";
vi.mock("../../session/model/session-provider", () => ({ useSession: () => ({ session: {} }) }));
vi.mock("../../session/api/session.api", () => ({ hasSessionPermission: () => true }));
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
  saveCourseCode: vi.fn(),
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
  curriculumOrAffiliationId: "CBSE",
  status: "ACTIVE",
  createdAt: "2026-12-10T00:00:00.000Z",
  updatedAt: "2026-12-10T00:00:00.000Z",
} as const;

const curriculum = {
  id: "curriculum-1",
  code: "CUR-123ABC",
  name: "CBSE",
  type: "CBSE",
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

const secondClass = {
  ...academicClass,
  id: "class-2",
  code: "CLASS-2",
  name: "Class 2",
} as const;

const english = {
  id: "catalogue-english",
  code: "ENG",
  name: "English",
  status: "ACTIVE",
  version: 1,
} as const;

const secondClassEnglish = {
  id: "curriculum-subject-class-2-english",
  academicUnitId: unit.id,
  curriculumId: curriculum.id,
  programId: program.id,
  academicLevelId: secondClass.id,
  subjectCatalogueId: english.id,
  subjectCategory: "CORE",
  isMandatory: true,
  status: "ACTIVE",
  version: 1,
} as const;

const firstClassEnglish = {
  ...secondClassEnglish,
  id: "curriculum-subject-class-1-english",
  academicLevelId: academicClass.id,
} as const;

describe("CurriculumSubjectManagement", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(listCampusAcademicUnits).mockResolvedValue([unit]);
    vi.mocked(listCurricula).mockResolvedValue([curriculum]);
    vi.mocked(listPrograms).mockResolvedValue([program]);
    vi.mocked(listClasses).mockResolvedValue([academicClass, secondClass]);
    vi.mocked(listSubjectCatalogue).mockResolvedValue([]);
    vi.mocked(listCurriculumSubjects).mockResolvedValue([]);
    vi.mocked(listSubjectComponents).mockResolvedValue([]);
  });

  afterEach(cleanup);
  it("keeps existing subjects visible after an affiliation change without adding unrelated curriculum options", async () => {
    const original = {
      ...curriculum,
      id: "independent",
      name: "Independent Curriculum",
      type: "OTHER",
      authorityName: "Unspecified",
    };
    vi.mocked(listCurricula).mockResolvedValue([original, curriculum]);
    vi.mocked(listSubjectCatalogue).mockResolvedValue([english]);
    vi.mocked(listCurriculumSubjects).mockResolvedValue([
      { ...firstClassEnglish, curriculumId: original.id },
    ]);
    render(<CurriculumSubjectManagement />);
    expect(await screen.findByText("Independent Curriculum")).toBeVisible();
    expect(screen.getByLabelText("Curriculum")).toHaveValue(curriculum.id);
    expect(screen.queryByRole("option", { name: /Independent Curriculum/ })).toBeNull();
    expect(screen.getByRole("button", { name: "Add course code for English" })).toBeVisible();
  });
  it("edits and clears the course code for the chosen curriculum record", async () => {
    const user = userEvent.setup();
    vi.mocked(listSubjectCatalogue).mockResolvedValue([english]);
    vi.mocked(listCurriculumSubjects).mockResolvedValue([firstClassEnglish]);
    const coded = { ...firstClassEnglish, localSubjectCode: "ENG101", version: 2 };
    vi.mocked(saveCourseCode)
      .mockResolvedValueOnce(coded)
      .mockResolvedValueOnce({ ...firstClassEnglish, version: 3 });
    render(<CurriculumSubjectManagement />);
    await user.click(await screen.findByRole("button", { name: "Add course code for English" }));
    await user.type(screen.getByLabelText("Course code"), "ENG101");
    await user.click(screen.getByRole("button", { name: "Save code" }));
    expect(await screen.findByText("ENG101")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Edit course code for English" }));
    await user.clear(screen.getByLabelText("Course code"));
    await user.click(screen.getByRole("button", { name: "Save code" }));
    expect(await screen.findByText("Course code removed.")).toBeVisible();
    expect(saveCourseCode).toHaveBeenLastCalledWith(coded, "");
  });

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
      programId: program.id,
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

  it("matches the campus affiliation to its curriculum and hides generated reference codes", async () => {
    const unrelated = {
      id: "curriculum-independent",
      code: "CUR-987XYZ",
      name: "Independent Curriculum",
      type: "OTHER",
      authorityName: "Independent",
      status: "ACTIVE",
    };
    vi.mocked(listCurricula).mockResolvedValue([unrelated, curriculum]);

    render(<CurriculumSubjectManagement />);

    await screen.findByRole("button", { name: "Add curriculum subject" });
    const curriculumSelect = screen.getByLabelText("Curriculum");
    expect(curriculumSelect).toHaveValue(curriculum.id);
    expect(screen.getByRole("option", { name: "CBSE" })).toBeInTheDocument();
    expect(
      screen.queryByRole("option", { name: /Independent Curriculum/ }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole("option", { name: /CUR-123ABC/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("option", { name: /CUR-987XYZ/ })).not.toBeInTheDocument();
    expect(listCurriculumSubjects).toHaveBeenCalledWith({
      academicUnitId: unit.id,
      academicLevelId: academicClass.id,
      programId: program.id,
      status: "ACTIVE",
    });
  });

  it("does not select an unrelated curriculum and offers to create the campus affiliation", async () => {
    const user = userEvent.setup();
    const unrelated = {
      id: "curriculum-independent",
      code: "CUR-987XYZ",
      name: "Independent Curriculum",
      type: "OTHER",
      authorityName: "Independent",
      status: "ACTIVE",
    };
    const created = {
      ...curriculum,
      id: "curriculum-cbse-created",
      code: "CUR-456DEF",
    };
    vi.mocked(listCurricula)
      .mockResolvedValueOnce([unrelated])
      .mockResolvedValueOnce([unrelated, created]);
    vi.mocked(createCurriculum).mockResolvedValue(created);

    render(<CurriculumSubjectManagement />);

    await screen.findByRole("button", { name: "Create CBSE curriculum" });
    expect(screen.getByLabelText("Curriculum")).toHaveValue("");
    expect(listCurriculumSubjects).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Create CBSE curriculum" }));

    await waitFor(() =>
      expect(createCurriculum).toHaveBeenCalledWith({
        name: "CBSE",
        type: "CBSE",
        authorityName: "CBSE",
      }),
    );
    await waitFor(() => expect(screen.getByLabelText("Curriculum")).toHaveValue(created.id));
    expect(
      await screen.findByText("CBSE curriculum is ready for Aarohan North School."),
    ).toBeInTheDocument();
    expect(listCurriculumSubjects).toHaveBeenCalledWith({
      academicUnitId: unit.id,
      academicLevelId: academicClass.id,
      programId: program.id,
      status: "ACTIVE",
    });
  });

  it("reloads class subjects when the selected class changes and does not flash a false empty state", async () => {
    const user = userEvent.setup();
    let resolveSecondClassSubjects!: (rows: (typeof secondClassEnglish)[]) => void;
    const secondClassRequest = new Promise<(typeof secondClassEnglish)[]>((resolve) => {
      resolveSecondClassSubjects = resolve;
    });
    vi.mocked(listSubjectCatalogue).mockResolvedValue([english]);
    vi.mocked(listCurriculumSubjects).mockImplementation(async (filter) =>
      filter?.academicLevelId === secondClass.id ? secondClassRequest : [],
    );

    render(<CurriculumSubjectManagement />);

    await screen.findByRole("button", { name: "Add curriculum subject" });
    await user.selectOptions(screen.getByLabelText("Class / level"), secondClass.id);

    expect(await screen.findByText("Loading curriculum subjects…")).toBeInTheDocument();
    expect(
      screen.queryByText("No curriculum subjects for this class yet."),
    ).not.toBeInTheDocument();

    resolveSecondClassSubjects([secondClassEnglish]);

    expect(await screen.findByText("English")).toBeInTheDocument();
    expect(listCurriculumSubjects).toHaveBeenLastCalledWith({
      academicUnitId: unit.id,
      academicLevelId: secondClass.id,
      programId: program.id,
      status: "ACTIVE",
    });
  });

  it("blocks adding a subject that is already configured for the selected class", async () => {
    const user = userEvent.setup();
    vi.mocked(listSubjectCatalogue).mockResolvedValue([english]);
    vi.mocked(listCurriculumSubjects).mockResolvedValue([firstClassEnglish]);

    render(<CurriculumSubjectManagement />);

    expect(await screen.findByText("English")).toBeInTheDocument();
    await user.type(screen.getByLabelText("Subject name"), "English");
    await user.click(screen.getByRole("button", { name: "Add curriculum subject" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "English is already assigned to Class 1.",
    );
    expect(createCurriculumSubject).not.toHaveBeenCalled();
  });

  it("adds an additional teaching component to an existing curriculum subject", async () => {
    const user = userEvent.setup();
    const theory = {
      id: "component-theory",
      curriculumSubjectId: firstClassEnglish.id,
      componentType: "THEORY",
      baselinePeriodsPerWeek: 4,
      workloadMultiplier: 1,
      preferredSessionLength: 1,
      requiresConsecutivePeriods: false,
      status: "ACTIVE",
    } as const;
    const lab = {
      ...theory,
      id: "component-lab",
      componentType: "LAB",
      baselinePeriodsPerWeek: 2,
    } as const;
    vi.mocked(listSubjectCatalogue).mockResolvedValue([english]);
    vi.mocked(listCurriculumSubjects).mockResolvedValue([firstClassEnglish]);
    vi.mocked(listSubjectComponents).mockResolvedValue([theory]);
    vi.mocked(createSubjectComponent).mockResolvedValue(lab);

    render(<CurriculumSubjectManagement />);

    expect(await screen.findByText("THEORY")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Add component" }));
    await user.selectOptions(screen.getAllByLabelText("Teaching component")[1]!, "LAB");
    await user.clear(screen.getAllByLabelText("Periods per week")[1]!);
    await user.type(screen.getAllByLabelText("Periods per week")[1]!, "2");
    await user.click(screen.getByRole("button", { name: "Save component" }));

    await waitFor(() => {
      expect(createSubjectComponent).toHaveBeenCalledWith({
        curriculumSubjectId: firstClassEnglish.id,
        componentType: "LAB",
        baselinePeriodsPerWeek: 2,
        preferredSessionLength: 1,
        workloadMultiplier: 1,
      });
    });
    expect(await screen.findByText("THEORY, LAB")).toBeInTheDocument();
    expect(screen.getByText("6")).toBeInTheDocument();
  });
});
