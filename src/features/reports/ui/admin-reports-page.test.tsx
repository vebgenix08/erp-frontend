import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import { listApplicationPage } from "../../admissions/api/applications.api";
import {
  listClasses,
  listPrograms,
  listSections,
} from "../../academic-structure/api/academic-structure.api";
import { listAssessmentDefinitionPage } from "../../assessments/api/assessments.api";
import type { AssessmentDefinition } from "../../assessments/model/assessment.types";
import {
  listAcademicRooms,
  listOfferingAssignments,
  listPeriodSlots,
  listSubjectBatches,
  listSubjectOfferings,
  listTeachingGroups,
  listTimetableConflicts,
  listTimetableEntries,
  listTimetableVersions,
} from "../../academic-planning/api/academic-planning.api";
import { listEmployeePage } from "../../staff/api/staff.api";
import { listStudentPage } from "../../students/api/students.api";
import { listCampuses, listCampusAcademicUnits } from "../../tenant-settings/api/settings.api";
import { listStudentDocumentPage } from "../../student-documents/api/student-documents.api";
import {
  getIdentityAccess,
  listIdentityAssignmentPage,
  listIdentityRolePage,
  listIdentityUserPage,
} from "../../access-control/api/access.api";
import { AdminReportsPage } from "./admin-reports-page";

const mockSession = vi.hoisted(() => ({
  permissions: ["*"] as string[],
  scopes: [{ scope: { scopeType: "TENANT", campusIds: [] as string[] } }],
}));

const renderPage = () =>
  render(
    <MemoryRouter>
      <AdminReportsPage />
    </MemoryRouter>,
  );

vi.mock("../../students/api/students.api", () => ({ listStudentPage: vi.fn() }));
vi.mock("../../student-documents/api/student-documents.api", () => ({
  listStudentDocumentPage: vi.fn(),
}));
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
  getIdentityAccess: vi.fn(),
  listIdentityUserPage: vi.fn(),
  listIdentityRolePage: vi.fn(),
  listIdentityAssignmentPage: vi.fn(),
}));
vi.mock("../../tenant-settings/api/settings.api", () => ({
  getNotificationPolicy: vi.fn(),
  listCampusAcademicUnits: vi.fn(),
  listCampuses: vi.fn(),
}));
vi.mock("../../tenant-settings/model/selected-campus-provider", () => ({
  useSelectedCampus: () => ({ selectedCampus: { id: "campus-1", name: "Main Campus" } }),
}));
vi.mock("../../tenant-settings/model/selected-academic-year-provider", () => ({
  useSelectedAcademicYear: () => ({ selectedAcademicYear: { id: "year-1", name: "2026-27" } }),
}));
vi.mock("../../session/model/session-provider", () => ({
  useSession: () => ({
    session: {
      user: {
        permissions: mockSession.permissions,
        scopes: mockSession.scopes,
        roles: [],
      },
    },
  }),
}));
vi.mock("../../academic-planning/api/academic-planning.api", () => ({
  listAcademicRooms: vi.fn(),
  listOfferingAssignments: vi.fn(),
  listPeriodSlots: vi.fn(),
  listSubjectBatches: vi.fn(),
  listSubjectOfferings: vi.fn(),
  listTeachingGroups: vi.fn(),
  listTimetableConflicts: vi.fn(),
  listTimetableEntries: vi.fn(),
  listTimetableVersions: vi.fn(),
}));

async function choose(
  user: ReturnType<typeof userEvent.setup>,
  trigger: HTMLElement,
  name: string,
) {
  await user.click(trigger);
  await user.click(await screen.findByRole("option", { name }));
}

describe("AdminReportsPage", () => {
  afterEach(cleanup);

  beforeEach(() => {
    vi.clearAllMocks();
    mockSession.permissions = ["*"];
    mockSession.scopes = [{ scope: { scopeType: "TENANT", campusIds: [] } }];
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
    vi.mocked(listSubjectBatches).mockResolvedValue([]);
    vi.mocked(listStudentPage).mockResolvedValue({
      items: [
        {
          id: "student-1",
          admissionApplicationId: "application-1",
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

    const classFilter = screen.getByLabelText("Filter report class");
    const sectionFilter = screen.getByLabelText("Filter report section");
    expect(sectionFilter).toBeDisabled();
    await choose(user, classFilter, "Class 1");
    expect(sectionFilter).toBeEnabled();
    await choose(user, sectionFilter, "Section A");
    expect(screen.getByRole("cell", { name: "Ananya Rao" })).toBeInTheDocument();

    await user.type(screen.getByLabelText("Search report records"), "missing student");
    expect(screen.getByText("No matching records")).toBeInTheDocument();
    expect(screen.getByText(/0 of 1 records/)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Clear all filters" }));
    expect(screen.getByLabelText("Search report records")).toHaveValue("");
    expect(classFilter).toHaveTextContent("All classes");
    expect(sectionFilter).toBeDisabled();
    expect(screen.getByRole("cell", { name: "Ananya Rao" })).toBeInTheDocument();

    await choose(user, screen.getByLabelText("Filter by Status"), "ACTIVE");
    expect(screen.getByRole("cell", { name: "Ananya Rao" })).toBeInTheDocument();
  });

  it("shows only reports that can currently be generated", async () => {
    const user = userEvent.setup();
    renderPage();

    await choose(user, screen.getByLabelText("Report category"), "Class Tests & Assessments");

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

  it("generates an academic unit report from the selected campus without fetching unrelated setup data", async () => {
    const user = userEvent.setup();
    vi.mocked(listCampusAcademicUnits).mockResolvedValue([
      {
        id: "unit-1",
        tenantId: "tenant-1",
        campusId: "campus-1",
        code: "WISDOM-ERA",
        name: "Wisdom Era School",
        type: "SCHOOL",
        curriculumOrAffiliationId: "STATE_BOARD",
        status: "ACTIVE",
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
      },
      {
        id: "unit-2",
        tenantId: "tenant-1",
        campusId: "campus-1",
        code: "WISDOM-DEGREE",
        name: "Wisdom Degree College",
        type: "DEGREE",
        curriculumOrAffiliationId: "BENGALURU_UNIVERSITY",
        status: "INACTIVE",
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
      },
    ]);
    renderPage();

    await choose(user, screen.getByLabelText("Report category"), "Academic Setup");
    expect(screen.getByRole("button", { name: "Academic Unit Report" })).toBeInTheDocument();
    expect(listCampusAcademicUnits).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Academic Unit Report" }));
    await user.click(screen.getByRole("button", { name: "Generate report" }));

    expect(await screen.findByRole("cell", { name: "Wisdom Era School" })).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "State Board" })).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "Wisdom Degree College" })).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "Bengaluru University" })).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "Inactive" })).toBeInTheDocument();
    expect(listCampusAcademicUnits).toHaveBeenCalledWith("campus-1");
    expect(listPrograms).not.toHaveBeenCalled();
    expect(listClasses).not.toHaveBeenCalled();
    expect(listSections).not.toHaveBeenCalled();
  });

  it("only shows reports when every required read permission is present", async () => {
    const user = userEvent.setup();
    mockSession.permissions = ["academics.student.read", "academics.structure.read"];
    renderPage();

    await user.click(screen.getByRole("combobox", { name: "Report category" }));
    expect(screen.getByRole("option", { name: "Students" })).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: "Staff" })).not.toBeInTheDocument();
    expect(screen.queryByRole("option", { name: "Admissions" })).not.toBeInTheDocument();
    await user.keyboard("{Escape}");
    expect(screen.getByRole("button", { name: "Student Master Report" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Student Master Report" }));
    await user.click(screen.getByRole("button", { name: "Generate report" }));
    await waitFor(() => expect(listStudentPage).toHaveBeenCalledTimes(1));
    expect(listEmployeePage).not.toHaveBeenCalled();
  });

  it("generates student document reports with document permission alone", async () => {
    const user = userEvent.setup();
    mockSession.permissions = ["academics.student-document.read"];
    vi.mocked(listStudentDocumentPage).mockResolvedValue({
      items: [
        {
          id: "document-1",
          documentNumber: "CERT/2026/0001",
          documentType: "BONAFIDE_CERTIFICATE",
          studentId: "student-1",
          studentName: "Ananya Rao",
          registrationNumber: "REG/2026/0001",
          campusId: "campus-1",
          academicYearId: "year-1",
          classId: "class-1",
          status: "ISSUED",
          issuedBy: "user-1",
          issuedAt: "2026-10-01T00:00:00.000Z",
          updatedAt: "2026-10-01T00:00:00.000Z",
        },
      ],
      summary: { total: 1, certificates: 1, idCards: 0, revoked: 0 },
      page: 1,
      pageSize: 100,
      total: 1,
      totalPages: 1,
    });
    renderPage();

    await user.click(screen.getByRole("button", { name: "Student Document Status Report" }));
    await user.click(screen.getByRole("button", { name: "Generate report" }));

    expect(await screen.findByRole("cell", { name: "Ananya Rao" })).toBeInTheDocument();
    expect(listStudentDocumentPage).toHaveBeenCalledTimes(1);
    expect(listStudentPage).not.toHaveBeenCalled();
    expect(listClasses).not.toHaveBeenCalled();
    expect(listSections).not.toHaveBeenCalled();
  });

  it("generates user reports without fetching role and assignment data", async () => {
    const user = userEvent.setup();
    mockSession.permissions = ["identity.user.read"];
    vi.mocked(listIdentityUserPage).mockResolvedValue({
      items: [
        {
          id: "user-1",
          name: "Ananya Rao",
          email: "ananya@example.com",
          loginId: "ananya@example.com",
          principalType: "STAFF",
          principalId: "employee-1",
          status: "ACTIVE",
          createdAt: "2026-01-01T00:00:00.000Z",
          updatedAt: "2026-01-02T00:00:00.000Z",
        },
      ],
      page: 1,
      pageSize: 100,
      total: 1,
      totalPages: 1,
    });
    renderPage();

    await choose(user, screen.getByLabelText("Report category"), "Users & Access");
    await user.click(screen.getByRole("button", { name: "User Account Report" }));
    await user.click(screen.getByRole("button", { name: "Generate report" }));

    expect(await screen.findByRole("cell", { name: "Ananya Rao" })).toBeInTheDocument();
    expect(listIdentityUserPage).toHaveBeenCalledTimes(1);
    expect(listIdentityRolePage).not.toHaveBeenCalled();
    expect(listIdentityAssignmentPage).not.toHaveBeenCalled();
    expect(getIdentityAccess).not.toHaveBeenCalled();
  });

  it("does not request report data for a campus outside the signed-in user scope", async () => {
    const user = userEvent.setup();
    mockSession.permissions = ["academics.student.read", "academics.structure.read"];
    mockSession.scopes = [{ scope: { scopeType: "CAMPUS", campusIds: ["campus-2"] } }];
    renderPage();

    await user.click(screen.getByRole("button", { name: "Student Master Report" }));
    await user.click(screen.getByRole("button", { name: "Generate report" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Your role does not have report access to the selected campus.",
    );
    expect(listStudentPage).not.toHaveBeenCalled();
  });

  it("keeps timetable reports available without exposing teacher-only reports", async () => {
    const user = userEvent.setup();
    mockSession.permissions = [
      "academics.timetable.read",
      "academics.subject-offering.read",
      "academics.structure.read",
    ];
    renderPage();

    await choose(user, screen.getByLabelText("Report category"), "Timetable");

    expect(screen.getByRole("button", { name: "Published Class Timetable" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Room Timetable" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Teacher Timetable" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Department Timetable" })).not.toBeInTheDocument();
    expect(listEmployeePage).not.toHaveBeenCalled();
  });

  it("generates teacher assignments by class and section and reports unassigned offerings", async () => {
    const user = userEvent.setup();
    mockSession.permissions = [
      "academics.subject-offering.read",
      "academics.faculty-planning.read",
      "academics.structure.read",
      "identity.employee.read",
      "academics.teaching-group.read",
      "academics.subject-batch.read",
    ];
    vi.mocked(listSubjectOfferings).mockResolvedValue([
      {
        id: "offering-math",
        campusId: "campus-1",
        academicYearId: "year-1",
        subjectPlanId: "plan-math",
        curriculumSubjectId: "subject-math",
        subjectComponentId: "component-math",
        subjectName: "Mathematics",
        targetType: "SECTION",
        sectionId: "section-1",
        requiredPeriodsPerWeek: 5,
        preferredSessionLength: 1,
        readinessStatus: "READY",
        status: "ACTIVE",
      },
      {
        id: "offering-science",
        campusId: "campus-1",
        academicYearId: "year-1",
        subjectPlanId: "plan-science",
        curriculumSubjectId: "subject-science",
        subjectComponentId: "component-science",
        subjectName: "Science",
        targetType: "SUBJECT_BATCH",
        subjectBatchId: "batch-1",
        requiredPeriodsPerWeek: 4,
        preferredSessionLength: 1,
        readinessStatus: "INCOMPLETE",
        status: "ACTIVE",
      },
    ]);
    vi.mocked(listSubjectBatches).mockResolvedValue([
      {
        id: "batch-1",
        campusId: "campus-1",
        academicYearId: "year-1",
        academicUnitId: "unit-1",
        curriculumId: "curriculum-1",
        programId: "program-1",
        academicLevelId: "level-1",
        curriculumSubjectId: "subject-science",
        name: "Science Practical Group",
        code: "SCI-P1",
        batchType: "PRACTICAL",
        sourceSectionIds: ["section-1"],
        effectiveFrom: "2026-06-01",
        status: "ACTIVE",
      },
    ]);
    vi.mocked(listTeachingGroups).mockResolvedValue([]);
    vi.mocked(listOfferingAssignments).mockResolvedValue([
      {
        id: "assignment-math",
        subjectOfferingId: "offering-math",
        employeeId: "teacher-1",
        assignmentRole: "PRIMARY",
        workloadSharePercentage: 100,
        eligibilityStatus: "VERIFIED",
        status: "ACTIVE",
      },
    ]);
    vi.mocked(listEmployeePage).mockResolvedValue({
      items: [
        {
          id: "teacher-1",
          employeeCode: "T001",
          fullName: "Ananya Rao",
          staffCategory: "TEACHING",
          staffType: "TEACHER",
          employmentType: "FULL_TIME",
          department: "Mathematics",
          primaryCampusId: "campus-1",
          campusIds: ["campus-1"],
          joiningDate: "2025-06-01",
          status: "ACTIVE",
          loginStatus: "ACTIVE",
          inviteAttempts: 0,
          createdAt: "2025-06-01",
          updatedAt: "2025-06-01",
        },
      ],
      page: 1,
      pageSize: 100,
      total: 1,
      totalPages: 1,
      sortBy: "fullName",
      sortDirection: "ASC",
      summary: { total: 1, active: 1, teaching: 1, nonTeaching: 0, loginReady: 1, inviteIssues: 0 },
    });

    renderPage();
    await choose(user, screen.getByLabelText("Report category"), "Academic Setup");
    await user.click(screen.getByRole("button", { name: "Teaching Assignment Report" }));
    expect(listSubjectOfferings).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Generate report" }));
    expect(await screen.findByRole("cell", { name: "Ananya Rao" })).toBeInTheDocument();
    expect(screen.getAllByRole("cell", { name: "Class 1" })).toHaveLength(2);
    expect(screen.getByRole("cell", { name: "Section A" })).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "Primary" })).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "100%" })).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "Unassigned" })).toBeInTheDocument();
    expect(
      screen.getByRole("cell", { name: "Science Practical Group · Section A" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "No teacher assigned" })).toBeInTheDocument();
    expect(listSubjectOfferings).toHaveBeenCalledWith({
      campusId: "campus-1",
      academicYearId: "year-1",
    });
    expect(listOfferingAssignments).toHaveBeenCalledWith({
      subjectOfferingIds: ["offering-math", "offering-science"],
    });
    expect(listEmployeePage).toHaveBeenCalledWith(
      expect.objectContaining({ campusId: "campus-1", page: 1, pageSize: 100 }),
    );

    await choose(user, screen.getByLabelText("Filter report class"), "Class 1");
    await choose(user, screen.getByLabelText("Filter report section"), "Section A");
    expect(screen.getByRole("cell", { name: "Ananya Rao" })).toBeInTheDocument();
    expect(
      screen.queryByRole("cell", { name: "Science Practical Group · Section A" }),
    ).not.toBeInTheDocument();
    expect(screen.getAllByRole("row")).toHaveLength(2);
  });

  it("gives tenant administrators the institution reports used by academic leadership", async () => {
    const user = userEvent.setup();
    renderPage();

    await choose(user, screen.getByLabelText("Report category"), "Academic Reports");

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

  it("compares admissions across accessible campuses instead of repeating the selected campus", async () => {
    const user = userEvent.setup();
    vi.mocked(listPrograms).mockResolvedValue([]);
    vi.mocked(listCampuses).mockResolvedValue([
      {
        id: "campus-1",
        tenantId: "tenant-1",
        code: "MAIN",
        name: "Main Campus",
        status: "ACTIVE",
        createdAt: "2026-01-01",
        updatedAt: "2026-01-01",
      },
      {
        id: "campus-2",
        tenantId: "tenant-1",
        code: "NORTH",
        name: "North Campus",
        status: "INACTIVE",
        createdAt: "2026-01-01",
        updatedAt: "2026-01-01",
      },
    ]);
    const application = (
      id: string,
      campusId: string,
      status: "DRAFT" | "SUBMITTED" | "CONFIRMED",
    ) => ({
      id,
      campusId,
      academicYearId: "year-1",
      academicTargetId: "class-1",
      status,
      studentName: `Applicant ${id}`,
      phone: "9000000000",
      parentName: "Parent",
      templateId: "template-1",
      templateVersion: 1,
      documents: [],
      reviews: [],
      stageHistory: [],
      createdAt: "2026-06-01T00:00:00.000Z",
      updatedAt: "2026-06-01T00:00:00.000Z",
    });
    vi.mocked(listApplicationPage).mockImplementation(async (filter) => {
      const items =
        filter.campusId === "campus-1"
          ? [
              application("application-1", "campus-1", "SUBMITTED"),
              application("application-2", "campus-1", "CONFIRMED"),
            ]
          : [application("application-3", "campus-2", "DRAFT")];
      return {
        items,
        total: items.length,
        page: filter.page,
        pageSize: filter.pageSize,
        totalPages: 1,
      };
    });

    renderPage();
    await choose(user, screen.getByLabelText("Report category"), "Admissions");
    await user.click(screen.getByRole("button", { name: "Campus-wise Admission Report" }));
    await user.click(screen.getByRole("button", { name: "Generate report" }));

    expect(await screen.findByRole("cell", { name: "North Campus" })).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Confirmed admissions" })).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "50.0%" })).toBeInTheDocument();
    expect(listApplicationPage).toHaveBeenCalledWith(
      expect.objectContaining({ campusId: "campus-2", academicYearId: "year-1" }),
    );
  });

  it("uses the server campus summary for the campus-wise staff report", async () => {
    const user = userEvent.setup();
    vi.mocked(listCampuses).mockResolvedValue([
      {
        id: "campus-1",
        tenantId: "tenant-1",
        code: "MAIN",
        name: "Main Campus",
        status: "ACTIVE",
        createdAt: "2026-01-01",
        updatedAt: "2026-01-01",
      },
      {
        id: "campus-2",
        tenantId: "tenant-1",
        code: "NORTH",
        name: "North Campus",
        status: "ACTIVE",
        createdAt: "2026-01-01",
        updatedAt: "2026-01-01",
      },
    ]);
    vi.mocked(listEmployeePage).mockImplementation(async (filter) => {
      const summary =
        filter.campusId === "campus-1"
          ? { total: 8, active: 6, teaching: 4, nonTeaching: 2, loginReady: 5, inviteIssues: 0 }
          : { total: 3, active: 3, teaching: 2, nonTeaching: 1, loginReady: 3, inviteIssues: 0 };
      return {
        items: [],
        page: filter.page ?? 1,
        pageSize: filter.pageSize ?? 1,
        total: summary.total,
        totalPages: 1,
        sortBy: "fullName",
        sortDirection: "ASC",
        summary,
      };
    });

    renderPage();
    await choose(user, screen.getByLabelText("Report category"), "Staff");
    await user.click(screen.getByRole("button", { name: "Campus-wise Staff Report" }));
    await user.click(screen.getByRole("button", { name: "Generate report" }));

    await screen.findByRole("cell", { name: "North Campus" });
    expect(screen.getByRole("columnheader", { name: "Active teaching staff" })).toBeInTheDocument();
    const northRow = screen.getByRole("row", { name: /North Campus/ });
    expect(
      within(northRow)
        .getAllByRole("cell")
        .map((cell) => cell.textContent),
    ).toEqual(["North Campus", "Active", "2", "1", "3", "3"]);
    expect(listEmployeePage).toHaveBeenCalledWith(
      expect.objectContaining({ campusId: "campus-2", page: 1, pageSize: 1 }),
    );
  });

  it("limits cross-campus reports to the campuses in the signed-in user scope", async () => {
    const user = userEvent.setup();
    mockSession.scopes = [{ scope: { scopeType: "CAMPUS", campusIds: ["campus-1"] } }];
    vi.mocked(listCampuses).mockResolvedValue([
      {
        id: "campus-1",
        tenantId: "tenant-1",
        code: "MAIN",
        name: "Main Campus",
        status: "ACTIVE",
        createdAt: "2026-01-01",
        updatedAt: "2026-01-01",
      },
      {
        id: "campus-2",
        tenantId: "tenant-1",
        code: "NORTH",
        name: "North Campus",
        status: "ACTIVE",
        createdAt: "2026-01-01",
        updatedAt: "2026-01-01",
      },
    ]);
    vi.mocked(listEmployeePage).mockResolvedValue({
      items: [],
      page: 1,
      pageSize: 1,
      total: 1,
      totalPages: 1,
      sortBy: "fullName",
      sortDirection: "ASC",
      summary: { total: 1, active: 1, teaching: 1, nonTeaching: 0, loginReady: 1, inviteIssues: 0 },
    });

    renderPage();
    await choose(user, screen.getByLabelText("Report category"), "Staff");
    await user.click(screen.getByRole("button", { name: "Campus-wise Staff Report" }));
    await user.click(screen.getByRole("button", { name: "Generate report" }));

    expect(await screen.findByRole("cell", { name: "Main Campus" })).toBeInTheDocument();
    expect(screen.queryByRole("cell", { name: "North Campus" })).not.toBeInTheDocument();
    expect(listEmployeePage).toHaveBeenCalledTimes(1);
    expect(listEmployeePage).toHaveBeenCalledWith(
      expect.objectContaining({ campusId: "campus-1", page: 1, pageSize: 1 }),
    );
  });

  it("labels institution exams and institution tests correctly in assessment reports", async () => {
    const user = userEvent.setup();
    const assessment = (
      id: string,
      name: string,
      assessmentKind: AssessmentDefinition["assessmentKind"],
    ): AssessmentDefinition => ({
      id,
      campusId: "campus-1",
      academicYearId: "year-1",
      classId: "class-1",
      name,
      assessmentKind,
      assessmentDate: "2026-09-01",
      attendanceWindowStart: "2026-09-01T08:30:00.000Z",
      attendanceWindowEnd: "2026-09-01T09:00:00.000Z",
      maximumMarks: 100,
      passMarks: 35,
      weightage: 100,
      decimalPlaces: 0,
      deliveryMode: "OFFLINE",
      scoringMode: "MARKS",
      commentsEnabled: false,
      moderationRequired: false,
      gradeScale: [],
      rubricCriteria: [],
      sequence: 1,
      status: "OPEN",
      version: 1,
    });
    vi.mocked(listAssessmentDefinitionPage).mockResolvedValue({
      items: [
        assessment("assessment-1", "Term Examination", "EXAMINATION"),
        assessment("assessment-2", "Monthly Institution Test", "INSTITUTION_TEST"),
      ],
      page: 1,
      pageSize: 100,
      total: 2,
      totalPages: 1,
    });

    renderPage();
    await choose(user, screen.getByLabelText("Report category"), "Class Tests & Assessments");
    await user.click(screen.getByRole("button", { name: "Class Test & Assessment Schedule" }));
    await user.click(screen.getByRole("button", { name: "Generate report" }));

    expect(await screen.findByRole("cell", { name: "Examination" })).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "Institution test" })).toBeInTheDocument();
  });

  it("generates distinct class, teacher, room, and department timetable reports", async () => {
    const user = userEvent.setup();
    vi.mocked(listTimetableVersions).mockResolvedValue([
      {
        id: "version-1",
        campusId: "campus-1",
        academicYearId: "year-1",
        academicUnitId: "unit-1",
        name: "Term 1 timetable",
        versionNumber: 1,
        status: "PUBLISHED",
        scopeType: "CAMPUS",
        periodSetId: "period-set-1",
      },
    ]);
    vi.mocked(listTimetableEntries).mockResolvedValue([
      {
        id: "entry-1",
        timetableVersionId: "version-1",
        dayOfWeek: "MONDAY",
        periodSlotIds: ["slot-1"],
        subjectOfferingId: "offering-1",
        sectionId: "section-1",
        teachingAssignmentIds: ["assignment-1"],
        roomId: "room-1",
      },
    ]);
    vi.mocked(listAcademicRooms).mockResolvedValue([
      {
        id: "room-1",
        campusId: "campus-1",
        code: "R101",
        name: "Room 101",
        roomType: "CLASSROOM",
        capacity: 40,
        status: "ACTIVE",
      },
    ]);
    vi.mocked(listPeriodSlots).mockResolvedValue([
      { id: "slot-1", label: "Period 1", startTime: "09:00", endTime: "09:45" } as never,
    ]);
    vi.mocked(listTimetableConflicts).mockResolvedValue([]);
    vi.mocked(listSubjectOfferings).mockResolvedValue([
      {
        id: "offering-1",
        campusId: "campus-1",
        academicYearId: "year-1",
        subjectPlanId: "plan-1",
        curriculumSubjectId: "subject-1",
        subjectComponentId: "component-1",
        subjectName: "Mathematics",
        targetType: "SECTION",
        sectionId: "section-1",
        requiredPeriodsPerWeek: 5,
        preferredSessionLength: 1,
        readinessStatus: "READY",
        status: "ACTIVE",
      },
    ]);
    vi.mocked(listOfferingAssignments).mockResolvedValue([
      {
        id: "assignment-1",
        subjectOfferingId: "offering-1",
        employeeId: "teacher-1",
        assignmentRole: "PRIMARY",
        eligibilityStatus: "VERIFIED",
        status: "ACTIVE",
      },
    ]);
    vi.mocked(listTeachingGroups).mockResolvedValue([]);
    vi.mocked(listEmployeePage).mockResolvedValue({
      items: [
        {
          id: "teacher-1",
          employeeCode: "T001",
          fullName: "Ananya Rao",
          staffCategory: "TEACHING",
          staffType: "TEACHER",
          employmentType: "FULL_TIME",
          department: "Science",
          primaryCampusId: "campus-1",
          campusIds: ["campus-1"],
          joiningDate: "2025-06-01",
          status: "ACTIVE",
          loginStatus: "ACTIVE",
          inviteAttempts: 0,
          createdAt: "2025-06-01",
          updatedAt: "2025-06-01",
        },
      ],
      page: 1,
      pageSize: 100,
      total: 1,
      totalPages: 1,
      sortBy: "fullName",
      sortDirection: "ASC",
      summary: { total: 1, active: 1, teaching: 1, nonTeaching: 0, loginReady: 1, inviteIssues: 0 },
    });

    renderPage();
    await choose(user, screen.getByLabelText("Report category"), "Timetable");

    const generateReport = async (name: string) => {
      await user.click(screen.getByRole("button", { name }));
      await user.click(screen.getByRole("button", { name: "Generate report" }));
    };

    await generateReport("Published Class Timetable");
    expect(await screen.findByRole("cell", { name: "Mathematics" })).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "Class 1 · Section A" })).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "Ananya Rao" })).toBeInTheDocument();

    await generateReport("Teacher Timetable");
    expect(await screen.findByRole("columnheader", { name: "Teacher" })).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "Ananya Rao" })).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "Science" })).toBeInTheDocument();

    await generateReport("Room Timetable");
    expect(await screen.findByRole("columnheader", { name: "Room" })).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "Room 101" })).toBeInTheDocument();

    await generateReport("Department Timetable");
    expect(await screen.findByRole("columnheader", { name: "Department" })).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "Science" })).toBeInTheDocument();
    expect(listOfferingAssignments).toHaveBeenCalledWith({ subjectOfferingIds: ["offering-1"] });
  });

  it("counts published room periods and avoids fetching staff and subject details", async () => {
    const user = userEvent.setup();
    vi.mocked(listTimetableVersions).mockResolvedValue([
      {
        id: "published-version",
        campusId: "campus-1",
        academicYearId: "year-1",
        academicUnitId: "unit-1",
        name: "Published timetable",
        versionNumber: 1,
        status: "PUBLISHED",
        scopeType: "CAMPUS",
        periodSetId: "period-set-1",
      },
      {
        id: "draft-version",
        campusId: "campus-1",
        academicYearId: "year-1",
        academicUnitId: "unit-1",
        name: "Draft timetable",
        versionNumber: 2,
        status: "DRAFT",
        scopeType: "CAMPUS",
        periodSetId: "period-set-1",
      },
    ]);
    vi.mocked(listTimetableEntries).mockResolvedValue([
      {
        id: "published-entry",
        timetableVersionId: "published-version",
        dayOfWeek: "MONDAY",
        periodSlotIds: ["slot-1", "slot-2"],
        subjectOfferingId: "offering-1",
        teachingAssignmentIds: [],
        roomId: "room-1",
      },
      {
        id: "draft-entry",
        timetableVersionId: "draft-version",
        dayOfWeek: "TUESDAY",
        periodSlotIds: ["slot-3"],
        subjectOfferingId: "offering-2",
        teachingAssignmentIds: [],
        roomId: "room-1",
      },
    ]);
    vi.mocked(listAcademicRooms).mockResolvedValue([
      {
        id: "room-1",
        campusId: "campus-1",
        code: "R101",
        name: "Room 101",
        roomType: "CLASSROOM",
        capacity: 40,
        status: "ACTIVE",
      },
    ]);
    vi.mocked(listPeriodSlots).mockResolvedValue([]);
    vi.mocked(listTimetableConflicts).mockResolvedValue([]);

    renderPage();
    await choose(user, screen.getByLabelText("Report category"), "Timetable");
    await user.click(screen.getByRole("button", { name: "Room Utilization Report" }));
    await user.click(screen.getByRole("button", { name: "Generate report" }));

    const roomRow = await screen.findByRole("row", { name: /Room 101/ });
    expect(
      within(roomRow)
        .getAllByRole("cell")
        .map((cell) => cell.textContent),
    ).toContain("2");
    expect(listSubjectOfferings).not.toHaveBeenCalled();
    expect(listEmployeePage).not.toHaveBeenCalled();
    expect(listPeriodSlots).not.toHaveBeenCalled();
    expect(listTimetableConflicts).not.toHaveBeenCalled();
  });
});
