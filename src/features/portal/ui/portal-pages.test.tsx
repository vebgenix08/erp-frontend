import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, it, expect, vi } from "vitest";
import type { PortalStudentSummary } from "../model/portal.types";
import { StudentLearningPage } from "../../student-portal/ui/student-learning-page";
import { StudentTimetablePage } from "../../student-portal/ui/student-timetable-page";
import { PortalAttendancePage } from "./portal-attendance";
import { PortalResultsPage } from "./portal-results-page";

const student: PortalStudentSummary = {
  studentId: "student",
  fullName: "Asha Rao",
  registrationNumber: "REG-001",
  academicUnitType: "DEGREE",
  attendance: {
    held: 3,
    attended: 2,
    absent: 1,
    percentage: 66.67,
    bySubject: [{ subjectName: "English", held: 3, attended: 2, percentage: 66.67 }],
    recentSessions: [
      {
        date: "2026-12-11",
        subjectName: "English",
        status: "PRESENT",
        startTime: "13:15",
        endTime: "14:00",
        corrected: true,
      },
    ],
  },
  timetable: [
    { dayOfWeek: "MONDAY", startTime: "13:15", endTime: "14:15", subjectName: "Mathematics" },
    { dayOfWeek: "MONDAY", startTime: "9:00", endTime: "10:00", subjectName: "English" },
  ],
  examinations: [
    {
      name: "Final",
      mode: "ON_CAMPUS",
      status: "SCHEDULED",
      startDate: "2026-12-21",
      endDate: "2026-12-21",
      papers: [
        {
          subjectName: "Chemistry",
          componentName: "Semester End Examination",
          date: "2026-12-21",
          startTime: "13:00",
          durationMinutes: 120,
          maximumMarks: 100,
        },
      ],
    },
  ],
  results: [
    {
      examinationName: "Midterm",
      publishedAt: "2026-12-10T18:39:25.283Z",
      status: "PASS",
      percentage: 80,
      subjects: [
        {
          subjectName: "English",
          status: "PASS",
          grade: "A",
          components: [
            { name: "Lab", score: 0, maximumMarks: 5, status: "PRESENT" },
            { name: "Theory", score: null, maximumMarks: 95, status: "NOT_EVALUATED" },
          ],
        },
      ],
    },
  ],
  learningResources: [
    {
      title: "Guide",
      subjectName: "Chemistry",
      resourceType: "LINK",
      externalUrl: "https://example.com/",
      updatedAt: "2026-12-12",
    },
    {
      title: "Workbook",
      subjectName: "English",
      resourceType: "LINK",
      externalUrl: "javascript:void(0)",
      updatedAt: "2026-12-11",
    },
  ],
  notices: [],
};
vi.mock("../model/use-portal-context", () => ({
  usePortalContext: () => ({ selectedStudent: student }),
}));
function choose(name: string) {
  fireEvent.click(screen.getByRole("button", { name }));
}
describe("Student and Parent screens", () => {
  afterEach(cleanup);
  it("sorts lessons by time and lets students check a free day", () => {
    render(<StudentTimetablePage />);
    expect(screen.getAllByRole("listitem")[0]).toHaveTextContent("9:00 AM");
    expect(screen.getByText("1:15 PM")).toBeVisible();
    choose("Day");
    choose("Sunday");
    expect(screen.getByText("No classes scheduled")).toBeVisible();
    choose("Monday");
    expect(screen.getByText("Mathematics")).toBeVisible();
  });
  it("keeps zero scores distinct from unevaluated work and switches to the timetable", () => {
    render(<PortalResultsPage audience="parent" />);
    expect(screen.getByText("Published 11 Dec 2026")).toBeVisible();
    const summary = screen.getByText("English").closest("summary");
    expect(summary).toBeTruthy();
    fireEvent.click(summary!);
    expect(screen.getByText("0 / 5")).toBeVisible();
    expect(screen.getByText("Not evaluated")).toBeVisible();
    choose("Schedule");
    expect(screen.getByText("Semester End Examination")).toBeVisible();
    expect(screen.getByText(/1:00 PM/)).toBeVisible();
    expect(screen.queryByText("Midterm")).toBeNull();
  });
  it("shows only the enrolled semester choices and keeps current attendance as the default", () => {
    const first = {
      semesterId: "one",
      semesterNumber: 1,
      studyYear: 1,
      startDate: "2026-06-01",
      endDate: "2026-12-31",
    };
    const second = {
      semesterId: "two",
      semesterNumber: 2,
      studyYear: 1,
      startDate: "2027-01-01",
      endDate: "2027-05-31",
    };
    student.degree = { ...second, batchName: "2026-2030" };
    student.studySemesters = [second, first];
    try {
      render(<PortalAttendancePage audience="student" />);
      expect(screen.getByRole("combobox", { name: "Semester" })).toHaveTextContent(
        "Semester 2 / Year 1 (current)",
      );
      expect(screen.getByText("66.67%")).toBeVisible();
    } finally {
      delete student.degree;
      delete student.studySemesters;
    }
  });
  it("shows course-level attendance with a separate recent register", () => {
    render(<PortalAttendancePage audience="parent" />);
    expect(screen.getByText("By course")).toBeVisible();
    expect(screen.getByText("66.67%")).toBeVisible();
    choose("Recent classes");
    expect(screen.getByText("English")).toBeVisible();
    expect(screen.getByText(/11 Dec 2026.*1:15.*2:00.*Corrected/i)).toBeVisible();
  });
  it("filters by subject, resets empty searches and does not open non-web URLs", () => {
    render(<StudentLearningPage />);
    expect(screen.getAllByRole("link")).toHaveLength(1);
    const search = screen.getByRole("searchbox");
    fireEvent.change(search, { target: { value: "english" } });
    expect(screen.getByText("Workbook")).toBeVisible();
    expect(screen.queryByRole("link")).toBeNull();
    fireEvent.change(search, { target: { value: "missing" } });
    choose("Clear search");
    expect(screen.getByRole("link")).toHaveAttribute("href", "https://example.com/");
  });
});
