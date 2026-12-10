import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { listCampusAcademicUnits } from "../../tenant-settings/api/settings.api";
import {
  listClasses,
  listPrograms,
  listSections,
  updateClass,
  updateProgram,
  updateSection,
} from "../api/academic-structure.api";
import { AcademicStructureManagement } from "./academic-structure-management";

const sessionState = vi.hoisted(() => ({ permissions: ["*"] as string[] }));

vi.mock("../../tenant-settings/api/settings.api", () => ({
  listCampusAcademicUnits: vi.fn(),
}));
vi.mock("../api/academic-structure.api", () => ({
  createClass: vi.fn(),
  createProgram: vi.fn(),
  createSection: vi.fn(),
  listClasses: vi.fn(),
  listPrograms: vi.fn(),
  listSections: vi.fn(),
  updateClass: vi.fn(),
  updateProgram: vi.fn(),
  updateSection: vi.fn(),
}));
vi.mock("../../tenant-settings/model/selected-campus-provider", () => ({
  useSelectedCampus: () => ({
    selectedCampus: { id: "campus-1", name: "Taralabalu Main Campus" },
    loading: false,
    error: null,
  }),
}));
vi.mock("../../session/model/session-provider", () => ({
  useSession: () => ({ session: { user: { permissions: sessionState.permissions } } }),
}));
vi.mock("./academic-structure-planner", () => ({
  AcademicStructurePlanner: () => null,
}));

const academicUnit = {
  id: "unit-1",
  tenantId: "tenant-1",
  campusId: "campus-1",
  code: "SCHOOL",
  name: "School",
  type: "SCHOOL" as const,
  curriculumOrAffiliationId: "CBSE",
  status: "ACTIVE" as const,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};
const program = {
  id: "program-1",
  campusId: "campus-1",
  academicUnitId: "unit-1",
  code: "PROG-001",
  name: "Primary School",
  description: "Old program description",
  status: "ACTIVE" as const,
};
const academicClass = {
  id: "class-1",
  campusId: "campus-1",
  programId: "program-1",
  code: "CLASS-001",
  name: "Grade 1",
  status: "ACTIVE" as const,
};
const section = {
  id: "section-1",
  campusId: "campus-1",
  programId: "program-1",
  classId: "class-1",
  code: "SEC-001",
  name: "Section A",
  status: "ACTIVE" as const,
};

describe("AcademicStructureManagement", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    sessionState.permissions = ["*"];
    vi.mocked(listCampusAcademicUnits).mockResolvedValue([academicUnit]);
    vi.mocked(listPrograms).mockResolvedValue([program]);
    vi.mocked(listClasses).mockResolvedValue([academicClass]);
    vi.mocked(listSections).mockResolvedValue([section]);
    vi.mocked(updateProgram).mockResolvedValue({ ...program, name: "Primary Education" });
    vi.mocked(updateClass).mockResolvedValue(academicClass);
    vi.mocked(updateSection).mockResolvedValue(section);
  });

  afterEach(cleanup);

  it("edits a program and submits an empty description to clear it", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <AcademicStructureManagement />
      </MemoryRouter>,
    );

    await user.click(await screen.findByRole("button", { name: "Edit Primary School" }));
    const dialog = within(screen.getByRole("dialog"));
    await user.clear(dialog.getByLabelText("Name"));
    await user.type(dialog.getByLabelText("Name"), "Primary Education");
    await user.clear(dialog.getByLabelText("Description"));
    await user.click(dialog.getByRole("button", { name: "Save changes" }));

    await waitFor(() =>
      expect(updateProgram).toHaveBeenCalledWith("program-1", {
        name: "Primary Education",
        description: "",
      }),
    );
  });

  it("shows a clear view-only message and hides all edit and create actions", async () => {
    sessionState.permissions = ["academics.programs.read", "academics.classes.read"];
    render(
      <MemoryRouter>
        <AcademicStructureManagement />
      </MemoryRouter>,
    );

    expect(await screen.findByRole("status")).toHaveTextContent("View-only access");
    expect(screen.queryByRole("button", { name: "Add program" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Add class" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Add section" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Edit Primary School" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Edit Grade 1" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Edit Section A" })).not.toBeInTheDocument();
  });
});
