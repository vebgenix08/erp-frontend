import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Campus } from "../../tenant-settings/model/settings.types";
import { AcademicResponsibilityAssignment } from "./academic-responsibility-assignment";

const mocks = vi.hoisted(() => ({
  addAcademicResponsibility: vi.fn(),
  listPrograms: vi.fn(),
  canManage: true,
}));

vi.mock("../../session/model/session-provider", () => ({
  useSession: () => ({
    session: {
      user: {
        permissions: mocks.canManage ? ["academics.faculty-planning.manage"] : [],
      },
    },
  }),
}));
vi.mock("../../tenant-settings/model/selected-academic-year-provider", () => ({
  useSelectedAcademicYear: () => ({
    selectedAcademicYear: {
      id: "year-2026",
      name: "2026-27",
      startDate: "2026-06-01T00:00:00.000Z",
      endDate: "2027-03-31T18:29:59.999Z",
    },
  }),
}));
vi.mock("../../academic-planning/api/academic-planning.api", () => ({
  addAcademicResponsibility: mocks.addAcademicResponsibility,
}));
vi.mock("../../academic-structure/api/academic-structure.api", () => ({
  listPrograms: mocks.listPrograms,
}));

describe("AcademicResponsibilityAssignment", () => {
  afterEach(cleanup);

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.canManage = true;
    mocks.listPrograms.mockImplementation(async (campusId: string) =>
      campusId === "campus-north"
        ? [{ id: "program-primary", campusId, name: "Primary School", status: "ACTIVE" }]
        : [],
    );
    mocks.addAcademicResponsibility.mockResolvedValue({ id: "responsibility-new" });
  });

  it("saves an HOD responsibility scoped to a selected campus program and date range", async () => {
    const user = userEvent.setup();
    const onSaved = vi.fn().mockResolvedValue(undefined);
    const campuses = [
      { id: "campus-main", name: "Taralabalu Campus" },
      { id: "campus-north", name: "Aarohan North Learning Campus" },
    ] as Campus[];

    render(
      <AcademicResponsibilityAssignment
        employeeId="employee-hod"
        employeeCampusIds={campuses.map((campus) => campus.id)}
        campuses={campuses}
        onSaved={onSaved}
      />,
    );

    await user.selectOptions(
      screen.getByRole("combobox", { name: "Responsibility campus" }),
      "campus-north",
    );
    await user.selectOptions(screen.getByRole("combobox", { name: "Responsibility" }), "HOD");
    await user.selectOptions(
      await screen.findByRole("combobox", { name: "Program" }),
      "program-primary",
    );
    await user.clear(screen.getByLabelText("Effective until"));
    await user.type(screen.getByLabelText("Effective until"), "2026-12-10");
    await user.click(screen.getByRole("button", { name: "Assign responsibility" }));

    await waitFor(() => expect(mocks.addAcademicResponsibility).toHaveBeenCalledTimes(1));
    expect(mocks.addAcademicResponsibility).toHaveBeenCalledWith(
      expect.objectContaining({
        employeeId: "employee-hod",
        campusId: "campus-north",
        academicYearId: "year-2026",
        responsibilityType: "HOD",
        programId: "program-primary",
        effectiveUntil: expect.any(String),
      }),
    );
    expect(onSaved).toHaveBeenCalledOnce();
    expect(await screen.findByRole("status")).toHaveTextContent("Responsibility assigned.");
  });

  it("does not show the assignment form or load programs without the manage permission", async () => {
    mocks.canManage = false;
    render(
      <AcademicResponsibilityAssignment
        employeeId="employee-hod"
        employeeCampusIds={["campus-north"]}
        campuses={[{ id: "campus-north", name: "Aarohan North Learning Campus" } as Campus]}
        onSaved={vi.fn().mockResolvedValue(undefined)}
      />,
    );

    expect(screen.queryByText("Assign program responsibility")).not.toBeInTheDocument();
    await waitFor(() => expect(mocks.listPrograms).not.toHaveBeenCalled());
  });
});
