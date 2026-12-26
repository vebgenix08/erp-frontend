import { InstitutionLetterhead } from "../../tenant-settings/model/institution-letterhead";
import { PrintDocuments } from "./academic-document";
import { render, screen, cleanup } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { AcademicStatement } from "./result-statement";
afterEach(cleanup);
const props = { name: "A learner", registration: "R01", exam: "Term 1" };
const subject = {
  subjectName: "Mathematics",
  percentage: 86,
  status: "PASS",
  components: [
    { name: "Internal", score: 18, maximumMarks: 20, status: "SCORED" },
    { name: "Written", score: 68, maximumMarks: 80, status: "SCORED" },
  ],
};
it("shows teaching attendance separately from a school score", () => {
  render(
    <AcademicStatement
      {...props}
      result={{ subjects: [{ ...subject, classesHeld: 40, classesAttended: 36 }], status: "PASS" }}
    />,
  );
  for (const value of ["18 / 20", "68 / 80", "86%", "40", "36", "Draft · Unpublished"])
    expect(screen.getByText(value)).toBeVisible();
  expect(screen.queryByText("Credits")).toBeNull();
  expect(screen.queryByText("90%")).toBeNull();
});
it("uses credit and grade values supplied by the result service", () => {
  render(
    <AcademicStatement
      {...props}
      issued="2026-10-10"
      result={{
        resultVersion: 2,
        cumulativeGradePointAverage: 8.75,
        subjects: [{ ...subject, courseCode: "MA101", credits: 3, gradePoint: 9 }],
        status: "PASS",
        gradePointAverage: 8.2,
      }}
    />,
  );
  expect(screen.queryByText(/Version 2/i)).toBeNull();
  for (const value of ["Credits", "Grade points", "Published", "GPA 8.2", "CGPA 8.75", "MA101"])
    expect(screen.getByText(value)).toBeVisible();
});
it("shows a withheld component without exposing its score or inventing attendance", () => {
  render(
    <AcademicStatement
      {...props}
      result={{
        subjects: [
          {
            subjectName: "Physics",
            status: "FAIL",
            components: [{ name: "Practical", status: "WITHHELD", score: 14, maximumMarks: 30 }],
          },
        ],
        status: "FAIL",
      }}
    />,
  );
  expect(screen.getByText("Withheld")).toBeVisible();
  expect(screen.queryByText(/14|0%/)).toBeNull();
});

it("separates component sums from weighted results and omits unavailable attendance", () => {
  render(
    <AcademicStatement
      {...props}
      result={{ status: "PASS", percentage: 77, subjects: [{ ...subject, percentage: 77 }] }}
    />,
  );
  expect(screen.getAllByText("77%")).toHaveLength(2);
  expect(screen.getAllByText("86 / 100").length).toBeGreaterThan(0);
  expect(screen.queryByText("Classes held")).toBeNull();
});
it("retains repeated assessment names and suppresses incomplete totals", () => {
  render(
    <AcademicStatement
      {...props}
      result={{
        status: "WITHHELD",
        subjects: [
          {
            ...subject,
            status: "WITHHELD",
            components: [
              { name: "Internal", maximumMarks: 20, status: "SCORED", score: 0 },
              { name: "Internal", maximumMarks: 20, status: "EXEMPT", score: 16 },
            ],
          },
        ],
      }}
    />,
  );
  expect(screen.getByText("0 / 20")).toBeVisible();
  expect(screen.getByText("Exempt")).toBeVisible();
  expect(screen.queryByText("Raw marks")).toBeNull();
  expect(screen.queryByText(/16/)).toBeNull();
});

it("prints credits gained separately from weighted credit points and the recorded average", () => {
  render(
    <AcademicStatement
      {...props}
      year="Academic Year 2026-2027"
      result={{
        subjects: [
          { ...subject, credits: 4, gradePoint: 9 },
          { ...subject, subjectName: "Science", credits: 2, gradePoint: 0, status: "FAIL" },
        ],
        status: "FAIL",
        gradePointAverage: 6,
      }}
    />,
  );
  for (const value of ["2026–27", "4 / 6", "36", "GPA 6"])
    expect(screen.getByText(value)).toBeVisible();
});

it("waits for the signed logo before printing, and warns after a failed lookup", () => {
  const view = (logoLoading: boolean, logoError = false) => (
    <InstitutionLetterhead.Provider value={{ logoLoading, logoError }}>
      <PrintDocuments />
    </InstitutionLetterhead.Provider>
  );
  const { rerender } = render(view(true));
  expect(screen.getByRole("button", { name: /Loading letterhead/ })).toBeDisabled();
  rerender(view(false));
  expect(screen.getByRole("button", { name: /Print/ })).toBeEnabled();
  rerender(view(false, true));
  expect(screen.getByRole("status")).toHaveTextContent("Logo unavailable");
});
