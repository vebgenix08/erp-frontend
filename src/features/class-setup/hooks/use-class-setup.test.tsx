import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  getClassSetupWorkspace,
  listAcademicResponsibilities,
  listCurriculumSubjects,
  listEmployeeCampusAssignments,
  listSubjectCatalogue,
  listSubjectComponents,
  listSubjectPlans,
  listTeacherEligibility,
} from "../../academic-planning/api/academic-planning.api";
import { listClasses, listPrograms } from "../../academic-structure/api/academic-structure.api";
import { listEmployees } from "../../staff/api/staff.api";
import { listStudents } from "../../students/api/students.api";
import { listCampusAcademicUnits } from "../../tenant-settings/api/settings.api";
import { useClassSetup } from "./use-class-setup";

const state = vi.hoisted(() => ({
  academicYear: { id: "year-2026", startDate: "2026-06-01", name: "2026-27" },
  campus: { id: "campus-1", name: "QA Campus" },
}));

vi.mock("../../academic-structure/api/academic-structure.api", () => ({
  listClasses: vi.fn(),
  listPrograms: vi.fn(),
}));
vi.mock("../../academic-planning/api/academic-planning.api", () => ({
  activateSubjectPlan: vi.fn(),
  addAcademicResponsibility: vi.fn(),
  addTeacherEligibility: vi.fn(),
  addTimetableEntry: vi.fn(),
  assignEmployeeCampus: vi.fn(),
  assignOfferingTeacher: vi.fn(),
  createSubjectPlan: vi.fn(),
  createTimetableRevision: vi.fn(),
  deactivateTimetableEntry: vi.fn(),
  getClassSetupWorkspace: vi.fn(),
  listAcademicResponsibilities: vi.fn(),
  listCurriculumSubjects: vi.fn(),
  listEmployeeCampusAssignments: vi.fn(),
  listSubjectCatalogue: vi.fn(),
  listSubjectComponents: vi.fn(),
  listSubjectPlans: vi.fn(),
  listTeacherEligibility: vi.fn(),
  generateClassTimetable: vi.fn(),
  publishTimetable: vi.fn(),
  removeClassSetupSubject: vi.fn(),
  saveClassSetupTiming: vi.fn(),
  updateClassSetupSubject: vi.fn(),
  updateTimetableEntry: vi.fn(),
  validateTimetable: vi.fn(),
}));
vi.mock("../../staff/api/staff.api", () => ({ listEmployees: vi.fn() }));
vi.mock("../../students/api/students.api", () => ({
  generateClassRegistrationNumbers: vi.fn(),
  generateSectionRollNumbers: vi.fn(),
  listStudents: vi.fn(),
  setClassRepresentative: vi.fn(),
}));
vi.mock("../../tenant-settings/api/settings.api", () => ({
  listCampusAcademicUnits: vi.fn(),
}));
vi.mock("../../tenant-settings/model/selected-academic-year-provider", () => ({
  useSelectedAcademicYear: () => ({ selectedAcademicYear: state.academicYear }),
}));
vi.mock("../../tenant-settings/model/selected-campus-provider", () => ({
  useSelectedCampus: () => ({ selectedCampus: state.campus }),
}));

const nursery = { id: "class-nursery", code: "CLASS-001", name: "Nursery", status: "ACTIVE" };
const gradeOne = { id: "class-grade-1", code: "GRADE-01", name: "Grade 1", status: "ACTIVE" };
const sectionA = { id: "section-a", code: "A", name: "Section A" };
const sectionB = { id: "section-b", code: "B", name: "Section B" };

describe("useClassSetup route selection", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    state.academicYear = { id: "year-2026", startDate: "2026-06-01", name: "2026-27" };
    vi.mocked(listCampusAcademicUnits).mockResolvedValue([]);
    vi.mocked(listPrograms).mockResolvedValue([]);
    vi.mocked(listClasses).mockResolvedValue([nursery, gradeOne] as never);
    vi.mocked(getClassSetupWorkspace).mockImplementation(
      async ({ classId }) =>
        ({
          sections: classId === gradeOne.id ? [sectionA, sectionB] : [sectionA],
          offerings: [],
          assignments: [],
        }) as never,
    );
    vi.mocked(listEmployees).mockResolvedValue([]);
    vi.mocked(listStudents).mockResolvedValue([] as never);
    vi.mocked(listAcademicResponsibilities).mockResolvedValue([]);
    vi.mocked(listCurriculumSubjects).mockResolvedValue([]);
    vi.mocked(listSubjectCatalogue).mockResolvedValue([]);
    vi.mocked(listSubjectComponents).mockResolvedValue([]);
    vi.mocked(listSubjectPlans).mockResolvedValue([]);
    vi.mocked(listTeacherEligibility).mockResolvedValue([]);
    vi.mocked(listEmployeeCampusAssignments).mockResolvedValue([]);
  });

  afterEach(cleanup);

  it("keeps the chosen class and section when academic-year data reloads", async () => {
    const { result, rerender } = renderHook(
      () => ({ setup: useClassSetup(), location: useLocation() }),
      {
        wrapper: ({ children }) => (
          <MemoryRouter initialEntries={["/admin/settings/class-setup?class=class-001"]}>
            {children}
          </MemoryRouter>
        ),
      },
    );

    await waitFor(() => expect(result.current.setup.classId).toBe(nursery.id), { timeout: 2000 });
    await act(async () => {
      await result.current.setup.selectClass(gradeOne.id);
    });
    act(() => result.current.setup.selectSection(sectionB.id));

    expect(new URLSearchParams(result.current.location.search).get("class")).toBe("grade-01");
    expect(new URLSearchParams(result.current.location.search).get("section")).toBe("b");

    state.academicYear = { id: "year-2027", startDate: "2027-06-01", name: "2027-28" };
    rerender();

    await waitFor(() =>
      expect(getClassSetupWorkspace).toHaveBeenLastCalledWith({
        campusId: "campus-1",
        academicYearId: "year-2027",
        classId: gradeOne.id,
      }),
    );
    await waitFor(() => expect(result.current.setup.sectionId).toBe(sectionB.id));
    expect(new URLSearchParams(result.current.location.search).get("class")).toBe("grade-01");
    expect(new URLSearchParams(result.current.location.search).get("section")).toBe("b");
  });
});
