import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import { getTeacherClassWorkspace } from "../api/teacher-classes.api";
import {
  listTeacherAttendanceHistory,
  listTeacherMarksHistory,
} from "../../teacher-history/api/teacher-history.api";
import {
  listTeacherLessonPlans,
  listTeacherResources,
} from "../../teacher-content/api/teacher-content.api";
import { TeacherClassWorkspacePage } from "./teacher-class-workspace-page";

const contextState = vi.hoisted(() => ({ campusId: "campus-1", pages: [] as string[] }));

vi.mock("../api/teacher-classes.api", () => ({ getTeacherClassWorkspace: vi.fn() }));
vi.mock("../../teacher-history/api/teacher-history.api", () => ({
  listTeacherAttendanceHistory: vi.fn(),
  listTeacherMarksHistory: vi.fn(),
}));
vi.mock("../../teacher-content/api/teacher-content.api", () => ({
  listTeacherLessonPlans: vi.fn(),
  listTeacherResources: vi.fn(),
}));
vi.mock("../../teacher-workspace/model/teacher-workspace-context", () => {
  const workspace = {
    academicYear: { id: "year-1", name: "2026–27" },
    assignments: [
      {
        id: "assignment-1",
        subjectOfferingId: "offering-1",
        campusId: "campus-1",
        campusName: "Main Campus",
        classId: "class-8",
        className: "Grade 8",
        sectionId: "section-8a",
        sectionName: "A",
        subjectName: "Mathematics",
        componentType: "THEORY",
        scheduledPeriods: 5,
        requiredPeriods: 5,
        unscheduledPeriods: 0,
        status: "COMPLETE",
      },
    ],
    timetableEntries: [],
  };
  return {
    useTeacherWorkspace: () => ({
      visibleNavigation: [{ pages: contextState.pages.map((id) => ({ id })) }],
      workspaceLoading: false,
      workspaceError: null,
      operatingContext: { campusId: contextState.campusId },
      workspace,
    }),
  };
});

const emptyPage = { items: [], page: 1, pageSize: 100, total: 0, totalPages: 1 };

describe("TeacherClassWorkspacePage", () => {
  afterEach(cleanup);

  beforeEach(() => {
    contextState.pages = [
      "attendance",
      "marks_entry",
      "lesson_plans",
      "teaching_resources",
      "schedule",
    ];
    vi.clearAllMocks();
    contextState.campusId = "campus-1";
    vi.mocked(getTeacherClassWorkspace).mockResolvedValue({
      teacher: { id: "teacher-1", name: "Ananya Rao" },
      academicYear: { id: "year-1", name: "2026–27" },
      assignment: {
        id: "assignment-1",
        subjectOfferingId: "offering-1",
        campusId: "campus-1",
        campusName: "Main Campus",
        className: "Grade 8",
        sectionName: "A",
        subjectName: "Mathematics",
        componentType: "THEORY",
        scheduledPeriods: 5,
        requiredPeriods: 5,
        unscheduledPeriods: 0,
        status: "COMPLETE",
      },
      students: [],
      timetableEntries: [],
      attendanceSummary: {
        sessionCount: 1,
        presentCount: 18,
        absentCount: 2,
        recordedCount: 20,
        attendanceRate: 90,
      },
    } as never);
    vi.mocked(listTeacherAttendanceHistory).mockResolvedValue({
      ...emptyPage,
      items: [
        {
          id: "attendance-1",
          date: "2026-11-30",
          subjectOfferingId: "offering-1",
          subjectName: "Mathematics",
          className: "Grade 8",
          sectionName: "A",
          startTime: "09:00",
          endTime: "09:45",
          status: "SUBMITTED",
          studentCount: 20,
          presentCount: 18,
          absentCount: 2,
        },
      ],
    });
    vi.mocked(listTeacherMarksHistory).mockResolvedValue({
      ...emptyPage,
      items: [
        {
          id: "marks-1",
          assessmentId: "assessment-1",
          assessmentName: "Unit Assessment 1",
          maximumMarks: 40,
          subjectOfferingId: "offering-1",
          subjectName: "Mathematics",
          className: "Grade 8",
          sectionName: "A",
          status: "SUBMITTED",
          studentCount: 20,
          recordedCount: 20,
          absentCount: 0,
          pendingCount: 0,
          updatedAt: "2026-11-30T12:00:00.000Z",
        },
      ],
    });
    vi.mocked(listTeacherLessonPlans).mockResolvedValue({
      ...emptyPage,
      items: [
        {
          id: "plan-1",
          title: "Linear equations",
          planDate: "2026-12-02",
          topics: "One-variable equations",
          learningObjectives: "Solve and verify equations",
          status: "READY",
        },
      ],
    } as never);
    vi.mocked(listTeacherResources).mockResolvedValue({
      ...emptyPage,
      items: [
        {
          id: "resource-1",
          title: "Practice worksheet",
          resourceType: "FILE",
          fileName: "linear-equations.pdf",
          status: "ACTIVE",
        },
      ],
    } as never);
  });

  it("hides unavailable actions and child tabs in a restricted class workspace", async () => {
    contextState.pages = ["attendance"];
    render(
      <MemoryRouter>
        <TeacherClassWorkspacePage />
      </MemoryRouter>,
    );
    expect(await screen.findByRole("button", { name: "Mark Attendance" })).toBeVisible();
    for (const name of [
      "Enter Marks",
      "Grading & Results",
      "Course Plan",
      "Study Resources",
      "Results Register",
      "Weekly Schedule",
    ])
      expect(screen.queryByRole("button", { name })).not.toBeInTheDocument();
    expect(listTeacherMarksHistory).not.toHaveBeenCalled();
  });

  it("loads assigned class attendance, grading, course plans and resources in their tabs", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <TeacherClassWorkspacePage />
      </MemoryRouter>,
    );
    expect(await screen.findByText("Class Workspace")).toBeInTheDocument();
    expect(screen.getByText("90.0%")).toBeInTheDocument();
    expect(screen.getByText("1 submitted session · 18/20 present")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Attendance" }));
    expect(await screen.findByText("18")).toBeInTheDocument();
    expect(screen.getByText("2")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Grading & Results" }));
    expect(await screen.findByText("Unit Assessment 1")).toBeInTheDocument();
    expect(screen.getByText("Open marks")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Course Plan" }));
    expect(await screen.findByText("Linear equations")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Study Resources" }));
    expect(await screen.findByText("Practice worksheet")).toBeInTheDocument();
    expect(listTeacherAttendanceHistory).toHaveBeenCalledWith({
      academicYearId: "year-1",
      subjectOfferingId: "offering-1",
      page: 1,
      pageSize: 100,
    });
  });

  it("clears an open class workspace when the selected campus has no matching assignment", async () => {
    const initialEntry = "/workspace/class-workspace";
    const view = render(
      <MemoryRouter initialEntries={[initialEntry]}>
        <TeacherClassWorkspacePage />
      </MemoryRouter>,
    );

    expect(await screen.findByText("Class Workspace")).toBeInTheDocument();
    expect(await screen.findByText("90.0%")).toBeInTheDocument();

    contextState.campusId = "campus-2";
    view.rerender(
      <MemoryRouter initialEntries={[initialEntry]}>
        <TeacherClassWorkspacePage />
      </MemoryRouter>,
    );

    expect(await screen.findByText("No assigned class found")).toBeInTheDocument();
    expect(screen.queryByText("Class Workspace")).not.toBeInTheDocument();
    expect(screen.queryByText("90.0%")).not.toBeInTheDocument();
    expect(getTeacherClassWorkspace).toHaveBeenCalledTimes(1);
  });
});
