import { afterEach, it, expect, vi } from "vitest";
import { render, cleanup, fireEvent, screen } from "@testing-library/react";
import { PracticeList } from "./practice-list";
import { graphqlClient } from "../../../shared/api/graphql-client";
vi.mock("../../../shared/api/graphql-client", () => ({ graphqlClient: vi.fn() }));
const task = {
  id: "addition",
  version: 2,
  title: "Addition within ten",
  subjectName: "Mathematics",
  instructions: "How many pencils?",
  assignedDate: "2026-01-12",
};
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});
function open() {
  fireEvent.click(screen.getByText(/Coursework and practice/));
}
it("submits a learner response once and keeps the text after an interrupted request", async () => {
  vi.mocked(graphqlClient)
    .mockRejectedValueOnce(new Error("offline"))
    .mockResolvedValueOnce({
      submitMyPractice: {
        status: "SUBMITTED",
        version: 1,
        responseText: "Seven",
        submittedAt: "2026-12-01T00:00:00Z",
      },
    });
  render(<PracticeList studentId="learner" audience="student" items={[task]} />);
  open();
  fireEvent.click(screen.getByRole("button", { name: "Write answer" }));
  const answer = screen.getByRole("textbox", { name: "Your answer" });
  fireEvent.change(answer, { target: { value: "Seven" } });
  fireEvent.click(screen.getByRole("button", { name: "Submit answer" }));
  expect(await screen.findByRole("alert")).toBeTruthy();
  expect(answer).toHaveValue("Seven");
  fireEvent.click(screen.getByRole("button", { name: "Submit answer" }));
  expect(await screen.findByRole("status")).toHaveTextContent("Submitted");
  expect(screen.queryByRole("button", { name: "Submit answer" })).toBeNull();
  expect(graphqlClient).toHaveBeenCalledWith(expect.stringContaining("SubmitMyPractice"), {
    input: {
      studentId: "learner",
      courseworkId: task.id,
      courseworkVersion: 2,
      expectedVersion: 0,
      responseText: "Seven",
    },
  });
});
it("shows feedback to parents without allowing them to submit work", () => {
  render(
    <PracticeList
      studentId="learner"
      audience="parent"
      items={[
        {
          ...task,
          submission: {
            version: 2,
            status: "RETURNED",
            feedback: "Show the addition.",
            submittedAt: "2026-12-01T00:00:00Z",
          },
        },
      ]}
    />,
  );
  open();
  expect(screen.getByText("Show the addition.")).toBeTruthy();
  expect(screen.queryByRole("button")).toBeNull();
});
it("distinguishes a missed deadline from a mark of zero", () => {
  render(
    <PracticeList
      studentId="learner"
      audience="student"
      items={[{ ...task, submissionDate: "2020-01-01" }]}
    />,
  );
  open();
  expect(screen.getByText("Submission window closed")).toBeTruthy();
  expect(screen.queryByRole("button")).toBeNull();
});
