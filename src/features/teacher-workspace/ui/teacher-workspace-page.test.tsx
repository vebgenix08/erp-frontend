import userEvent from "@testing-library/user-event";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  findTeacherNavigationGroup,
  findTeacherPage,
  getVisibleTeacherNavigation,
} from "../model/teacher-workspace.config";
import { TeacherWorkspaceContextProvider } from "../model/teacher-workspace-context";
import { TeacherWorkspacePage } from "./teacher-workspace-page";
import {
  correctTeacherAttendance,
  createTeacherAttendanceSession,
  getTeacherAttendanceWorkspace,
  saveTeacherAttendance,
} from "../../teacher-attendance/api/teacher-attendance.api";
import { getTeacherMarksWorkspace } from "../../teacher-marks/api/teacher-marks.api";
import type { TeacherWorkloadWorkspace } from "../../teacher-workload/model/teacher-workload.types";
import { getTeacherWorkloadWorkspace } from "../../teacher-workload/api/teacher-workload.api";
import {
  listTeacherDiaryEntries,
  listTeacherLessonPlans,
  listTeacherResources,
} from "../../teacher-content/api/teacher-content.api";
import {
  listTeacherAcademicDoubts,
  listTeacherCoursework,
  listTeacherCourseworkSubmissions,
} from "../../teacher-engagement/api/teacher-engagement.api";
import { getTeacherClassWorkspace } from "../../teacher-classes/api/teacher-classes.api";
import {
  listTeacherAttendanceHistory,
  listTeacherMarksHistory,
} from "../../teacher-history/api/teacher-history.api";
import {
  getTeacherCoordinationWorkspace,
  getTeacherDepartmentWorkspace,
  getTeacherLeadershipWorkspace,
} from "../../teacher-department/api/teacher-department.api";
import type { TeacherDepartmentWorkspace } from "../../teacher-department/model/teacher-department.types";
import { getTeacherSectionWorkspace } from "../../teacher-section/api/teacher-section.api";
import { updateEmployee } from "../../staff/api/staff.api";
import { deleteFile, getFileDownloadUrl, uploadFile } from "../../storage/api/files.api";

vi.mock("../../teacher-attendance/api/teacher-attendance.api", () => ({
  correctTeacherAttendance: vi.fn(),
  createTeacherAttendanceSession: vi.fn(),
  getTeacherAttendanceWorkspace: vi.fn(),
  saveTeacherAttendance: vi.fn(),
}));

vi.mock("../../teacher-marks/api/teacher-marks.api", () => ({
  getTeacherMarksWorkspace: vi.fn(),
  saveTeacherMarks: vi.fn(),
}));

vi.mock("../../teacher-content/api/teacher-content.api", () => ({
  listTeacherDiaryEntries: vi.fn(),
  listTeacherLessonPlans: vi.fn(),
  listTeacherResources: vi.fn(),
  saveTeacherDiaryEntry: vi.fn(),
  saveTeacherLessonPlan: vi.fn(),
  saveTeacherResource: vi.fn(),
  setTeacherDiaryStatus: vi.fn(),
  setTeacherLessonPlanStatus: vi.fn(),
  archiveTeacherResource: vi.fn(),
}));

vi.mock("../../teacher-engagement/api/teacher-engagement.api", () => ({
  listTeacherAcademicDoubts: vi.fn(),
  listTeacherCoursework: vi.fn(),
  listTeacherCourseworkSubmissions: vi.fn(),
  saveTeacherCoursework: vi.fn(),
  setTeacherCourseworkStatus: vi.fn(),
  reviewTeacherCourseworkSubmission: vi.fn(),
  replyTeacherAcademicDoubt: vi.fn(),
  closeTeacherAcademicDoubt: vi.fn(),
}));

vi.mock("../../teacher-classes/api/teacher-classes.api", () => ({
  getTeacherClassWorkspace: vi.fn(),
}));

vi.mock("../../teacher-history/api/teacher-history.api", () => ({
  listTeacherAttendanceHistory: vi.fn(),
  listTeacherMarksHistory: vi.fn(),
}));

vi.mock("../../teacher-department/api/teacher-department.api", () => ({
  getTeacherCoordinationWorkspace: vi.fn(),
  getTeacherDepartmentWorkspace: vi.fn(),
  getTeacherLeadershipWorkspace: vi.fn(),
}));

vi.mock("../../teacher-workload/api/teacher-workload.api", () => ({
  getTeacherWorkloadWorkspace: vi.fn(),
}));

vi.mock("../../teacher-section/api/teacher-section.api", () => ({
  getTeacherSectionWorkspace: vi.fn(),
  saveTeacherSectionFollowUp: vi.fn(),
  resolveTeacherSectionFollowUp: vi.fn(),
}));

vi.mock("../../staff/api/staff.api", () => ({ updateEmployee: vi.fn() }));

vi.mock("../../storage/api/files.api", () => ({
  uploadFile: vi.fn(),
  getFileDownloadUrl: vi.fn(),
  deleteFile: vi.fn(),
}));

vi.mock("../../../shared/ui/image-editor-dialog", () => ({
  ImageEditorDialog: ({
    file,
    onConfirm,
  }: {
    file: File | null;
    onConfirm: (file: File) => void;
  }) => (file ? <button onClick={() => onConfirm(file)}>Use this image</button> : null),
}));

const operatingContext = {
  campusId: "campus-1",
  campusName: "Vidyapeetha Campus",
  academicYearId: "year-1",
  academicYearName: "2026 - 2027",
  institutionMode: "SCHOOL" as const,
  academicUnitId: "unit-1",
  academicUnitName: "High School",
  academicPeriod: "Term I",
  classLabel: "Grade 8 - Section A",
  subjectLabel: "Mathematics",
  userName: "Anitha Rao",
  userEmail: "anitha.rao@vebgenix.com",
};

const emptyTeacherWorkspace: TeacherWorkloadWorkspace = {
  teacher: {
    id: "employee-1",
    employeeCode: "EMP-1",
    fullName: "Anitha Rao",
    staffType: "TEACHER",
    primaryCampusId: "campus-1",
    campusIds: ["campus-1"],
  },
  academicYear: { id: "year-1", name: "2026 - 2027" },
  viewMode: "PUBLISHED",
  weekStartDate: "2026-08-10T00:00:00.000Z",
  selectedVersions: [],
  policy: {
    scopeType: "DEFAULT",
    inheritedFrom: "DEFAULT",
    isOverride: false,
    maximumWeeklyPeriods: 30,
    maximumDailyPeriods: 8,
    maximumConsecutivePeriods: 3,
  },
  summary: {
    requiredPeriods: 0,
    scheduledPeriods: 0,
    unscheduledPeriods: 0,
    permanentPeriods: 0,
    actualWeeklyPeriods: 0,
    teachingSessions: 0,
    substitutionPeriods: 0,
    cancelledPeriods: 0,
    maximumWeeklyPeriods: 30,
    remainingCapacity: 30,
    overloadPeriods: 0,
    maximumConsecutivePeriods: 0,
    weightedUnits: 0,
  },
  campusBreakdown: [],
  componentBreakdown: [],
  dailyBreakdown: [],
  assignments: [],
  timetableEntries: [],
  availabilityExceptions: [],
  responsibilities: [],
  issues: [],
};

function LocationProbe() {
  const location = useLocation();
  return <output data-testid="location">{location.pathname + location.search}</output>;
}

const assignedTeacherWorkspace: TeacherWorkloadWorkspace = {
  ...emptyTeacherWorkspace,
  summary: {
    ...emptyTeacherWorkspace.summary,
    requiredPeriods: 5,
    scheduledPeriods: 1,
    unscheduledPeriods: 4,
    permanentPeriods: 1,
    actualWeeklyPeriods: 1,
    teachingSessions: 1,
    remainingCapacity: 29,
  },
  assignments: [
    {
      id: "assignment-1",
      campusId: "campus-1",
      campusName: "Vidyapeetha Campus",
      classId: "class-8",
      className: "Grade 8",
      sectionId: "section-1",
      sectionName: "Section A",
      subjectOfferingId: "offering-1",
      subjectComponentId: "component-1",
      subjectName: "Mathematics",
      componentType: "THEORY",
      assignmentRole: "PRIMARY",
      requiredPeriods: 5,
      scheduledPeriods: 1,
      unscheduledPeriods: 4,
      status: "INCOMPLETE",
    },
  ],
  timetableEntries: [
    {
      id: "lesson-1",
      sourceTimetableEntryId: "entry-1",
      subjectOfferingId: "offering-1",
      sectionId: "section-1",
      dayOfWeek: "MONDAY",
      startTime: "09:00",
      endTime: "09:45",
      periodCount: 1,
      teachingSessionCount: 1,
      campusId: "campus-1",
      campusName: "Vidyapeetha Campus",
      className: "Grade 8",
      sectionName: "Section A",
      subjectName: "Mathematics",
      componentType: "THEORY",
      state: "PERMANENT",
      timetableVersionId: "version-1",
      timetableVersionStatus: "PUBLISHED",
    },
  ],
};

function renderPage(
  path: string,
  workspace: TeacherWorkloadWorkspace | null = null,
  roleCodes: string[] = ["TEACHER"],
  state: {
    hasEmployee?: boolean;
    workspaceError?: string | null;
    workspaceLoading?: boolean;
    operatingContext?: Partial<typeof operatingContext>;
  } = {},
) {
  return render(createPageTree(path, workspace, roleCodes, state));
}

function createPageTree(
  path: string,
  workspace: TeacherWorkloadWorkspace | null = null,
  roleCodes: string[] = ["TEACHER"],
  state: {
    hasEmployee?: boolean;
    workspaceError?: string | null;
    workspaceLoading?: boolean;
    operatingContext?: Partial<typeof operatingContext>;
  } = {},
) {
  const pageSlug = new URL(path, "http://school-erp.test").pathname
    .split("/")
    .filter(Boolean)
    .at(-1);
  const page = findTeacherPage(pageSlug);
  const capabilities = {
    hasEmployee: state.hasEmployee ?? true,
    hasTeachingAssignments: Boolean(workspace?.assignments.length),
    hasFormalExaminationAccess: false,
    responsibilityTypes: new Set(
      workspace?.responsibilities.map((item) => item.responsibilityType) ?? [],
    ),
    roleCodes: new Set(roleCodes),
  };
  const visibleNavigation = getVisibleTeacherNavigation(capabilities);
  return (
    <MemoryRouter initialEntries={[path]}>
      <TeacherWorkspaceContextProvider
        value={{
          activeNavigationGroup: findTeacherNavigationGroup(page),
          visibleNavigation,
          capabilities,
          accessLabel: "Academic Staff",
          operatingContext: { ...operatingContext, ...state.operatingContext },
          workspace,
          workspaceLoading: state.workspaceLoading ?? false,
          workspaceError: state.workspaceError ?? null,
        }}
      >
        <Routes>
          <Route
            path="/workspace/:pageSlug"
            element={
              <>
                <TeacherWorkspacePage />
                <LocationProbe />
              </>
            }
          />
        </Routes>
      </TeacherWorkspaceContextProvider>
    </MemoryRouter>
  );
}

describe("teacher workspace pages", () => {
  afterEach(cleanup);

  beforeEach(() => {
    vi.clearAllMocks();
    const emptyPage = { items: [], page: 1, pageSize: 10, total: 0, totalPages: 1 };
    vi.mocked(listTeacherLessonPlans).mockResolvedValue(emptyPage);
    vi.mocked(listTeacherDiaryEntries).mockResolvedValue(emptyPage);
    vi.mocked(listTeacherResources).mockResolvedValue(emptyPage);
    vi.mocked(listTeacherCoursework).mockResolvedValue(emptyPage);
    vi.mocked(listTeacherCourseworkSubmissions).mockResolvedValue(emptyPage);
    vi.mocked(listTeacherAcademicDoubts).mockResolvedValue(emptyPage);
    vi.mocked(listTeacherAttendanceHistory).mockResolvedValue(emptyPage);
    vi.mocked(listTeacherMarksHistory).mockResolvedValue(emptyPage);
    vi.mocked(updateEmployee).mockResolvedValue({} as never);
    vi.mocked(uploadFile).mockResolvedValue({
      id: "file-profile-1",
      fileName: "portrait.png",
      contentType: "image/png",
      status: "AVAILABLE",
      scopeType: "TENANT",
    });
    vi.mocked(getFileDownloadUrl).mockResolvedValue("https://storage.test/portrait.png");
    vi.mocked(getTeacherWorkloadWorkspace).mockResolvedValue(assignedTeacherWorkspace);
    vi.mocked(getTeacherDepartmentWorkspace).mockResolvedValue({
      scope: {
        responsibilityId: "hod-1",
        campusId: "campus-1",
        campusName: "Vidyapeetha Campus",
        programId: "program-1",
        programName: "High School",
      },
      availableScopes: [
        {
          responsibilityId: "hod-1",
          campusId: "campus-1",
          campusName: "Vidyapeetha Campus",
          programId: "program-1",
          programName: "High School",
        },
      ],
      academicYear: { id: "year-1", name: "2026 - 2027" },
      date: "2026-08-15",
      summary: {
        faculty: 1,
        classes: 1,
        sections: 1,
        subjectOfferings: 1,
        unassignedOfferings: 0,
        incompleteAllocations: 0,
        publishedTimetables: 1,
        pendingAttendanceSections: 0,
        pendingMarksSheets: 0,
      },
      faculty: [
        {
          employeeId: "employee-1",
          employeeCode: "EMP-1",
          fullName: "Anitha Rao",
          email: "anitha.rao@vebgenix.com",
          phone: "+91 9876543210",
          department: "Science",
          designation: "Teacher",
          status: "ACTIVE",
          loginStatus: "ACTIVE",
          assignmentCount: 1,
          requiredPeriods: 5,
          scheduledPeriods: 5,
          responsibilityTypes: [],
          menteeCount: 2,
          allocations: [
            {
              teachingAssignmentId: "assignment-1",
              subjectOfferingId: "offering-1",
              subjectName: "Mathematics",
              className: "Grade 8",
              sectionName: "Section A",
              requiredPeriods: 5,
              scheduledPeriods: 5,
            },
          ],
          schedule: [
            {
              id: "entry-1:period-1",
              dayOfWeek: "MONDAY",
              startTime: "09:00",
              endTime: "09:45",
              periodLabel: "Period 1",
              subjectName: "Mathematics",
              className: "Grade 8",
              sectionName: "Section A",
            },
          ],
        },
      ],
      coverage: [
        {
          subjectOfferingId: "offering-1",
          subjectName: "Mathematics",
          className: "Grade 8",
          sectionName: "Section A",
          requiredPeriods: 5,
          scheduledPeriods: 5,
          teacherNames: ["Anitha Rao"],
          status: "READY",
        },
      ],
      timetables: [
        {
          sectionId: "section-1",
          className: "Grade 8",
          sectionName: "Section A",
          versionId: "version-1",
          workingDays: ["MONDAY"],
          slots: [
            {
              id: "slot-1",
              sequence: 1,
              label: "Period 1",
              startTime: "09:00",
              endTime: "09:45",
              slotType: "TEACHING",
            },
          ],
          entries: [
            {
              id: "entry-1",
              dayOfWeek: "MONDAY",
              periodSlotIds: ["slot-1"],
              subjectName: "Mathematics",
              teacherNames: ["Anitha Rao"],
              teacherEmployeeIds: ["employee-1"],
            },
          ],
          versionName: "Grade 8 A",
          status: "PUBLISHED",
          entryCount: 5,
          conflictCount: 0,
        },
      ],
      completion: [
        {
          sectionId: "section-1",
          className: "Grade 8",
          sectionName: "Section A",
          attendanceStatus: "SUBMITTED",
          submittedAttendanceSessions: 1,
          marksSubmitted: 1,
          marksPending: 0,
        },
      ],
      attendanceHistory: [
        {
          date: "2026-08-15",
          submittedSections: 1,
          submittedSessions: 1,
          presentStudents: 28,
          absentStudents: 2,
        },
      ],
      assessments: [
        {
          id: "assessment-1:offering-1",
          assessmentId: "assessment-1",
          assessmentName: "Unit Test 1",
          assessmentDate: "2026-08-12",
          maximumMarks: 25,
          subjectOfferingId: "offering-1",
          subjectName: "Mathematics",
          className: "Grade 8",
          sectionName: "Section A",
          facultyNames: ["Anitha Rao"],
          status: "SUBMITTED",
          studentCount: 30,
          recorded: 28,
          absent: 2,
          pending: 0,
          passed: 25,
          failed: 3,
          averagePercentage: null,
        },
      ],
      issues: [],
    });
    vi.mocked(getTeacherCoordinationWorkspace).mockImplementation((input) =>
      getTeacherDepartmentWorkspace(input),
    );
    vi.mocked(getTeacherLeadershipWorkspace).mockImplementation((input) =>
      getTeacherDepartmentWorkspace(input),
    );
    vi.mocked(getTeacherSectionWorkspace).mockResolvedValue({
      section: {
        id: "section-1",
        name: "Section A",
        classId: "class-8",
        className: "Grade 8",
        campusId: "campus-1",
      },
      availableSections: [
        {
          id: "empty-section",
          name: "Section A",
          className: "LKG",
          campusId: "campus-1",
        },
        {
          id: "section-1",
          name: "Section A",
          className: "Grade 8",
          campusId: "campus-1",
        },
      ],
      summary: {
        totalStudents: 1,
        presentToday: 0,
        absentToday: 0,
        attendanceSessionsToday: 0,
        openFollowUps: 0,
        marksSheetsSubmitted: 0,
        marksSheetsPending: 0,
      },
      students: [],
      timetable: [],
      followUps: [],
    });
    vi.mocked(getTeacherClassWorkspace).mockResolvedValue({
      teacher: assignedTeacherWorkspace.teacher,
      academicYear: assignedTeacherWorkspace.academicYear,
      assignment: assignedTeacherWorkspace.assignments[0]!,
      students: [
        {
          studentId: "student-1",
          studentName: "Aarav Sharma",
          registrationNumber: "REG/2026/000001",
          rollNumber: "1",
          status: "ACTIVE",
        },
      ],
      timetableEntries: assignedTeacherWorkspace.timetableEntries,
      attendanceSummary: {
        sessionCount: 0,
        presentCount: 0,
        absentCount: 0,
        recordedCount: 0,
        attendanceRate: null,
      },
    });
    vi.mocked(getTeacherAttendanceWorkspace).mockResolvedValue({
      date: "2026-08-15",
      teacherId: "employee-1",
      teacherName: "Anitha Rao",
      academicYear: { id: "year-1", name: "2026 - 2027" },
      sessions: [
        {
          id: "lesson-1",
          timetableEntryId: "entry-1",
          timetableVersionId: "version-1",
          campusId: "campus-1",
          campusName: "Vidyapeetha Campus",
          academicYearId: "year-1",
          subjectOfferingId: "offering-1",
          sectionId: "section-1",
          subjectName: "Mathematics",
          className: "Grade 8",
          sectionName: "Section A",
          startTime: "09:00",
          endTime: "09:45",
          state: "PERMANENT",
        },
      ],
      selectedSession: {
        id: "lesson-1",
        timetableEntryId: "entry-1",
        timetableVersionId: "version-1",
        campusId: "campus-1",
        campusName: "Vidyapeetha Campus",
        academicYearId: "year-1",
        subjectOfferingId: "offering-1",
        sectionId: "section-1",
        subjectName: "Mathematics",
        className: "Grade 8",
        sectionName: "Section A",
        startTime: "09:00",
        endTime: "09:45",
        state: "PERMANENT",
      },
      students: [
        {
          studentId: "student-1",
          enrollmentId: "enrollment-1",
          studentName: "Aarav Sharma",
          rollNumber: "01",
          status: "UNMARKED",
        },
        {
          studentId: "student-2",
          enrollmentId: "enrollment-2",
          studentName: "Ananya Verma",
          rollNumber: "02",
          status: "UNMARKED",
        },
      ],
      canEdit: true,
      canCorrect: false,
    });
    vi.mocked(getTeacherMarksWorkspace).mockResolvedValue({
      teacher: { id: "employee-1", name: "Anitha Rao" },
      academicYear: { id: "year-1", name: "2026 - 2027" },
      offerings: [
        {
          id: "offering-1",
          campusId: "campus-1",
          campusName: "Vidyapeetha Campus",
          subjectName: "Mathematics",
          classId: "class-8",
          className: "Grade 8",
          sectionId: "section-1",
          sectionName: "Section A",
        },
      ],
      assessments: [
        {
          id: "assessment-1",
          campusId: "campus-1",
          academicYearId: "year-1",
          classId: "class-8",
          name: "Final Examination",
          assessmentKind: "EXAMINATION",
          assessmentDate: "2027-03-08",
          attendanceWindowStart: "2027-02-07",
          attendanceWindowEnd: "2027-03-07",
          maximumMarks: 120,
          passMarks: 42,
          weightage: 100,
          decimalPlaces: 0,
          deliveryMode: "OFFLINE",
          scoringMode: "MARKS",
          commentsEnabled: true,
          moderationRequired: true,
          gradeScale: [],
          rubricCriteria: [],
          sequence: 6,
          status: "OPEN",
          version: 1,
        },
      ],
      selectedOffering: {
        id: "offering-1",
        campusId: "campus-1",
        campusName: "Vidyapeetha Campus",
        subjectName: "Mathematics",
        classId: "class-8",
        className: "Grade 8",
        sectionId: "section-1",
        sectionName: "Section A",
      },
      selectedAssessment: {
        id: "assessment-1",
        campusId: "campus-1",
        academicYearId: "year-1",
        classId: "class-8",
        name: "Final Examination",
        assessmentKind: "EXAMINATION",
        assessmentDate: "2027-03-08",
        attendanceWindowStart: "2027-02-07",
        attendanceWindowEnd: "2027-03-07",
        maximumMarks: 120,
        passMarks: 42,
        weightage: 100,
        decimalPlaces: 0,
        deliveryMode: "OFFLINE",
        scoringMode: "MARKS",
        commentsEnabled: true,
        moderationRequired: true,
        gradeScale: [],
        rubricCriteria: [],
        sequence: 6,
        status: "OPEN",
        version: 1,
      },
      students: [
        {
          studentId: "student-1",
          enrollmentId: "enrollment-1",
          studentName: "Aarav Sharma",
          registrationNumber: "REG/2026/000001",
          rollNumber: "01",
          status: "NOT_RECORDED",
          attendanceAttended: 17,
          attendanceHeld: 18,
          attendancePercentage: 94,
        },
        {
          studentId: "student-2",
          enrollmentId: "enrollment-2",
          studentName: "Ananya Verma",
          registrationNumber: "REG/2026/000002",
          status: "NOT_RECORDED",
          marks: null,
          attendanceAttended: 0,
          attendanceHeld: 0,
          attendancePercentage: null,
        },
      ],
      summary: { students: 2, recorded: 0, absent: 0, pending: 2 },
      canEdit: true,
    });
  });

  it("renders the authoritative employee error instead of redirecting the dashboard to itself", async () => {
    renderPage("/workspace/dashboard", null, ["TEACHER"], {
      hasEmployee: false,
      workspaceError: "active teacher was not found",
    });

    expect(
      await screen.findByText("active teacher was not found", {}, { timeout: 5_000 }),
    ).toBeInTheDocument();
  });

  it("uploads and attaches a self-service profile photo", async () => {
    renderPage("/workspace/profile", emptyTeacherWorkspace);
    expect(
      await screen.findByRole("heading", { name: "My Profile" }, { timeout: 5_000 }),
    ).toBeInTheDocument();

    const photo = new File(["portrait"], "portrait.png", { type: "image/png" });
    fireEvent.change(screen.getByLabelText("Choose profile photo"), {
      target: { files: [photo] },
    });
    fireEvent.click(screen.getByRole("button", { name: "Use this image" }));

    await waitFor(() =>
      expect(uploadFile).toHaveBeenCalledWith(
        expect.objectContaining({
          file: photo,
          scopeType: "TENANT",
          metadata: { category: "staff_profile", employeeId: "employee-1" },
        }),
      ),
    );
    expect(updateEmployee).toHaveBeenCalledWith("employee-1", {
      profilePhotoFileId: "file-profile-1",
    });
    expect(await screen.findByText("Profile photo updated.")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Anitha Rao profile" })).toHaveAttribute(
      "src",
      "https://storage.test/portrait.png",
    );
  });

  it("preserves a saved photo when loading its preview fails", async () => {
    renderPage("/workspace/profile", emptyTeacherWorkspace);
    vi.mocked(getFileDownloadUrl).mockRejectedValueOnce(new Error("network unavailable"));
    fireEvent.change(await screen.findByLabelText("Choose profile photo", {}, { timeout: 5_000 }), {
      target: { files: [new File(["photo"], "photo.png", { type: "image/png" })] },
    });
    fireEvent.click(screen.getByRole("button", { name: "Use this image" }));
    expect(
      await screen.findByText("Profile photo saved. Refresh to load the preview."),
    ).toBeInTheDocument();
    expect(deleteFile).not.toHaveBeenCalled();
  });

  it("keeps a failed attendance request on its page with the actual error", () => {
    renderPage("/workspace/attendance", null, ["TEACHER"], {
      hasEmployee: false,
      workspaceError: "Academic service is temporarily unavailable",
    });
    expect(screen.getByText("Academic service is temporarily unavailable")).toBeInTheDocument();
  });

  it("uses a readable timeout message when the dashboard cannot load", () => {
    renderPage("/workspace/dashboard", null, ["TEACHER"], {
      workspaceError: "RequestId: abc-123 Error: Task timed out after 25.00 seconds",
    });
    expect(screen.getByText(/service took too long/i)).toBeInTheDocument();
    expect(screen.queryByText(/RequestId|No classes have been assigned to you./i)).toBeNull();
  });

  it.each([
    "/workspace/dashboard",
    "/workspace/schedule",
    "/workspace/classes",
    "/workspace/workload",
  ])("keeps the unassigned teacher view concise on %s", async (path) => {
    renderPage(path, emptyTeacherWorkspace);
    expect(await screen.findByText("No classes have been assigned to you.")).toBeInTheDocument();
    expect(screen.getByText("Please contact the administration.")).toBeInTheDocument();
    expect(
      screen.queryByText(/Class Setup|Teaching groups|Weekly periods|Open timetable/i),
    ).not.toBeInTheDocument();
  });

  it("renders real teaching context instead of repeating workload-only dashboard cards", async () => {
    renderPage("/workspace/dashboard", assignedTeacherWorkspace);

    expect(await screen.findByText("Teaching groups", {}, { timeout: 5_000 })).toBeInTheDocument();
    expect(screen.getByText("Subjects handled")).toBeInTheDocument();
    expect(screen.queryByText(/Vidyapeetha Campus/)).not.toBeInTheDocument();
    expect(screen.getByText("Weekly periods")).toBeInTheDocument();
    expect(screen.getByText("Daily teaching control")).toBeInTheDocument();
    expect(screen.getByText("Periods today")).toBeInTheDocument();
    expect(screen.getByText("Needs attention")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "My teaching assignments" })).toBeInTheDocument();
    expect(screen.getAllByText("Grade 8 - Section A").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Mathematics").length).toBeGreaterThan(0);
    expect(screen.getByRole("button", { name: /mark attendance/i })).toBeInTheDocument();
    expect(screen.queryByText("Academic year workload")).not.toBeInTheDocument();
  });

  it("switches timetable views and supports a full-screen focus mode", async () => {
    renderPage("/workspace/schedule", assignedTeacherWorkspace);

    expect(
      await screen.findByRole("heading", { name: "My Teaching Timetable" }, { timeout: 5_000 }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Table" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("columnheader", { name: "Monday" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "List" }));
    expect(screen.getByRole("button", { name: "List" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("9:00 AM - 9:45 AM")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Full screen" }));
    expect(screen.getByTestId("teacher-timetable-shell")).toHaveClass("fixed", "inset-0");
    expect(screen.getByRole("button", { name: "Exit full screen" })).toBeInTheDocument();

    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.getByRole("button", { name: "Full screen" })).toBeInTheDocument();
    expect(screen.getByTestId("teacher-timetable-shell")).not.toHaveClass("fixed");
  });

  it("opens workload details for an issue without a backend action path", async () => {
    renderPage("/workspace/dashboard", {
      ...assignedTeacherWorkspace,
      issues: [
        {
          code: "WEEKLY_WORKLOAD_EXCEEDED",
          severity: "WARNING",
          reason: "32 periods exceeds the weekly maximum of 30.",
          recommendedAction: "Review workload limit",
        },
      ],
    });

    fireEvent.click(
      await screen.findByRole("button", { name: /32 periods exceeds/i }, { timeout: 5_000 }),
    );
    await waitFor(() =>
      expect(screen.getByTestId("location")).toHaveTextContent("/workspace/workload"),
    );
  });

  it("opens the roster for a class teacher with only a section assignment", async () => {
    renderPage(
      "/workspace/dashboard",
      {
        ...emptyTeacherWorkspace,
        responsibilities: [
          {
            id: "class-owner",
            responsibilityType: "CLASS_TEACHER",
            campusId: "campus-1",
            campusName: "Vidyapeetha Campus",
            className: "Grade 8",
            sectionId: "section-1",
            sectionName: "Section A",
            effectiveFrom: "2026-06-01",
          },
        ],
      },
      ["CLASS_TEACHER"],
    );
    fireEvent.click(await screen.findByRole("button", { name: "Students" }));
    expect(await screen.findByRole("button", { name: "Students", pressed: true })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(getTeacherSectionWorkspace).toHaveBeenCalledWith(
      expect.objectContaining({ sectionId: "section-1" }),
    );
  });

  it("prefers the class-teacher section in the active campus", async () => {
    vi.mocked(getTeacherSectionWorkspace).mockClear();
    renderPage("/workspace/section-workspace", {
      ...assignedTeacherWorkspace,
      responsibilities: [
        {
          id: "responsibility-empty",
          responsibilityType: "SECTION_INCHARGE",
          campusId: "campus-1",
          campusName: "Vidyapeetha Campus",
          classId: "class-lkg",
          className: "LKG",
          sectionId: "empty-section",
          sectionName: "Section A",
          effectiveFrom: "2026-06-01",
        },
        {
          id: "responsibility-primary",
          responsibilityType: "CLASS_TEACHER",
          campusId: "campus-1",
          campusName: "Vidyapeetha Campus",
          classId: "class-8",
          className: "Grade 8",
          sectionId: "section-1",
          sectionName: "Section A",
          effectiveFrom: "2026-06-01",
        },
      ],
    });

    await waitFor(() =>
      expect(getTeacherSectionWorkspace).toHaveBeenCalledWith(
        expect.objectContaining({ sectionId: "section-1" }),
      ),
    );
  });

  it("renders assessment entry with the configured attendance interval", async () => {
    renderPage("/workspace/marks-entry", assignedTeacherWorkspace);
    expect(await screen.findByRole("heading", { name: "Marks Register" })).toBeInTheDocument();
    expect(await screen.findByText(/7 Feb 2027 through 7 Mar 2027/i)).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Assessment" })).toBeInTheDocument();
    expect(screen.getByText(/Final Examination · 120 marks/i)).toBeInTheDocument();
    expect(screen.getByText("17 / 18")).toBeInTheDocument();
    expect(screen.getByText("Roll pending")).toBeInTheDocument();
    expect(screen.getByText("REG/2026/000002")).toBeInTheDocument();
    expect(screen.getByText("No submitted classes")).toBeInTheDocument();
    expect(screen.queryByText("null%")).not.toBeInTheDocument();
    expect(screen.queryByDisplayValue("null")).not.toBeInTheDocument();
  });

  it("blocks marks submission until every student has valid marks or is absent", async () => {
    renderPage("/workspace/marks-entry", assignedTeacherWorkspace);

    const submit = await screen.findByRole("button", { name: "Submit for moderation" });
    expect(submit).toBeDisabled();
    expect(
      screen.getByText(/enter valid marks for each student or mark them absent/i),
    ).toBeInTheDocument();

    fireEvent.change(screen.getByRole("combobox", { name: "Aarav Sharma result state" }), {
      target: { value: "RECORDED" },
    });
    fireEvent.change(screen.getByRole("textbox", { name: "Aarav Sharma marks" }), {
      target: { value: "80" },
    });
    fireEvent.change(screen.getByRole("combobox", { name: "Ananya Verma result state" }), {
      target: { value: "ABSENT" },
    });

    await waitFor(() => expect(submit).toBeEnabled());
    expect(screen.queryByText(/enter valid marks for each student/i)).not.toBeInTheDocument();
  });

  it("requires explicit marks and keeps partial attendance as a draft", async () => {
    renderPage("/workspace/attendance", assignedTeacherWorkspace);
    const presentButtons = await screen.findAllByRole("button", { name: "Present" });
    const absentButtons = screen.getAllByRole("button", { name: "Absent" });
    expect(presentButtons).toHaveLength(2);
    expect(absentButtons).toHaveLength(2);
    expect(presentButtons[0]).not.toHaveClass("bg-emerald-600");
    expect(absentButtons[0]).not.toHaveClass("bg-rose-600");
    expect(screen.getByRole("button", { name: "Save Draft" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Submit & Lock" })).toBeDisabled();
    expect(screen.getByText(/2 students are still unmarked/i)).toBeInTheDocument();
    expect(screen.getByLabelText("Attendance Date")).toHaveAttribute("max");

    fireEvent.click(absentButtons[0]!);
    expect(absentButtons[0]).toHaveClass("bg-rose-600");
    expect(presentButtons[0]).not.toHaveClass("bg-emerald-600");
    expect(screen.getByRole("button", { name: "Save Draft" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Submit & Lock" })).toBeDisabled();

    fireEvent.click(screen.getByRole("button", { name: "Save Draft" }));
    await waitFor(() =>
      expect(saveTeacherAttendance).toHaveBeenCalledWith(
        expect.objectContaining({
          submit: false,
          students: [
            { studentId: "student-1", status: "ABSENT" },
            { studentId: "student-2", status: "UNMARKED" },
          ],
        }),
      ),
    );
    expect(screen.queryByRole("button", { name: /late/i })).not.toBeInTheDocument();
  });

  it("only offers attendance sessions for the selected class and subject", async () => {
    const firstAssignment = assignedTeacherWorkspace.assignments[0]!;
    const secondAssignment = {
      ...firstAssignment,
      id: "assignment-2",
      sectionId: "section-2",
      sectionName: "Section B",
      subjectOfferingId: "offering-2",
      subjectName: "English",
    };
    const firstSession = {
      id: "lesson-1",
      timetableEntryId: "entry-1",
      timetableVersionId: "version-1",
      campusId: "campus-1",
      campusName: "Vidyapeetha Campus",
      academicYearId: "year-1",
      subjectOfferingId: "offering-1",
      sectionId: "section-1",
      subjectName: "Mathematics",
      className: "Grade 8",
      sectionName: "Section A",
      startTime: "09:00",
      endTime: "09:45",
      state: "PERMANENT" as const,
    };
    const otherSession = {
      ...firstSession,
      id: "lesson-2",
      timetableEntryId: "entry-2",
      subjectOfferingId: "offering-2",
      sectionId: "section-2",
      subjectName: "English",
      sectionName: "Section B",
      startTime: "10:00",
      endTime: "10:45",
    };
    vi.mocked(getTeacherAttendanceWorkspace).mockResolvedValueOnce({
      date: "2026-08-15",
      teacherId: "employee-1",
      teacherName: "Anitha Rao",
      academicYear: { id: "year-1", name: "2026 - 2027" },
      sessions: [firstSession, otherSession],
      selectedSession: firstSession,
      students: [
        {
          studentId: "student-1",
          enrollmentId: "enrollment-1",
          studentName: "Aarav Sharma",
          rollNumber: "01",
          status: "UNMARKED",
        },
      ],
      canEdit: true,
      canCorrect: false,
    });

    renderPage("/workspace/attendance", {
      ...assignedTeacherWorkspace,
      assignments: [firstAssignment, secondAssignment],
    });
    expect(
      await screen.findByRole("heading", { name: "Student Roll Call & Attendance" }),
    ).toBeInTheDocument();

    const classSelector = screen.getByRole("combobox", { name: "Select class and subject" });
    const sessionSelector = screen.getByRole("combobox", { name: "Class session" });
    expect(classSelector).toHaveClass("whitespace-normal", "h-auto");
    expect(sessionSelector).toHaveClass("whitespace-normal", "h-auto");
    fireEvent.click(sessionSelector);

    expect(
      await screen.findByRole("option", { name: /Mathematics \(Grade 8 - Section A\)/ }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("option", { name: /English \(Grade 8 - Section B\)/ }),
    ).not.toBeInTheDocument();
  });

  it("enables submission only after every student is marked", async () => {
    renderPage("/workspace/attendance", assignedTeacherWorkspace);
    const presentButtons = await screen.findAllByRole("button", { name: "Present" });
    const submit = screen.getByRole("button", { name: "Submit & Lock" });
    expect(submit).toBeDisabled();

    fireEvent.click(screen.getByRole("button", { name: "Mark All Present" }));
    expect(submit).toBeEnabled();
    expect(presentButtons[0]).toHaveAttribute("aria-pressed", "true");
  });

  it("allows a scoped attendance correction with a reason and shows the audit trail", async () => {
    const dateParts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(new Date());
    const attendanceDate = `${dateParts.find((part) => part.type === "year")?.value}-${dateParts.find((part) => part.type === "month")?.value}-${dateParts.find((part) => part.type === "day")?.value}`;
    const session = {
      id: "lesson-1",
      timetableEntryId: "entry-1",
      timetableVersionId: "version-1",
      campusId: "campus-1",
      campusName: "Vidyapeetha Campus",
      academicYearId: "year-1",
      subjectOfferingId: "offering-1",
      sectionId: "section-1",
      subjectName: "Mathematics",
      className: "Grade 8",
      sectionName: "Section A",
      startTime: "09:00",
      endTime: "09:45",
      state: "PERMANENT" as const,
    };
    const originalStudents = [
      {
        studentId: "student-1",
        enrollmentId: "enrollment-1",
        studentName: "Aarav Sharma",
        rollNumber: "01",
        status: "PRESENT" as const,
      },
      {
        studentId: "student-2",
        enrollmentId: "enrollment-2",
        studentName: "Ananya Verma",
        rollNumber: "02",
        status: "ABSENT" as const,
      },
    ];
    const submittedWorkspace = {
      date: attendanceDate,
      teacherId: "employee-1",
      teacherName: "Anitha Rao",
      academicYear: { id: "year-1", name: "2026 - 2027" },
      sessions: [session],
      selectedSession: session,
      attendance: {
        id: "attendance-1",
        status: "SUBMITTED" as const,
        version: 1,
        updatedAt: `${attendanceDate}T10:00:00.000Z`,
        submittedAt: `${attendanceDate}T10:00:00.000Z`,
        students: originalStudents,
        correctionHistory: [],
      },
      students: originalStudents,
      canEdit: false,
      canCorrect: true,
    };
    const correctedWorkspace = {
      ...submittedWorkspace,
      attendance: {
        ...submittedWorkspace.attendance,
        version: 2,
        updatedAt: `${attendanceDate}T11:00:00.000Z`,
        students: [originalStudents[0]!, { ...originalStudents[1]!, status: "PRESENT" as const }],
        correctionHistory: [
          {
            versionFrom: 1,
            versionTo: 2,
            reason: "Teacher checked the roll-call register",
            correctedByEmail: "anitha.rao@vebgenix.com",
            correctedAt: `${attendanceDate}T11:00:00.000Z`,
            changes: [
              {
                studentName: "Ananya Verma",
                fromStatus: "ABSENT" as const,
                toStatus: "PRESENT" as const,
              },
            ],
          },
        ],
      },
      students: [originalStudents[0]!, { ...originalStudents[1]!, status: "PRESENT" as const }],
    };
    vi.mocked(getTeacherAttendanceWorkspace)
      .mockResolvedValueOnce(submittedWorkspace)
      .mockResolvedValueOnce(correctedWorkspace);
    vi.mocked(correctTeacherAttendance).mockResolvedValue({} as never);

    renderPage("/workspace/attendance", assignedTeacherWorkspace);
    expect(
      await screen.findByRole("heading", { name: "Student Roll Call & Attendance" }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Correct attendance" }));
    fireEvent.click(
      within(screen.getByRole("row", { name: /Ananya Verma/ })).getByRole("button", {
        name: "Present",
      }),
    );
    fireEvent.change(screen.getByLabelText("Reason for correction"), {
      target: { value: "Teacher checked the roll-call register" },
    });
    const submit = screen.getByRole("button", { name: "Submit correction" });
    expect(submit).toBeEnabled();
    fireEvent.click(submit);

    await waitFor(() =>
      expect(correctTeacherAttendance).toHaveBeenCalledWith({
        date: attendanceDate,
        academicYearId: "year-1",
        campusId: "campus-1",
        lessonId: "lesson-1",
        expectedVersion: 1,
        reason: "Teacher checked the roll-call register",
        students: [
          { studentId: "student-1", status: "PRESENT" },
          { studentId: "student-2", status: "PRESENT" },
        ],
      }),
    );
    expect(await screen.findByRole("heading", { name: "Correction history" })).toBeInTheDocument();
    expect(screen.getByText("Teacher checked the roll-call register")).toBeInTheDocument();
    expect(screen.getByText("Updated by anitha.rao@vebgenix.com")).toBeInTheDocument();
    expect(screen.getByText("Ananya Verma: Absent → Present")).toBeInTheDocument();
  });

  it("does not expose correction controls without the correction permission", async () => {
    vi.mocked(getTeacherAttendanceWorkspace).mockResolvedValueOnce({
      date: "2026-08-15",
      teacherId: "employee-1",
      teacherName: "Anitha Rao",
      academicYear: { id: "year-1", name: "2026 - 2027" },
      sessions: [],
      students: [],
      canEdit: false,
      canCorrect: false,
      attendance: {
        id: "attendance-1",
        status: "SUBMITTED",
        version: 1,
        updatedAt: "2026-08-15T10:00:00.000Z",
        students: [],
      },
    } as never);
    renderPage("/workspace/attendance", assignedTeacherWorkspace);
    expect(
      await screen.findByRole("heading", { name: "Student Roll Call & Attendance" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Correct attendance" })).not.toBeInTheDocument();
    expect(screen.getByText(/contact an authorized academic administrator/i)).toBeInTheDocument();
  });

  it("opens the extra-class form and allows cancellation without creating a session", async () => {
    renderPage("/workspace/attendance", assignedTeacherWorkspace);
    expect(
      await screen.findByRole("heading", { name: "Student Roll Call & Attendance" }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /add extra class/i }));
    expect(screen.getByRole("heading", { name: "Add an extra class" })).toBeInTheDocument();
    expect(screen.getByLabelText("Class date")).toBeInTheDocument();
    expect(screen.getByLabelText("Starts at")).toBeInTheDocument();
    expect(screen.getByLabelText("Ends at")).toBeInTheDocument();
    expect(screen.getByLabelText("Reason for extra class")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(createTeacherAttendanceSession).not.toHaveBeenCalled();
  });

  it("renders the academic report catalog", async () => {
    const user = userEvent.setup();
    renderPage("/workspace/academic-reports", assignedTeacherWorkspace);
    expect(await screen.findByRole("heading", { name: "Academic Reports" })).toBeInTheDocument();
    await user.click(await screen.findByRole("combobox", { name: "Report type" }));
    expect(
      await screen.findByRole("option", { name: "Daily Attendance Register" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Monthly Attendance Summary" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Test Marks Register" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Test Performance Analysis" })).toBeInTheDocument();
    expect(
      screen.getByRole("option", { name: "Assessment Submission Status" }),
    ).toBeInTheDocument();
    await user.keyboard("{Escape}");
    expect(screen.getByText("Report not generated")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Generate report" })).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(listTeacherAttendanceHistory).not.toHaveBeenCalled();
    expect(listTeacherMarksHistory).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Generate report" }));
    await waitFor(() => expect(listTeacherAttendanceHistory).toHaveBeenCalledTimes(1));
  });

  it.each([
    ["/workspace/lesson-plans", "Lesson Plans"],
    ["/workspace/teaching-diary", "Teaching Diary"],
    ["/workspace/teaching-resources", "Teaching Resources"],
  ])("renders the real teacher content page at %s", async (path, heading) => {
    renderPage(path, assignedTeacherWorkspace);
    expect(await screen.findByRole("heading", { name: heading })).toBeInTheDocument();
    expect(screen.queryByText("Active assignments")).not.toBeInTheDocument();
  });

  it.each([
    ["/workspace/coursework", "Coursework"],
    ["/workspace/submission-review", "Submission Review"],
    ["/workspace/academic-doubts", "Academic Doubts"],
  ])("renders the real teacher engagement page at %s", async (path, heading) => {
    renderPage(path, assignedTeacherWorkspace);
    expect(await screen.findByRole("heading", { name: heading })).toBeInTheDocument();
    expect(screen.queryByText("Active assignments")).not.toBeInTheDocument();
  });

  it.each([
    ["/workspace/classes", "My Classes"],
    ["/workspace/substitutions", "Substitution Center"],
    ["/workspace/workload", "My Workload"],
  ])("renders the real teacher allocation page at %s", async (path, heading) => {
    renderPage(path, assignedTeacherWorkspace);
    expect(await screen.findByRole("heading", { name: heading })).toBeInTheDocument();
  });

  it("loads the assignment-scoped class workspace", async () => {
    renderPage("/workspace/class-workspace", assignedTeacherWorkspace);
    expect(await screen.findByRole("heading", { name: "Class Workspace" })).toBeInTheDocument();
    expect((await screen.findAllByText(/Grade 8 - Section A/i)).length).toBeGreaterThan(0);

    fireEvent.click(await screen.findByRole("button", { name: "Students (1)" }));
    expect(screen.getByRole("columnheader", { name: "Roll No." })).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Registration No." })).toBeInTheDocument();
    expect(screen.queryByRole("columnheader", { name: "Admission No." })).not.toBeInTheDocument();
    expect(getTeacherClassWorkspace).toHaveBeenCalledWith({
      academicYearId: "year-1",
      subjectOfferingId: "offering-1",
    });
  });

  it("keeps the selected class context when opening attendance", async () => {
    renderPage("/workspace/class-workspace?offering=offering-1", assignedTeacherWorkspace);

    fireEvent.click(await screen.findByRole("button", { name: /mark attendance/i }));

    await waitFor(() =>
      expect(screen.getByTestId("location")).toHaveTextContent("/workspace/attendance"),
    );
    expect(screen.getByTestId("location")).not.toHaveTextContent("offering=");
  });

  it("keeps the selected class context when opening marks", async () => {
    renderPage("/workspace/class-workspace?offering=offering-1", assignedTeacherWorkspace);

    fireEvent.click(await screen.findByRole("button", { name: /enter marks/i }));

    await waitFor(() =>
      expect(getTeacherMarksWorkspace).toHaveBeenCalledWith({
        academicYearId: "year-1",
        campusId: "campus-1",
        subjectOfferingId: "offering-1",
      }),
    );
  });

  it("keeps the selected class context when opening teaching resources", async () => {
    renderPage("/workspace/class-workspace?offering=offering-1", assignedTeacherWorkspace);

    fireEvent.click(await screen.findByRole("button", { name: "Study Resources" }));
    fireEvent.click(screen.getByRole("button", { name: /upload study material/i }));

    await waitFor(() =>
      expect(listTeacherResources).toHaveBeenCalledWith({
        academicYearId: "year-1",
        subjectOfferingId: "offering-1",
        status: "ACTIVE",
        page: 1,
        pageSize: 10,
      }),
    );
  });

  it("opens the canonical class workspace from the assigned classes list", async () => {
    renderPage("/workspace/classes", assignedTeacherWorkspace);

    fireEvent.click(await screen.findByRole("button", { name: /Open Class Workspace/i }));

    expect(await screen.findByRole("heading", { name: "Class Workspace" })).toBeInTheDocument();
    expect(getTeacherClassWorkspace).toHaveBeenCalledWith({
      academicYearId: "year-1",
      subjectOfferingId: "offering-1",
    });
  });

  it("keeps My Classes inside the selected operating campus", async () => {
    renderPage("/workspace/classes", {
      ...assignedTeacherWorkspace,
      assignments: [
        ...assignedTeacherWorkspace.assignments,
        {
          ...assignedTeacherWorkspace.assignments[0]!,
          id: "assignment-2",
          campusId: "campus-2",
          campusName: "Another Campus",
          classId: "class-9",
          className: "Grade 9",
          sectionId: "section-2",
          sectionName: "Section B",
          subjectOfferingId: "offering-2",
        },
      ],
    });

    expect(await screen.findByText("Grade 8 - Section A")).toBeInTheDocument();
    expect(screen.queryByText("Grade 9 - Section B")).not.toBeInTheDocument();
    expect(screen.queryByText("Another Campus")).not.toBeInTheDocument();
  });

  it.each([
    ["/workspace/attendance-history", "Attendance History"],
    ["/workspace/marks-history", "Marks Submission History"],
  ])("renders the server-backed teacher history page at %s", async (path, heading) => {
    renderPage(path, assignedTeacherWorkspace);
    expect(await screen.findByRole("heading", { name: heading })).toBeInTheDocument();
  });

  it("filters teacher history with separate cascading class and section controls", async () => {
    const workspace = {
      ...assignedTeacherWorkspace,
      assignments: [
        ...assignedTeacherWorkspace.assignments,
        {
          ...assignedTeacherWorkspace.assignments[0]!,
          id: "assignment-2",
          classId: "class-9",
          className: "Grade 9",
          sectionId: "section-2",
          sectionName: "Section B",
          subjectOfferingId: "offering-2",
          subjectName: "Science",
        },
      ],
    };
    renderPage("/workspace/attendance-history", workspace);

    expect(await screen.findByRole("heading", { name: "Attendance History" })).toBeInTheDocument();
    const classFilter = screen.getByRole("combobox", {
      name: "Filter history by class or program",
    });
    const sectionFilter = screen.getByRole("combobox", {
      name: "Filter history by section or group",
    });
    const subjectFilter = screen.getByRole("combobox", { name: "Filter history by subject" });
    expect(sectionFilter).toBeDisabled();
    vi.mocked(listTeacherAttendanceHistory).mockClear();

    fireEvent.change(classFilter, { target: { value: "class-8" } });
    expect(within(sectionFilter).getByRole("option", { name: "Section A" })).toBeInTheDocument();
    expect(within(sectionFilter).queryByRole("option", { name: "Section B" })).toBeNull();
    await waitFor(() =>
      expect(listTeacherAttendanceHistory).toHaveBeenCalledWith(
        expect.objectContaining({ classId: "class-8", page: 1, pageSize: 10 }),
      ),
    );

    fireEvent.change(sectionFilter, { target: { value: "section-1" } });
    fireEvent.change(subjectFilter, { target: { value: "offering-1" } });
    await waitFor(() =>
      expect(listTeacherAttendanceHistory).toHaveBeenLastCalledWith(
        expect.objectContaining({
          classId: "class-8",
          sectionId: "section-1",
          subjectOfferingId: "offering-1",
          page: 1,
          pageSize: 10,
        }),
      ),
    );
  });

  it.each([
    ["CHANGES_REQUESTED", "Changes requested"],
    ["APPROVED", "Approved"],
    ["LOCKED", "Locked"],
  ] as const)("shows the %s marks lifecycle state in history", async (status, label) => {
    vi.mocked(listTeacherMarksHistory).mockResolvedValue({
      items: [
        {
          id: "gradebook-1",
          assessmentId: "assessment-1",
          assessmentName: "Mathematics Progress Check 1",
          maximumMarks: 20,
          subjectOfferingId: "offering-1",
          subjectName: "Mathematics",
          className: "Class 1",
          sectionName: "B",
          status,
          studentCount: 2,
          recordedCount: 1,
          absentCount: 1,
          pendingCount: 0,
          updatedAt: "2026-12-16T10:00:00.000Z",
          submittedAt: "2026-12-16T09:00:00.000Z",
        },
      ],
      page: 1,
      pageSize: 10,
      total: 1,
      totalPages: 1,
    });

    renderPage("/workspace/marks-history", assignedTeacherWorkspace);

    expect(await screen.findByText(label)).toBeInTheDocument();
  });

  it("dispatches the HOD overview to the scoped department aggregate", async () => {
    const hodWorkspace: TeacherWorkloadWorkspace = {
      ...emptyTeacherWorkspace,
      responsibilities: [
        {
          id: "hod-1",
          responsibilityType: "HOD",
          campusId: "campus-1",
          campusName: "Vidyapeetha Campus",
          programId: "program-1",
          programName: "High School",
          effectiveFrom: "2026-06-01T00:00:00.000Z",
        },
      ],
    };
    renderPage("/workspace/dept-overview", hodWorkspace);
    expect(await screen.findByRole("heading", { name: "Department Overview" })).toBeInTheDocument();
    expect(await screen.findByTestId("department-operational-overview")).toBeInTheDocument();
    expect(screen.queryByText("Anitha Rao")).not.toBeInTheDocument();
    expect(getTeacherDepartmentWorkspace).toHaveBeenCalledWith({
      academicYearId: "year-1",
      campusId: "campus-1",
      date: expect.any(String),
      dateFrom: expect.any(String),
      dateTo: expect.any(String),
    });
    expect(
      screen.getByRole("heading", { name: "Daily department operations" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Daily completion" })).toBeInTheDocument();
    expect(screen.queryByText("Timetable publication")).not.toBeInTheDocument();
    expect(screen.queryByText("Subject allocation")).not.toBeInTheDocument();
    expect(screen.queryByText(/sections need action/i)).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Attendance pulse" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Assessment control" })).toBeInTheDocument();
  });

  it("renders report-specific formats for HOD scope", async () => {
    const hodWorkspace: TeacherWorkloadWorkspace = {
      ...emptyTeacherWorkspace,
      responsibilities: [
        {
          id: "hod-1",
          responsibilityType: "HOD",
          campusId: "campus-1",
          campusName: "Vidyapeetha Campus",
          programId: "program-1",
          programName: "High School",
          effectiveFrom: "2026-06-01T00:00:00.000Z",
        },
      ],
    };
    const base = await getTeacherDepartmentWorkspace({ academicYearId: "year-1" });
    vi.mocked(getTeacherDepartmentWorkspace).mockResolvedValueOnce({
      ...base,
      completion: [
        {
          ...base.completion[0]!,
          attendanceStatus: "PENDING",
          marksSubmitted: 0,
          marksPending: 1,
        },
      ],
      issues: [
        {
          code: "ATTENDANCE_PENDING",
          severity: "WARNING",
          title: "Attendance is pending",
          scope: "Grade 8 · Section A",
          action: "Ask the assigned teacher to submit attendance.",
        },
      ],
    });
    renderPage("/workspace/department-reports", hodWorkspace);

    expect(
      await screen.findByRole("heading", { name: "Department Academic Reports" }),
    ).toBeInTheDocument();
    const user = userEvent.setup();
    const reportFormat = await screen.findByRole("combobox", { name: "Report type" });
    await user.click(reportFormat);
    expect(screen.getByRole("option", { name: "Department Academic Summary" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Pending Academic Actions" })).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: /coverage/i })).not.toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Faculty Workload Report" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Attendance Trend Report" })).toBeInTheDocument();
    expect(
      screen.getByRole("option", { name: "Assessment Performance Report" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("option", { name: "Attendance Comparison Report" }),
    ).toBeInTheDocument();
    await user.keyboard("{Escape}");
    expect(screen.getByText("Report not generated")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Generate report" }));
    expect(await screen.findByText("2")).toBeInTheDocument();

    await user.click(reportFormat);
    await user.click(screen.getByRole("option", { name: "Faculty Workload Report" }));
    fireEvent.click(screen.getByRole("button", { name: "Generate report" }));
    expect(
      await screen.findByRole("heading", { name: "Faculty Workload Report" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Required periods" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Scheduled periods" })).toBeInTheDocument();

    await user.click(reportFormat);
    await user.click(screen.getByRole("option", { name: "Pending Academic Actions" }));
    fireEvent.click(screen.getByRole("button", { name: "Generate report" }));
    expect(
      await screen.findByRole("heading", { name: "Pending Academic Actions" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Issue" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Severity" })).toBeInTheDocument();

    await user.click(reportFormat);
    await user.click(screen.getByRole("option", { name: "Assessment Performance Report" }));
    fireEvent.click(screen.getByRole("button", { name: "Generate report" }));
    expect(
      await screen.findByRole("heading", { name: "Assessment Performance Report" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Assessment / test" })).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "Unit Test 1" })).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "Not available" })).toBeInTheDocument();

    await user.click(reportFormat);
    await user.click(screen.getByRole("option", { name: "Attendance Trend Report" }));
    fireEvent.click(screen.getByRole("button", { name: "Generate report" }));
    expect(
      await screen.findByRole("heading", { name: "Attendance Trend Report" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Report period" })).toHaveTextContent("This month");
    expect(await screen.findByRole("button", { name: "Attendance rate" })).toBeInTheDocument();

    await user.click(reportFormat);
    await user.click(screen.getByRole("option", { name: "Attendance Comparison Report" }));
    fireEvent.click(screen.getByRole("button", { name: "Generate report" }));
    expect(
      await screen.findByRole("heading", { name: "Attendance Comparison Report" }),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(getTeacherDepartmentWorkspace).toHaveBeenCalledWith(
        expect.objectContaining({
          academicYearId: "year-1",
          dateFrom: "2026-07-17",
          dateTo: "2026-07-31",
        }),
        { refresh: true },
      ),
    );
  });

  it("restores report and table filters from the URL", async () => {
    const hodWorkspace: TeacherWorkloadWorkspace = {
      ...emptyTeacherWorkspace,
      responsibilities: [
        {
          id: "hod-1",
          responsibilityType: "HOD",
          campusId: "campus-1",
          campusName: "Vidyapeetha Campus",
          programId: "program-1",
          programName: "High School",
          effectiveFrom: "2026-06-01T00:00:00.000Z",
        },
      ],
    };

    renderPage(
      "/workspace/department-reports?report=ASSESSMENT_RESULTS&table_status=Submitted",
      hodWorkspace,
    );

    expect(
      await screen.findByRole("heading", { name: "Assessment Performance Report" }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Generate report" }));
    expect(screen.getByRole("combobox", { name: /Filter by status/i })).toHaveTextContent(
      "Submitted",
    );
    const user = userEvent.setup();
    await user.click(screen.getByRole("combobox", { name: /Filter by subject/i }));
    await user.click(screen.getByRole("option", { name: "Mathematics" }));
    await waitFor(() =>
      expect(screen.getByTestId("location")).toHaveTextContent("table_subject=Mathematics"),
    );
  });

  it("renders campus-wide report formats for principals", async () => {
    renderPage("/workspace/institution-reports", emptyTeacherWorkspace, ["PRINCIPAL"]);

    expect(await screen.findByRole("heading", { name: "Institution Reports" })).toBeInTheDocument();
    const user = userEvent.setup();
    const reportFormat = await screen.findByRole("combobox", { name: "Report type" });
    await user.click(reportFormat);
    expect(screen.getByRole("option", { name: "Timetable Status Report" })).toBeInTheDocument();
    expect(
      screen.getByRole("option", { name: "Attendance Completion Report" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Marks Completion Report" })).toBeInTheDocument();
    await user.keyboard("{Escape}");
    expect(screen.queryByText("Teaching coverage")).not.toBeInTheDocument();

    await user.click(reportFormat);
    await user.click(screen.getByRole("option", { name: "Marks Completion Report" }));
    fireEvent.click(screen.getByRole("button", { name: "Generate report" }));
    expect(
      await screen.findByRole("heading", { name: "Marks Completion Report" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Submitted registers" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Pending registers" })).toBeInTheDocument();
  });

  it("keeps one-time allocation gaps off the recurring leadership dashboard", async () => {
    const base = await getTeacherDepartmentWorkspace({ academicYearId: "year-1" });
    vi.mocked(getTeacherLeadershipWorkspace).mockResolvedValueOnce({
      ...base,
      coverage: [
        { ...base.coverage[0]!, status: "UNASSIGNED", scheduledPeriods: 0, teacherNames: [] },
      ],
      issues: [
        {
          code: "WARNING",
          severity: "WARNING",
          title: "Review allocations",
          scope: "Grade 8",
          action: "Review next week",
        },
        {
          code: "ERROR",
          severity: "ERROR",
          title: "Subject has no allocation",
          scope: "Grade 8",
          action: "Assign coverage",
        },
      ],
    });
    renderPage("/workspace/leadership-dashboard", emptyTeacherWorkspace, ["PRINCIPAL"]);
    expect(
      await screen.findByRole("heading", { name: "Sections needing intervention" }),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole("heading", { name: "Institution academic operations" }),
    ).toBeInTheDocument();
    expect(screen.queryByText("anitha.rao@vebgenix.com")).not.toBeInTheDocument();
    expect(screen.queryByText("Unassigned or under-scheduled offerings")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: /Complete subject allocation/ }),
    ).not.toBeInTheDocument();
  });

  it("does not describe an unconfigured leadership scope as fully covered", async () => {
    const base = await getTeacherDepartmentWorkspace({ academicYearId: "year-1" });
    vi.mocked(getTeacherLeadershipWorkspace).mockResolvedValueOnce({
      ...base,
      coverage: [],
      timetables: [],
      completion: [],
      issues: [],
    });
    renderPage("/workspace/leadership-dashboard", emptyTeacherWorkspace, ["PRINCIPAL"]);
    expect(
      await screen.findByText(/No subject offerings are configured in this scope/),
    ).toBeInTheDocument();
    expect(
      screen.queryByText("All subject offerings in this scope are ready."),
    ).not.toBeInTheDocument();
  });

  it("redirects an HOD dashboard to department oversight", async () => {
    const hodWorkspace: TeacherWorkloadWorkspace = {
      ...emptyTeacherWorkspace,
      responsibilities: [
        {
          id: "hod-1",
          responsibilityType: "HOD",
          campusId: "campus-1",
          campusName: "Vidyapeetha Campus",
          programId: "program-1",
          programName: "High School",
          effectiveFrom: "2026-06-01T00:00:00.000Z",
        },
      ],
    };
    renderPage("/workspace/dashboard", hodWorkspace);
    expect(await screen.findByRole("heading", { name: "Department Overview" })).toBeInTheDocument();
  });

  it("shows the required faculty directory columns and opens scoped faculty details", async () => {
    const hodWorkspace: TeacherWorkloadWorkspace = {
      ...emptyTeacherWorkspace,
      responsibilities: [
        {
          id: "hod-1",
          responsibilityType: "HOD",
          campusId: "campus-1",
          campusName: "Vidyapeetha Campus",
          programId: "program-1",
          programName: "High School",
          effectiveFrom: "2026-06-01T00:00:00.000Z",
        },
      ],
    };
    renderPage("/workspace/dept-faculty", hodWorkspace);

    expect(
      await screen.findByRole("heading", { name: "Faculty & Allocation" }),
    ).toBeInTheDocument();
    for (const heading of [
      "Faculty",
      "Subjects",
      "Scheduled / Required",
      "Allocation",
      "Department",
    ]) {
      expect(screen.getByRole("columnheader", { name: heading })).toBeInTheDocument();
    }
    expect(screen.queryByRole("columnheader", { name: "Email" })).not.toBeInTheDocument();
    expect(screen.queryByRole("columnheader", { name: "Phone Number" })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "View details" }));
    expect(screen.getByTestId("location")).not.toHaveTextContent("faculty=");
    expect(screen.getByTestId("faculty-details-workspace")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Anitha Rao" })).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Back to faculty list" })).toBeInTheDocument();
    expect(
      within(screen.getByTestId("faculty-details-workspace")).getByText("+91 9876543210"),
    ).toBeInTheDocument();

    vi.mocked(getTeacherWorkloadWorkspace).mockResolvedValue({
      ...assignedTeacherWorkspace,
      summary: {
        ...assignedTeacherWorkspace.summary,
        actualWeeklyPeriods: 32,
        maximumWeeklyPeriods: 30,
        remainingCapacity: 0,
        overloadPeriods: 2,
      },
    });
    fireEvent.click(screen.getByRole("tab", { name: "Workload" }));
    expect(screen.getByTestId("location")).not.toHaveTextContent("tab=");
    expect(screen.getByText("Allocation balanced")).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "Mathematics" })).toBeInTheDocument();
    expect(screen.getByText("Teacher Timetable")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Table" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("columnheader", { name: "Monday" })).toBeInTheDocument();
    expect(await screen.findByText("Weekly limit")).toBeInTheDocument();
    expect(screen.getByText("Actual this week (all campuses)")).toBeInTheDocument();
    expect(screen.getByText("Remaining capacity (all campuses)")).toBeInTheDocument();
    expect(
      screen.getByText("Across all assigned campuses: 32 of 30 weekly periods (2 over the limit)."),
    ).toBeInTheDocument();
    expect(getTeacherWorkloadWorkspace).toHaveBeenCalledWith({
      teacherId: "employee-1",
      academicYearId: "year-1",
      viewMode: "PUBLISHED",
      weekStartDate: expect.any(String),
    });

    fireEvent.click(screen.getByRole("button", { name: "List" }));
    expect(screen.getByRole("button", { name: "List" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("cell", { name: "Grade 8 - Section A" })).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "9:00 AM - 9:45 AM" })).toBeInTheDocument();

    expect(screen.queryByRole("tab", { name: "Counselling" })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Back to faculty list" }));
    expect(screen.getByRole("heading", { name: "Faculty & Allocation" })).toBeInTheDocument();
  });

  it("shows variable required and scheduled periods with subjects and classes on workload", async () => {
    renderPage("/workspace/dept-workload", {
      ...emptyTeacherWorkspace,
      responsibilities: [
        {
          id: "hod-1",
          responsibilityType: "HOD",
          campusId: "campus-1",
          campusName: "Vidyapeetha Campus",
          programId: "program-1",
          programName: "High School",
          effectiveFrom: "2026-06-01T00:00:00.000Z",
        },
      ],
    });
    expect(await screen.findByRole("heading", { name: "Department Workload" })).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Subjects" })).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Classes & Sections" })).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Required Periods" })).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Scheduled Periods" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "View details" }));
    expect(screen.getByText("Teacher Timetable")).toBeInTheDocument();
  });

  it("clears the previous campus while loading and ignores an older campus response", async () => {
    const hodWorkspace: TeacherWorkloadWorkspace = {
      ...emptyTeacherWorkspace,
      responsibilities: [
        {
          id: "hod-1",
          responsibilityType: "HOD",
          campusId: "campus-1",
          campusName: "Vidyapeetha Campus",
          programId: "program-1",
          programName: "High School",
          effectiveFrom: "2026-06-01T00:00:00.000Z",
        },
      ],
    };
    const view = renderPage("/workspace/dept-workload", hodWorkspace, ["HOD"]);
    expect(await screen.findByRole("cell", { name: "Anitha Rao" })).toBeInTheDocument();

    const initialResponse = vi.mocked(getTeacherDepartmentWorkspace).mock.results[0]
      ?.value as Promise<TeacherDepartmentWorkspace>;
    const initialData = await initialResponse;
    let resolveCampusTwo!: (value: TeacherDepartmentWorkspace) => void;
    let resolveCampusThree!: (value: TeacherDepartmentWorkspace) => void;
    const campusTwoResponse = new Promise<TeacherDepartmentWorkspace>((resolve) => {
      resolveCampusTwo = resolve;
    });
    const campusThreeResponse = new Promise<TeacherDepartmentWorkspace>((resolve) => {
      resolveCampusThree = resolve;
    });
    vi.mocked(getTeacherDepartmentWorkspace)
      .mockReturnValueOnce(campusTwoResponse)
      .mockReturnValueOnce(campusThreeResponse);

    const dataForCampus = (campusId: string, campusName: string, teacherName: string) => ({
      ...initialData,
      scope: { ...initialData.scope, campusId, campusName },
      availableScopes: initialData.availableScopes.map((scope) => ({
        ...scope,
        campusId,
        campusName,
      })),
      faculty: initialData.faculty.map((faculty, index) =>
        index === 0 ? { ...faculty, fullName: teacherName } : faculty,
      ),
    });

    view.rerender(
      createPageTree("/workspace/dept-workload", hodWorkspace, ["HOD"], {
        operatingContext: { campusId: "campus-2", campusName: "Campus Two" },
      }),
    );
    await waitFor(() => expect(getTeacherDepartmentWorkspace).toHaveBeenCalledTimes(2));
    expect(screen.queryByRole("cell", { name: "Anitha Rao" })).not.toBeInTheDocument();
    expect(screen.getByText("Loading department records")).toBeInTheDocument();

    view.rerender(
      createPageTree("/workspace/dept-workload", hodWorkspace, ["HOD"], {
        operatingContext: { campusId: "campus-3", campusName: "Campus Three" },
      }),
    );
    await waitFor(() => expect(getTeacherDepartmentWorkspace).toHaveBeenCalledTimes(3));
    await act(async () => {
      resolveCampusThree(dataForCampus("campus-3", "Campus Three", "Campus Three Teacher"));
      await campusThreeResponse;
    });
    expect(await screen.findByRole("cell", { name: "Campus Three Teacher" })).toBeInTheDocument();

    await act(async () => {
      resolveCampusTwo(dataForCampus("campus-2", "Campus Two", "Campus Two Teacher"));
      await campusTwoResponse;
    });
    expect(screen.getByRole("cell", { name: "Campus Three Teacher" })).toBeInTheDocument();
    expect(screen.queryByRole("cell", { name: "Campus Two Teacher" })).not.toBeInTheDocument();
  });

  it("dispatches academic coordination through its separate scoped operation", async () => {
    const coordinatorWorkspace: TeacherWorkloadWorkspace = {
      ...emptyTeacherWorkspace,
      responsibilities: [
        {
          id: "coordinator-1",
          responsibilityType: "PROGRAM_COORDINATOR",
          campusId: "campus-1",
          campusName: "Vidyapeetha Campus",
          programId: "program-1",
          programName: "High School",
          effectiveFrom: "2026-06-01T00:00:00.000Z",
        },
      ],
    };
    renderPage("/workspace/coord-overview", coordinatorWorkspace);
    expect(
      await screen.findByRole("heading", { name: "Academic Operations Overview" }),
    ).toBeInTheDocument();
    expect(getTeacherCoordinationWorkspace).toHaveBeenCalledWith({
      academicYearId: "year-1",
      campusId: "campus-1",
      date: expect.any(String),
      dateFrom: expect.any(String),
      dateTo: expect.any(String),
    });
    expect(screen.getByRole("heading", { name: "Daily academic operations" })).toBeInTheDocument();
  });

  it("redirects a coordinator dashboard to academic operations", async () => {
    renderPage("/workspace/dashboard", {
      ...emptyTeacherWorkspace,
      responsibilities: [
        {
          id: "coordinator-1",
          responsibilityType: "PROGRAM_COORDINATOR",
          campusId: "campus-1",
          campusName: "Vidyapeetha Campus",
          programId: "program-1",
          programName: "High School",
          effectiveFrom: "2026-06-01T00:00:00.000Z",
        },
      ],
    });
    expect(
      await screen.findByRole("heading", { name: "Academic Operations Overview" }),
    ).toBeInTheDocument();
  });

  it("dispatches institution management through a campus-scoped operation", async () => {
    renderPage("/workspace/leadership-dashboard", emptyTeacherWorkspace, ["PRINCIPAL"]);
    expect(
      await screen.findByRole("heading", { name: "Institution Overview" }),
    ).toBeInTheDocument();
    expect(getTeacherLeadershipWorkspace).toHaveBeenCalledWith({
      academicYearId: "year-1",
      campusId: "campus-1",
      date: expect.any(String),
      dateFrom: expect.any(String),
      dateTo: expect.any(String),
    });
    expect(
      screen.getByRole("heading", { name: "Institution academic operations" }),
    ).toBeInTheDocument();
  });

  it("redirects a principal dashboard to the institution overview", async () => {
    renderPage("/workspace/dashboard", emptyTeacherWorkspace, ["PRINCIPAL"]);
    expect(
      await screen.findByRole("heading", { name: "Institution Overview" }),
    ).toBeInTheDocument();
  });

  it("renders academic overview from section completion instead of repeating exceptions", async () => {
    renderPage("/workspace/academic-overview", emptyTeacherWorkspace, ["PRINCIPAL"]);

    expect(await screen.findByRole("heading", { name: "Academic Overview" })).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Class / Program" })).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Subject Coverage" })).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Attendance Today" })).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "Grade 8" })).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "1 / 1 assignments recorded" })).toBeInTheDocument();
    expect(screen.queryByRole("columnheader", { name: "Next Action" })).not.toBeInTheDocument();
  });

  it("gives academic leadership a campus-scoped faculty directory", async () => {
    renderPage("/workspace/leadership-faculty", emptyTeacherWorkspace, ["PRINCIPAL"]);
    expect(
      await screen.findByRole("heading", { name: "Faculty & Allocation" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Faculty" })).toBeInTheDocument();
    expect(getTeacherLeadershipWorkspace).toHaveBeenCalledWith({
      academicYearId: "year-1",
      campusId: "campus-1",
      date: expect.any(String),
    });
  });
});
