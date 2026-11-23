import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TeacherWorkloadWorkspace } from "../../teacher-workload/model/teacher-workload.types";
import {
  getTeacherSectionExaminationWorkspace,
  getTeacherSectionWorkspace,
} from "../api/teacher-section.api";
import { TeacherSectionWorkspacePage } from "./teacher-section-workspace-page";

const workspaceState = vi.hoisted(() => ({ current: null as TeacherWorkloadWorkspace | null }));

vi.mock("../../teacher-workspace/model/teacher-workspace-context", () => ({
  useTeacherWorkspace: () => ({
    operatingContext: { campusId: "campus-main" },
    workspace: workspaceState.current,
    workspaceLoading: false,
    workspaceError: null,
  }),
}));
vi.mock("../api/teacher-section.api", () => ({
  getTeacherSectionWorkspace: vi.fn(),
  getTeacherSectionExaminationWorkspace: vi.fn(),
  resolveTeacherSectionFollowUp: vi.fn(),
  saveTeacherSectionFollowUp: vi.fn(),
}));

const workload = {
  teacher: {
    id: "teacher-ananya",
    employeeCode: "EMP-08",
    fullName: "Ananya Rao",
    staffType: "TEACHER",
    primaryCampusId: "campus-main",
    campusIds: ["campus-main"],
  },
  academicYear: { id: "year-2026", name: "2026-2027" },
  responsibilities: [
    {
      id: "responsibility-8a",
      responsibilityType: "CLASS_TEACHER",
      campusId: "campus-main",
      campusName: "Greenfield Campus",
      classId: "class-8",
      className: "Class 8",
      sectionId: "section-8a",
      sectionName: "Section A",
      effectiveFrom: "2026-06-01",
    },
  ],
} as unknown as TeacherWorkloadWorkspace;

const sectionWorkspace = {
  section: {
    id: "section-8a",
    name: "Section A",
    classId: "class-8",
    className: "Class 8",
    campusId: "campus-main",
  },
  availableSections: [
    { id: "section-8a", name: "Section A", className: "Class 8", campusId: "campus-main" },
  ],
  summary: {
    totalStudents: 1,
    presentToday: 1,
    absentToday: 0,
    attendanceSessionsToday: 1,
    openFollowUps: 0,
    marksSheetsSubmitted: 1,
    marksSheetsPending: 0,
  },
  students: [],
  timetable: [],
  followUps: [],
};

const examWorkspace = {
  section: sectionWorkspace.section,
  events: [
    {
      id: "event-term-1",
      name: "Term 1 Examination",
      status: "RESULTS_PUBLISHED",
      startDate: "2026-10-10",
      endDate: "2026-10-20",
      paperCount: 1,
    },
  ],
  eventId: "event-term-1",
  papers: [
    {
      id: "paper-math",
      subjectName: "Mathematics",
      examDate: "2026-10-10",
      maximumMarks: 100,
      sheetStatus: "APPROVED",
    },
  ],
  candidates: {
    items: [
      {
        candidateId: "candidate-aarav",
        studentId: "student-aarav",
        studentName: "Aarav Sharma",
        admissionNumber: "ADM/2026/0010",
        registrationNumber: "REG/2026/0010",
        rollNumber: "8A-01",
        papers: [
          {
            paperId: "paper-math",
            attendanceStatus: "PRESENT",
            evaluationStatus: "RECORDED",
            score: 82,
            maximumMarks: 100,
          },
        ],
        publishedResult: { percentage: 82, grade: "B+", status: "PASS" },
      },
    ],
    page: 1,
    pageSize: 25,
    total: 1,
    totalPages: 1,
  },
};

describe("TeacherSectionWorkspacePage examination overview", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    workspaceState.current = workload;
    vi.mocked(getTeacherSectionWorkspace).mockResolvedValue(sectionWorkspace);
    vi.mocked(getTeacherSectionExaminationWorkspace).mockResolvedValue(examWorkspace);
  });

  afterEach(() => cleanup());

  it("loads the section-wide marks matrix only when opened and exposes no edit controls", async () => {
    render(<TeacherSectionWorkspacePage />);
    await screen.findByText("Section Workspace");
    expect(getTeacherSectionExaminationWorkspace).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "EXAMINATIONS" }));
    expect(await screen.findByText("Examination marks overview")).toBeTruthy();
    expect(await screen.findByText("Aarav Sharma")).toBeTruthy();
    expect(screen.getByText("82 / 100")).toBeTruthy();
    expect(screen.getByText("82% · B+")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /save marks|edit marks/i })).toBeNull();
    await waitFor(() => expect(getTeacherSectionExaminationWorkspace).toHaveBeenCalled());
  });
});
