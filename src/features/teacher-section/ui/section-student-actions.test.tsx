import { afterEach, expect, it, vi } from "vitest";
import { render, screen, cleanup, fireEvent, waitFor } from "@testing-library/react";
import { SectionStudentActions } from "./section-student-actions";
import type { TeacherSectionWorkspaceResult } from "../model/teacher-section.types";
const api = vi.hoisted(() => ({
  assignSectionMentor: vi.fn(),
  getStudentPortalAccess: vi.fn(),
  resetPortalPassword: vi.fn(),
  provisionPortalAccount: vi.fn(),
}));
vi.mock("../../students/api/students.api", () => api);
vi.mock("../api/teacher-section.api", () => api);
const student = {
  studentId: "learner-one",
  studentName: "Mihika",
  guardianName: "Nandan",
  openFollowUps: 0,
  registrationNumber: "REG-004",
};
const account = { id: "account-one", loginId: "TBL-S004", status: "ACTIVE" };
function view(canManageStudentLogin = true, canAssignMentor = true) {
  const section = {
    section: { name: "A", className: "BCA" },
    canManageStudentLogin,
    canAssignMentor,
    mentorOptions: [],
  } as unknown as TeacherSectionWorkspaceResult;
  render(
    <SectionStudentActions
      student={student}
      section={section}
      academicYearId="year"
      refresh={async () => {}}
    />,
  );
}
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});
it("hides actions for a teacher without delegated permissions", () => {
  view(false, false);
  expect(screen.queryByRole("button")).toBeNull();
  expect(api.getStudentPortalAccess).not.toHaveBeenCalled();
});
it("shows a student login on demand, confirms reset and clears the temporary password on close", async () => {
  api.getStudentPortalAccess.mockResolvedValue({
    studentAccount: account,
    parentAccount: { loginId: "parent-secret" },
  });
  api.resetPortalPassword.mockResolvedValue({ account, temporaryPassword: "temporary-example" });
  view();
  expect(api.getStudentPortalAccess).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText("Student login"));
  expect(await screen.findByText(account.loginId)).toBeTruthy();
  expect(screen.queryByText("parent-secret")).toBeNull();
  fireEvent.click(screen.getByText("Reset password"));
  expect(api.resetPortalPassword).not.toHaveBeenCalled();
  fireEvent.click(await screen.findByText("Confirm reset"));
  expect(await screen.findByText("temporary-example")).toBeTruthy();
  expect(api.resetPortalPassword).toHaveBeenCalledWith(account.id);
  fireEvent.click(screen.getByText("Done"));
  await waitFor(() => expect(screen.queryByText("temporary-example")).toBeNull());
});
it("never creates a login after a failed lookup or resets a disabled login", async () => {
  api.getStudentPortalAccess
    .mockRejectedValueOnce(new Error("failed"))
    .mockResolvedValueOnce({ studentAccount: { ...account, status: "DISABLED" } });
  view();
  fireEvent.click(screen.getByText("Student login"));
  fireEvent.click(await screen.findByText("Try again"));
  expect(await screen.findByText("Disabled")).toBeTruthy();
  expect(screen.queryByText("Create login")).toBeNull();
  expect(screen.queryByText("Reset password")).toBeNull();
});
it("issues credentials for the selected student without requesting an email", async () => {
  api.getStudentPortalAccess.mockResolvedValue({ studentAccount: null });
  api.provisionPortalAccount.mockResolvedValue({ account, temporaryPassword: "issued-password" });
  view();
  fireEvent.click(screen.getByText("Student login"));
  fireEvent.click(await screen.findByText("Create login"));
  expect(await screen.findByText("issued-password")).toBeTruthy();
  expect(api.provisionPortalAccount).toHaveBeenCalledWith({
    studentId: student.studentId,
    accountType: "STUDENT",
  });
});
it("explains missing mentor setup and does not fetch logins", async () => {
  view();
  fireEvent.click(screen.getByText("Assign mentor"));
  expect(await screen.findByText(/No mentor is available/)).toBeTruthy();
  expect(api.getStudentPortalAccess).not.toHaveBeenCalled();
});

function assigned(otherMentor = true) {
  const current = { employeeId: "teacher-1", name: "Meera Rao" };
  const section = {
    section: { name: "A", className: "BCA" },
    canAssignMentor: true,
    mentorOptions: [
      current,
      ...(otherMentor ? [{ employeeId: "teacher-2", name: "Ananya Rao" }] : []),
    ],
  } as unknown as TeacherSectionWorkspaceResult;
  const refresh = vi.fn(async () => {});
  render(
    <SectionStudentActions
      student={{
        ...student,
        mentorAssignmentId: "link-one",
        mentorEmployeeId: current.employeeId,
        mentorName: current.name,
      }}
      section={section}
      academicYearId="year"
      refresh={refresh}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "Change mentor" }));
  return refresh;
}
it("explains when no other mentor is eligible and preserves the current assignment", async () => {
  const refresh = assigned(false);
  expect(await screen.findByText(/No other mentor/)).toBeTruthy();
  expect(screen.queryByText("Confirm change")).toBeNull();
  fireEvent.click(screen.getByText("Close", { selector: "button" }));
  expect(api.assignSectionMentor).not.toHaveBeenCalled();
  expect(refresh).not.toHaveBeenCalled();
});
it("only offers other mentors, requires explicit confirmation and sends the assignment seen by the class teacher", async () => {
  const refresh = assigned();
  const confirm = await screen.findByRole("button", { name: "Confirm change" });
  expect(confirm.hasAttribute("disabled")).toBe(true);
  const select = screen.getByRole("combobox", { name: "New mentor" });
  fireEvent.keyDown(select, { key: "ArrowDown" });
  const option = await screen.findByRole("option", { name: "Ananya Rao" });
  expect(screen.queryByRole("option", { name: "Meera Rao" })).toBeNull();
  fireEvent.click(option);
  expect(api.assignSectionMentor).not.toHaveBeenCalled();
  fireEvent.click(confirm);
  await waitFor(() => expect(refresh).toHaveBeenCalledTimes(1));
  expect(api.assignSectionMentor).toHaveBeenCalledWith(
    expect.objectContaining({
      expectedAssignmentId: "link-one",
      studentId: "learner-one",
      mentorEmployeeId: "teacher-2",
      academicYearId: "year",
    }),
  );
  expect(api.getStudentPortalAccess).not.toHaveBeenCalled();
});
