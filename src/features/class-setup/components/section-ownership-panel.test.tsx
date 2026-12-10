import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Employee } from "../../staff/model/staff.types";
import type { Student } from "../../students/model/student.types";
import { SectionOwnershipPanel } from "./section-ownership-panel";

const teacher: Employee = {
  id: "employee-1",
  employeeCode: "EMP-001",
  fullName: "Meera Teacher",
  staffCategory: "TEACHING",
  staffType: "TEACHER",
  employmentType: "FULL_TIME",
  primaryCampusId: "campus-1",
  campusIds: ["campus-1"],
  joiningDate: "2025-06-01",
  status: "ACTIVE",
  loginStatus: "ACTIVE",
  inviteAttempts: 0,
  createdAt: "2025-06-01T00:00:00.000Z",
  updatedAt: "2025-06-01T00:00:00.000Z",
};

const student: Student = {
  id: "student-1",
  admissionApplicationId: "application-1",
  admissionNumber: "ADM-001",
  registrationNumber: "REG-001",
  name: "Aarav Student",
  phone: "9876543210",
  guardian: { name: "Parent" },
  status: "ACTIVE",
  createdAt: "2026-06-01T00:00:00.000Z",
  updatedAt: "2026-06-01T00:00:00.000Z",
  enrollment: {
    id: "enrollment-1",
    campusId: "campus-1",
    academicYearId: "year-1",
    programId: "program-1",
    classId: "class-1",
    sectionId: "section-1",
    rollNumber: "08",
    status: "ACTIVE",
    enrolledAt: "2026-06-01T00:00:00.000Z",
  },
};

describe("class leadership assignments", () => {
  afterEach(cleanup);

  it("assigns an employee as class teacher and an enrolled student as representative", async () => {
    const user = userEvent.setup();
    const onAssign = vi.fn().mockResolvedValue(undefined);
    const onAssignRepresentative = vi.fn().mockResolvedValue(undefined);

    render(
      <SectionOwnershipPanel
        sections={[{ id: "section-1", name: "Section A" }]}
        employees={[teacher]}
        students={[student]}
        responsibilities={[]}
        studentCounts={new Map([["section-1", 1]])}
        busy={false}
        onAssign={onAssign}
        onAssignRepresentative={onAssignRepresentative}
      />,
    );

    await user.selectOptions(screen.getByRole("combobox", { name: "Class teacher" }), teacher.id);
    await user.selectOptions(
      screen.getByRole("combobox", { name: "Class representative" }),
      student.id,
    );

    expect(onAssign).toHaveBeenCalledWith("section-1", teacher.id, "CLASS_TEACHER");
    expect(onAssignRepresentative).toHaveBeenCalledWith("section-1", student.id);
    expect(screen.getByRole("option", { name: "08 · Aarav Student" })).toBeInTheDocument();
  });
});
