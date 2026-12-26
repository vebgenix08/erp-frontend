import { afterEach, expect, it, vi } from "vitest";
import { render, screen, cleanup, fireEvent, waitFor } from "@testing-library/react";
import { TeacherMentoringPage } from "./teacher-mentoring-page";

const api = vi.hoisted(() => ({
  listTeacherMentees: vi.fn(),
  getTeacherMenteeWorkspace: vi.fn(),
  saveTeacherMentorInteraction: vi.fn(),
}));
vi.mock("../api/teacher-mentoring.api", () => api);
vi.mock("../../teacher-workspace/model/teacher-workspace-context", () => {
  const workspace = {
    academicYear: { id: "year", name: "2026-27" },
    responsibilities: [{ responsibilityType: "MENTOR" }],
  };
  return { useTeacherWorkspace: () => ({ workspace }) };
});
const first = {
  studentName: "Mihika Nandan",
  assignmentId: "first",
  registrationNumber: "REG-004",
  className: "BCA",
};
const second = {
  ...first,
  studentName: "Kavya Menon",
  registrationNumber: "REG-005",
  assignmentId: "second",
};
const page = (items: (typeof first)[]) => ({
  items,
  total: items.length,
  page: 1,
  totalPages: 1,
  openActions: 0,
  pendingFollowUps: 0,
});
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

it("discards a former mentee's dialog without applying it to the remaining student", async () => {
  api.listTeacherMentees
    .mockResolvedValueOnce(page([first, second]))
    .mockResolvedValue(page([second]));
  api.getTeacherMenteeWorkspace.mockImplementation((id) =>
    Promise.resolve({ mentee: id === "first" ? first : second, interactions: [] }),
  );
  render(<TeacherMentoringPage />);
  fireEvent.click(await screen.findByText("Add interaction"));
  expect(await screen.findByText("Record mentoring interaction")).toBeTruthy();
  fireEvent.focus(window);
  await waitFor(() => expect(screen.queryByText("Record mentoring interaction")).toBeNull());
  expect(screen.queryByText(first.studentName)).toBeNull();
  await waitFor(() => expect(api.getTeacherMenteeWorkspace).toHaveBeenLastCalledWith("second"));
  expect(api.saveTeacherMentorInteraction).not.toHaveBeenCalled();
});
it("receives a newly assigned student after focus, and clears the last mentee after refresh", async () => {
  api.listTeacherMentees
    .mockResolvedValueOnce(page([]))
    .mockResolvedValueOnce(page([first]))
    .mockResolvedValue(page([]));
  api.getTeacherMenteeWorkspace.mockResolvedValue({ mentee: first, interactions: [] });
  render(<TeacherMentoringPage />);
  expect(await screen.findByText("No mentees assigned")).toBeTruthy();
  fireEvent.focus(window);
  await screen.findByText("Add interaction");
  expect(screen.getAllByText(first.studentName).length).toBeGreaterThan(0);
  fireEvent.click(screen.getByText("Refresh mentees"));
  await screen.findByText("No mentees assigned");
  expect(screen.queryByText(first.studentName)).toBeNull();
  expect(api.getTeacherMenteeWorkspace).toHaveBeenCalledTimes(1);
});
