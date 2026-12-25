import {
  listTeacherAttendanceHistory,
  listTeacherMarksHistory,
} from "../../teacher-history/api/teacher-history.api";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getTeacherMarksWorkspace } from "../../teacher-marks/api/teacher-marks.api";
import type { TeacherMarksWorkspace } from "../../teacher-marks/model/teacher-marks.types";
import { TeacherReportsPage } from "./teacher-reports-page";

vi.mock("../../teacher-marks/api/teacher-marks.api", () => ({
  getTeacherMarksWorkspace: vi.fn(),
}));
vi.mock("../../teacher-history/api/teacher-history.api", () => ({
  listTeacherAttendanceHistory: vi.fn(),
  listTeacherMarksHistory: vi.fn(),
}));
vi.mock("../model/teacher-workspace-context", () => ({
  useTeacherWorkspace: () => ({
    operatingContext: {
      academicYearId: "year-1",
      academicYearName: "2026–27",
      campusId: "campus-1",
      campusName: "Main Campus",
    },
    accessLabel: "Teacher",
  }),
}));

const workspace: TeacherMarksWorkspace = {
  teacher: { id: "teacher-1", name: "Ananya Rao" },
  academicYear: { id: "year-1", name: "2026–27" },
  offerings: [
    {
      id: "offering-2a-math",
      campusId: "campus-1",
      campusName: "Main Campus",
      classId: "class-2",
      className: "Grade 2",
      sectionId: "section-2a",
      sectionName: "A",
      subjectName: "Mathematics",
    },
    {
      id: "offering-2b-science",
      campusId: "campus-1",
      campusName: "Main Campus",
      classId: "class-2",
      className: "Grade 2",
      sectionId: "section-2b",
      sectionName: "B",
      subjectName: "Science",
    },
    {
      id: "offering-3c-english",
      campusId: "campus-1",
      campusName: "Main Campus",
      classId: "class-3",
      className: "Grade 3",
      sectionId: "section-3c",
      sectionName: "C",
      subjectName: "English",
    },
    {
      id: "offering-school-class-1",
      campusId: "campus-1",
      campusName: "Main Campus",
      programName: "School Education",
      classId: "class-1-school",
      className: "Class 1",
      sectionId: "section-1-school-a",
      sectionName: "A",
      subjectName: "English",
    },
    {
      id: "offering-pu-class-1",
      campusId: "campus-1",
      campusName: "Main Campus",
      programName: "Pre-University",
      classId: "class-1-pu",
      className: "Class 1",
      sectionId: "section-1-pu-a",
      sectionName: "A",
      subjectName: "English",
    },
  ],
  assessments: [],
  students: [],
  summary: { students: 0, recorded: 0, absent: 0, pending: 0 },
  canEdit: true,
};

describe("TeacherReportsPage", () => {
  afterEach(cleanup);

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getTeacherMarksWorkspace).mockResolvedValue(workspace);
  });

  it("loads only the chosen class sections and resets a stale section when class changes", async () => {
    const user = userEvent.setup();
    render(<TeacherReportsPage />);

    const classFilter = await screen.findByLabelText("Report class");
    const sectionFilter = screen.getByLabelText("Report section");
    const subjectFilter = screen.getByLabelText("Report subject");
    expect(sectionFilter).toBeDisabled();
    expect(subjectFilter).toBeDisabled();
    await user.click(classFilter);
    expect(screen.getByRole("option", { name: "Class 1 · School Education" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Class 1 · Pre-University" })).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: "class-1-school" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("option", { name: "Grade 2" }));
    expect(sectionFilter).toBeEnabled();
    await user.click(sectionFilter);
    expect(screen.getByRole("option", { name: "A" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "B" })).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: "C" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("option", { name: "A" }));
    expect(subjectFilter).toBeEnabled();
    await user.click(subjectFilter);
    expect(screen.queryByRole("option", { name: "Science" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("option", { name: "Mathematics" }));
    await user.click(classFilter);
    await user.click(screen.getByRole("option", { name: "Grade 3" }));
    expect(sectionFilter).toHaveTextContent("All sections");
    expect(subjectFilter).toBeDisabled();
    await user.click(sectionFilter);
    expect(screen.getByRole("option", { name: "C" })).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: "A" })).not.toBeInTheDocument();
  });

  it("keeps same-name classes separate in generated attendance and limits the request to the selected class", async () => {
    const user = userEvent.setup();
    const base = {
      date: "2026-12-15",
      className: "Class 1",
      sectionName: "A",
      startTime: "10:00",
      endTime: "10:45",
      studentCount: 20,
      presentCount: 18,
      absentCount: 2,
      status: "SUBMITTED" as const,
    };
    vi.mocked(listTeacherAttendanceHistory).mockResolvedValueOnce({
      page: 1,
      total: 2,
      pageSize: 100,
      totalPages: 1,
      items: [
        {
          ...base,
          id: "morning",
          subjectOfferingId: "offering-school-class-1",
          subjectName: "English language",
        },
        {
          ...base,
          id: "afternoon",
          subjectOfferingId: "offering-pu-class-1",
          subjectName: "English literature",
        },
      ],
    });
    render(<TeacherReportsPage />);
    await user.click(await screen.findByRole("combobox", { name: "Report class" }));
    await user.click(screen.getByRole("option", { name: "Class 1 · Pre-University" }));
    expect(listTeacherAttendanceHistory).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Generate report" }));
    expect(await screen.findByRole("cell", { name: "English literature" })).toBeInTheDocument();
    expect(screen.queryByRole("cell", { name: "English language" })).not.toBeInTheDocument();
    expect(screen.queryByRole("combobox", { name: "Filter by Class" })).not.toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Filter by Section" })).toBeEnabled();
    await user.click(screen.getByRole("combobox", { name: "Rows per page" }));
    await user.click(screen.getByRole("option", { name: "25" }));
    expect(screen.getByRole("combobox", { name: "Rows per page" })).toHaveTextContent("25");
    expect(getTeacherMarksWorkspace).toHaveBeenCalledWith({
      academicYearId: "year-1",
      campusId: "campus-1",
      metadataOnly: true,
    });
    expect(listTeacherAttendanceHistory).toHaveBeenCalledWith({
      page: 1,
      pageSize: 100,
      academicYearId: "year-1",
      classId: "class-1-pu",
    });
  });
  it("preserves all five assessment statuses in the submission register", async () => {
    const user = userEvent.setup();
    const statuses = ["DRAFT", "SUBMITTED", "CHANGES_REQUESTED", "APPROVED", "LOCKED"] as const;
    vi.mocked(listTeacherMarksHistory).mockResolvedValueOnce({
      page: 1,
      total: 5,
      pageSize: 100,
      totalPages: 1,
      items: statuses.map((status, i) => ({
        id: String(i),
        subjectOfferingId: "offering-2a-math",
        subjectName: "Mathematics",
        className: "Grade 2",
        sectionName: "A",
        assessmentId: String(i),
        assessmentName: "Internal assessment " + (i + 1),
        maximumMarks: 50,
        status,
        studentCount: 20,
        recordedCount: 19,
        absentCount: 1,
        pendingCount: 0,
        updatedAt: "2026-11-01T08:15:00Z",
      })),
    });
    render(<TeacherReportsPage />);
    await user.click(await screen.findByRole("combobox", { name: "Report type" }));
    await user.click(screen.getByRole("option", { name: "Assessment Submission Status" }));
    expect(listTeacherMarksHistory).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Generate report" }));
    for (const name of ["Draft", "Submitted", "Changes requested", "Approved", "Locked"])
      expect(await screen.findByRole("cell", { name })).toBeInTheDocument();
  });
});
