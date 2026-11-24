import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import { listClasses, listSections } from "../../academic-structure/api/academic-structure.api";
import { listAssessmentDefinitionPage } from "../../assessments/api/assessments.api";
import { listStudentPage } from "../../students/api/students.api";
import { AdminReportsPage } from "./admin-reports-page";

const renderPage = () =>
  render(
    <MemoryRouter>
      <AdminReportsPage />
    </MemoryRouter>,
  );

vi.mock("../../students/api/students.api", () => ({ listStudentPage: vi.fn() }));
vi.mock("../../staff/api/staff.api", () => ({ listEmployeePage: vi.fn() }));
vi.mock("../../admissions/api/applications.api", () => ({ listApplicationPage: vi.fn() }));
vi.mock("../../assessments/api/assessments.api", () => ({ listAssessmentDefinitionPage: vi.fn() }));
vi.mock("../../teacher-department/api/teacher-department.api", () => ({
  getTeacherLeadershipWorkspace: vi.fn(),
}));
vi.mock("../../academic-structure/api/academic-structure.api", () => ({
  listPrograms: vi.fn(),
  listClasses: vi.fn(),
  listSections: vi.fn(),
  listSubjects: vi.fn(),
}));
vi.mock("../../access-control/api/access.api", () => ({
  listIdentityUserPage: vi.fn(),
  listIdentityRolePage: vi.fn(),
  listIdentityAssignmentPage: vi.fn(),
}));
vi.mock("../../tenant-settings/model/selected-campus-provider", () => ({
  useSelectedCampus: () => ({ selectedCampus: { id: "campus-1", name: "Main Campus" } }),
}));
vi.mock("../../tenant-settings/model/selected-academic-year-provider", () => ({
  useSelectedAcademicYear: () => ({ selectedAcademicYear: { id: "year-1", name: "2026-27" } }),
}));

describe("AdminReportsPage", () => {
  afterEach(cleanup);

  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    vi.mocked(listClasses).mockResolvedValue([
      {
        id: "class-1",
        campusId: "campus-1",
        programId: "program-1",
        code: "C1",
        name: "Class 1",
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
    vi.mocked(listStudentPage).mockResolvedValue({
      items: [
        {
          id: "student-1",
          admissionApplicationId: "application-1",
          admissionNumber: "A001",
          registrationNumber: "R001",
          name: "Ananya Rao",
          phone: "9000000000",
          guardian: { name: "Meera Rao", phone: "9111111111" },
          status: "ACTIVE",
          createdAt: "2026-06-01T00:00:00.000Z",
          updatedAt: "2026-06-01T00:00:00.000Z",
          enrollment: {
            id: "enrollment-1",
            campusId: "campus-1",
            academicYearId: "year-1",
            programId: "program-1",
            classId: "class-1",
            sectionId: "section-1",
            status: "ACTIVE",
            enrolledAt: "2026-06-01T00:00:00.000Z",
          },
        },
      ],
      overall: { total: 1, active: 1, inactive: 0, missingSection: 0 },
      page: 1,
      pageSize: 100,
      total: 1,
      totalPages: 1,
      sortBy: "name",
      sortDirection: "ASC",
    });
  });

  it("does not fetch report records until Generate report is selected", async () => {
    const user = userEvent.setup();
    renderPage();

    expect(screen.getByRole("heading", { name: "Report Centre" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "My Reports" })).toBeInTheDocument();
    expect(screen.getByText("Report not generated")).toBeInTheDocument();
    expect(listStudentPage).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Student Master Report" }));
    expect(listStudentPage).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Generate report" }));

    await waitFor(() => expect(listStudentPage).toHaveBeenCalledTimes(1));
    expect(await screen.findByRole("cell", { name: "Ananya Rao" })).toBeInTheDocument();
    expect(screen.getByText(/1 records/)).toBeInTheDocument();
  });

  it("filters generated report rows and resets all result filters", async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(screen.getByRole("button", { name: "Student Master Report" }));
    await user.click(screen.getByRole("button", { name: "Generate report" }));
    await screen.findByRole("cell", { name: "Ananya Rao" });

    await user.type(screen.getByLabelText("Search report records"), "missing student");
    expect(screen.getByText("No matching records")).toBeInTheDocument();
    expect(screen.getByText(/0 of 1 records/)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Clear all filters" }));
    expect(screen.getByLabelText("Search report records")).toHaveValue("");
    expect(screen.getByRole("cell", { name: "Ananya Rao" })).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText("Filter by Status"), "ACTIVE");
    expect(screen.getByRole("cell", { name: "Ananya Rao" })).toBeInTheDocument();
  });

  it("shows only reports that can currently be generated", async () => {
    const user = userEvent.setup();
    renderPage();

    await user.selectOptions(screen.getByLabelText("Report category"), "Class Tests & Assessments");

    expect(
      screen.getByRole("button", { name: "Class Test & Assessment Schedule" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Formal examination reports" })).toBeInTheDocument();
    expect(
      screen.getByText(
        /schedules, rooms, staff, candidates, attendance, evaluation, results and approvals/i,
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Browse formal examination reports/i }),
    ).toHaveAttribute("href", "/admin/examinations/reports");
    await user.click(screen.getByRole("button", { name: "Class Test & Assessment Schedule" }));
    expect(screen.getByRole("button", { name: "Generate report" })).toBeEnabled();
    expect(listAssessmentDefinitionPage).not.toHaveBeenCalled();
  });

  it("gives tenant administrators the institution reports used by academic leadership", async () => {
    const user = userEvent.setup();
    renderPage();

    await user.selectOptions(screen.getByLabelText("Report category"), "Academic Reports");

    expect(
      screen.getByRole("button", { name: "Institution Academic Summary" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Faculty Workload Report" })).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Attendance Completion Report" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Assessment Performance Report" }),
    ).toBeInTheDocument();
  });

  it("generates a report-specific student status summary", async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(screen.getByRole("button", { name: "Student Status Report" }));
    await user.click(screen.getByRole("button", { name: "Generate report" }));

    expect(await screen.findByRole("columnheader", { name: "Students" })).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "ACTIVE" })).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "1" })).toBeInTheDocument();
  });
});
