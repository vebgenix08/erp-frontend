import { cleanup, render, screen, within } from "@testing-library/react";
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
    expect(
      within(classFilter).getByRole("option", { name: "Class 1 · School Education" }),
    ).toBeInTheDocument();
    expect(
      within(classFilter).getByRole("option", { name: "Class 1 · Pre-University" }),
    ).toBeInTheDocument();
    expect(
      within(classFilter).queryByRole("option", { name: "class-1-school" }),
    ).not.toBeInTheDocument();
    expect(sectionFilter).toBeDisabled();
    expect(subjectFilter).toBeDisabled();

    await user.selectOptions(classFilter, "class-2");
    expect(sectionFilter).toBeEnabled();
    expect(within(sectionFilter).getByRole("option", { name: "A" })).toBeInTheDocument();
    expect(within(sectionFilter).getByRole("option", { name: "B" })).toBeInTheDocument();
    expect(within(sectionFilter).queryByRole("option", { name: "C" })).not.toBeInTheDocument();

    await user.selectOptions(sectionFilter, "section-2a");
    expect(subjectFilter).toBeEnabled();
    expect(within(subjectFilter).getByRole("option", { name: "Mathematics" })).toBeInTheDocument();
    expect(
      within(subjectFilter).queryByRole("option", { name: "Science" }),
    ).not.toBeInTheDocument();

    await user.selectOptions(classFilter, "class-3");
    expect(sectionFilter).toHaveValue("");
    expect(subjectFilter).toBeDisabled();
    expect(within(sectionFilter).getByRole("option", { name: "C" })).toBeInTheDocument();
  });
});
