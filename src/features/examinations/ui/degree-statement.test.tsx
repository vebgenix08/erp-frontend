import { cleanup, render, screen, fireEvent } from "@testing-library/react";
import { vi, expect, it, afterEach } from "vitest";
import { DegreeStatement } from "./degree-statement";
const client = vi.hoisted(() => vi.fn());
vi.mock("../../../shared/api/graphql-client", () => ({ graphqlClient: client }));
afterEach(() => {
  cleanup();
  client.mockReset();
});
const row = {
  subjectName: "Linear algebra",
  courseCode: "MA101",
  credits: 3,
  grade: "F",
  gradePoint: 0,
  status: "FAIL",
  resultId: "one",
  offeringId: "math",
  academicYearId: "y",
  classId: "c",
  exam: "First semester",
  publishedAt: "2026-12-26T12:30:00Z",
  eligible: true,
  registered: false,
  version: 0,
};
it("loads only on demand and registers one failed course after confirmation", async () => {
  client
    .mockResolvedValueOnce({ degreeAcademicRecord: [row] })
    .mockResolvedValueOnce({ recordDegreeBacklog: true })
    .mockResolvedValueOnce({ degreeAcademicRecord: [{ ...row, registered: true, version: 1 }] });
  render(
    <DegreeStatement
      name="Harish"
      origin={{ campus: "Sahyadri" }}
      source={{
        studentId: "s",
        manage: true,
        history: [{ classId: "c", academicYearId: "y", degree: { semesterNumber: 1 } }],
        years: [{ id: "y", startDate: "2026-06-01", endDate: "2027-05-31" }],
      }}
    />,
  );
  expect(client).toHaveBeenCalledTimes(0);
  fireEvent.click(screen.getByText("Consolidated record"));
  fireEvent.click(await screen.findByText("Register backlog"));
  expect(client).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByText("Confirm"));
  await screen.findByText("Registered for backlog");
  expect(client.mock.calls[1]?.[1].input).toEqual({
    studentId: "s",
    resultId: "one",
    offeringId: "math",
    version: 0,
    register: true,
  });
});
it("uses the family data without an admin request and suppresses withheld grades", async () => {
  render(
    <DegreeStatement
      name="Anagha"
      origin={{ campus: "Sahyadri" }}
      source={{
        results: [
          {
            examinationName: "Semester finals",
            publishedAt: row.publishedAt,
            status: "WITHHELD",
            subjects: [{ ...row, status: "WITHHELD", grade: "A+", gradePoint: 10, components: [] }],
          },
        ],
      }}
    />,
  );
  fireEvent.click(screen.getByText("Consolidated record"));
  await screen.findByText("MA101");
  expect(screen.getAllByRole("cell").map((cell) => cell.getAttribute("data-title"))).toEqual([
    "Course",
    "Credits",
    "Grade",
    "Points",
    "Result",
  ]);
  expect(screen.queryByText("A+")).toBeNull();
  expect(screen.queryByText("Register backlog")).toBeNull();
  expect(client).toHaveBeenCalledTimes(0);
});
