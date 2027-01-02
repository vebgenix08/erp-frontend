import { act, cleanup, render, renderHook, waitFor } from "@testing-library/react";
import { createMemoryRouter, MemoryRouter, RouterProvider, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  getClassSetupWorkspace,
  listAcademicResponsibilities,
  listCurriculumSubjects,
  listEmployeeCampusAssignments,
  listSubjectCatalogue,
  listSubjectComponents,
  listSubjectPlans,
} from "../../academic-planning/api/academic-planning.api";
import { listClasses, listPrograms } from "../../academic-structure/api/academic-structure.api";
import { listActiveTeachingNames, listEmployees } from "../../staff/api/staff.api";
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
  generateClassTimetable: vi.fn(),
  publishTimetable: vi.fn(),
  removeClassSetupSubject: vi.fn(),
  saveClassSetupTiming: vi.fn(),
  updateClassSetupSubject: vi.fn(),
  updateTimetableEntry: vi.fn(),
  validateTimetable: vi.fn(),
}));
vi.mock("../../staff/api/staff.api", () => ({
  listActiveTeachingNames: vi.fn(),
  listEmployees: vi.fn(),
}));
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
const gradeOne = { id: "class-grade-1", code: "CLASS-001", name: "Grade 1", status: "ACTIVE" };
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
    vi.mocked(listEmployeeCampusAssignments).mockResolvedValue([]);
  });

  afterEach(cleanup);

  it("defers subject data and retries an editor failure without reloading the class", async () => {
    const { result } = renderHook(() => useClassSetup(true), {
      wrapper: ({ children }) => <MemoryRouter>{children}</MemoryRouter>,
    });
    await waitFor(() => expect(result.current.workspace).toBeTruthy());
    for (const query of [
      listSubjectPlans,
      listCurriculumSubjects,
      listSubjectCatalogue,
      listSubjectComponents,
    ]) {
      expect(query).not.toHaveBeenCalled();
    }
    vi.mocked(listSubjectPlans).mockRejectedValueOnce(new Error("Unavailable"));
    act(() => result.current.requestSubjects());
    await waitFor(() => expect(result.current.subjectState).toBe("failed"));
    act(() => result.current.requestSubjects());
    await waitFor(() => expect(result.current.subjectState).toBe("ready"));
    expect(listSubjectPlans).toHaveBeenCalledTimes(2);
    expect(getClassSetupWorkspace).toHaveBeenCalledTimes(1);
  });

  it("retries a failed hierarchy request when there is no selected class", async () => {
    vi.mocked(listClasses).mockRejectedValueOnce(new Error("Unavailable"));
    const { result } = renderHook(() => useClassSetup(true), {
      wrapper: ({ children }) => <MemoryRouter>{children}</MemoryRouter>,
    });
    await waitFor(() => expect(result.current.error).toBe("Unavailable"));
    await act(() => result.current.refresh());
    await waitFor(() => expect(result.current.workspace).toBeTruthy());
    expect(result.current.error).toBeNull();
    expect(listClasses).toHaveBeenCalledTimes(2);
  });

  it.each([true, false])(
    "resolves only assigned visiting names with tenant read access (%s)",
    async (authorized) => {
      vi.mocked(getClassSetupWorkspace).mockResolvedValueOnce({
        sections: [sectionA],
        offerings: [],
        assignments: [{ employeeId: "visiting", status: "ACTIVE" }],
      } as never);
      vi.mocked(listEmployeeCampusAssignments).mockResolvedValue([
        {
          employeeId: "visiting",
          campusId: "campus-1",
          availableForTeaching: true,
          status: "ACTIVE",
        },
      ] as never);
      vi.mocked(listActiveTeachingNames).mockResolvedValue([
        { id: "visiting", fullName: "Ananya Rao" },
        { id: "unrelated", fullName: "Devika Nair" },
      ]);
      const { result } = renderHook(() => useClassSetup(authorized), {
        wrapper: ({ children }) => <MemoryRouter>{children}</MemoryRouter>,
      });
      await waitFor(() => expect(result.current.workspace).toBeTruthy());
      expect(result.current.employeeNames.get("visiting")).toBe(
        authorized ? "Ananya Rao" : undefined,
      );
      expect(result.current.employeeNames.has("unrelated")).toBe(false);
      expect(result.current.teachingEmployees).toHaveLength(0);
      expect(listActiveTeachingNames).toHaveBeenCalledTimes(authorized ? 1 : 0);
    },
  );

  it("stays on the next page when Class Setup finishes loading after navigation", async () => {
    let finish!: () => void;
    const pending = new Promise<Awaited<ReturnType<typeof getClassSetupWorkspace>>>((resolve) => {
      finish = () => resolve({ sections: [sectionA], offerings: [], assignments: [] } as never);
    });
    vi.mocked(getClassSetupWorkspace).mockReturnValueOnce(pending);
    function ClassPage() {
      useClassSetup();
      return null;
    }
    const next = "/admin/setup/academic-structure";
    const router = createMemoryRouter(
      [
        { path: "/admin/academics/class-setup", element: <ClassPage /> },
        { path: next, element: <div>Academic Setup</div> },
      ],
      { initialEntries: ["/admin/academics/class-setup"] },
    );
    render(<RouterProvider router={router} />);
    await waitFor(() => expect(getClassSetupWorkspace).toHaveBeenCalled());
    await act(async () => {
      await router.navigate(next);
    });
    await act(async () => {
      finish();
      await pending;
    });
    expect(router.state.location.pathname).toBe(next);
    expect(router.state.location.search).toBe("");
    router.dispose();
  });

  it("keeps the chosen class and section across a fast year switch and stale response", async () => {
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
    let resolveStaleWorkspace!: (value: unknown) => void;
    const staleWorkspace = new Promise<unknown>((resolve) => {
      resolveStaleWorkspace = resolve;
    });
    vi.mocked(getClassSetupWorkspace).mockImplementation(async ({ classId, academicYearId }) => {
      if (classId === gradeOne.id && academicYearId === "year-2026") return staleWorkspace as never;
      return {
        sections: classId === gradeOne.id ? [sectionA, sectionB] : [sectionA],
        offerings: [],
        assignments: [],
        currentVersion: { id: academicYearId },
      } as never;
    });

    let pendingSelection!: Promise<void>;
    act(() => {
      pendingSelection = result.current.setup.selectClass(gradeOne.id);
    });
    expect(new URLSearchParams(result.current.location.search).get("class")).toBe("class-001");
    expect(new URLSearchParams(result.current.location.search).get("section")).toBeNull();

    await waitFor(() =>
      expect(getClassSetupWorkspace).toHaveBeenLastCalledWith({
        campusId: "campus-1",
        academicYearId: "year-2026",
        classId: gradeOne.id,
      }),
    );

    // The class's human-readable route key is intentionally duplicated. The reload must use
    // the stable class ID held in memory instead of resolving the URL key back to Nursery.
    state.academicYear = { id: "year-2027", startDate: "2027-06-01", name: "2027-28" };
    rerender();

    await waitFor(() =>
      expect(getClassSetupWorkspace).toHaveBeenLastCalledWith({
        campusId: "campus-1",
        academicYearId: "year-2027",
        classId: gradeOne.id,
      }),
    );
    await waitFor(() =>
      expect(result.current.setup.workspace?.currentVersion?.id).toBe("year-2027"),
    );
    act(() => result.current.setup.selectSection(sectionB.id));
    expect(result.current.setup.sectionId).toBe(sectionB.id);
    expect(new URLSearchParams(result.current.location.search).get("class")).toBe("class-001");
    expect(new URLSearchParams(result.current.location.search).get("section")).toBe("b");

    await act(async () => {
      resolveStaleWorkspace({
        sections: [sectionA, sectionB],
        offerings: [],
        assignments: [],
        currentVersion: { id: "year-2026-stale" },
      });
      await pendingSelection;
    });
    expect(result.current.setup.workspace?.currentVersion?.id).toBe("year-2027");
    expect(result.current.setup.sectionId).toBe(sectionB.id);
  });
});
