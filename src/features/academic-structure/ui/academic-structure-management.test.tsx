import { act, cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { listCampusAcademicUnits } from "../../tenant-settings/api/settings.api";
import {
  createClass,
  createProgram,
  createSection,
  listClasses,
  listPrograms,
  listSections,
  updateClass,
  updateProgram,
  updateSection,
} from "../api/academic-structure.api";
import type { AcademicClass, Program, Section } from "../model/academic-structure.types";
import { AcademicStructureManagement } from "./academic-structure-management";

const sessionState = vi.hoisted(() => ({ permissions: ["*"] as string[] }));
const campusState = vi.hoisted(() => ({
  selectedCampus: { id: "campus-1", name: "Taralabalu Main Campus" },
}));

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
    selectedCampus: campusState.selectedCampus,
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
    campusState.selectedCampus = { id: "campus-1", name: "Taralabalu Main Campus" };
    vi.mocked(listCampusAcademicUnits).mockResolvedValue([academicUnit]);
    vi.mocked(listPrograms).mockResolvedValue([program]);
    vi.mocked(listClasses).mockResolvedValue([academicClass]);
    vi.mocked(listSections).mockResolvedValue([section]);
    vi.mocked(updateProgram).mockResolvedValue({ ...program, name: "Primary Education" });
    vi.mocked(updateClass).mockResolvedValue(academicClass);
    vi.mocked(updateSection).mockResolvedValue(section);
  });

  afterEach(cleanup);

  it.each(["SCHOOL", "PU", "DEGREE"] as const)(
    "limits the batch calendar to degree units for %s",
    async (type) => {
      vi.mocked(listCampusAcademicUnits).mockResolvedValue([{ ...academicUnit, type }]);
      render(
        <MemoryRouter>
          <AcademicStructureManagement />
        </MemoryRouter>,
      );
      await screen.findByRole("button", { name: "Edit Primary School" });
      expect(Boolean(screen.queryByRole("button", { name: "Degree batches" }))).toBe(
        type === "DEGREE",
      );
    },
  );

  it("ignores academic-unit responses from the previous campus after a campus switch", async () => {
    const nextUnit = {
      ...academicUnit,
      id: "unit-2",
      campusId: "campus-2",
      name: "Campus 2 School",
    };
    const nextProgram = {
      ...program,
      id: "program-2",
      campusId: "campus-2",
      academicUnitId: "unit-2",
      name: "Campus 2 Program",
    };
    let resolvePreviousCampus!: (rows: (typeof academicUnit)[]) => void;
    vi.mocked(listCampusAcademicUnits).mockImplementation((campusId) =>
      campusId === "campus-1"
        ? new Promise((resolve) => {
            resolvePreviousCampus = resolve;
          })
        : Promise.resolve([nextUnit]),
    );
    vi.mocked(listPrograms).mockImplementation(async (campusId, unitId) =>
      campusId === "campus-2" && unitId === "unit-2" ? [nextProgram] : [],
    );

    const view = render(
      <MemoryRouter>
        <AcademicStructureManagement />
      </MemoryRouter>,
    );

    await waitFor(() => expect(listCampusAcademicUnits).toHaveBeenCalledWith("campus-1"));
    campusState.selectedCampus = { id: "campus-2", name: "Campus Two" };
    view.rerender(
      <MemoryRouter>
        <AcademicStructureManagement />
      </MemoryRouter>,
    );

    expect(await screen.findByText("Campus 2 Program")).toBeInTheDocument();
    await act(async () => resolvePreviousCampus([academicUnit]));

    expect(screen.getByText("Campus 2 Program")).toBeInTheDocument();
    expect(screen.queryByText("Primary School")).not.toBeInTheDocument();
  });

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

  it("creates a program, then its class and section under the selected parents", async () => {
    const user = userEvent.setup();
    const programRows: Program[] = [program];
    const classRows: AcademicClass[] = [academicClass];
    const sectionRows: Section[] = [section];
    vi.mocked(listPrograms).mockImplementation(async () => [...programRows]);
    vi.mocked(listClasses).mockImplementation(async () => [...classRows]);
    vi.mocked(listSections).mockImplementation(async () => [...sectionRows]);
    vi.mocked(createProgram).mockImplementation(async (input) => {
      const created: Program = {
        ...program,
        id: "program-2",
        code: "PROG-002",
        academicUnitId: input.academicUnitId,
        name: input.name,
        description: input.description ?? "",
      };
      programRows.push(created);
      return created;
    });
    vi.mocked(createClass).mockImplementation(async (input) => {
      const created: AcademicClass = {
        ...academicClass,
        id: "class-2",
        code: "CLASS-002",
        programId: input.programId,
        name: input.name,
        description: input.description ?? "",
      };
      classRows.push(created);
      return created;
    });
    vi.mocked(createSection).mockImplementation(async (input) => {
      const created: Section = {
        ...section,
        id: "section-2",
        code: "SEC-002",
        programId: input.programId,
        classId: input.classId,
        name: input.name,
        description: input.description ?? "",
      };
      sectionRows.push(created);
      return created;
    });

    render(
      <MemoryRouter>
        <AcademicStructureManagement />
      </MemoryRouter>,
    );

    await user.click(await screen.findByRole("button", { name: "Add program" }));
    const programDialog = within(screen.getByRole("dialog", { name: "Add program or level" }));
    await user.type(programDialog.getByLabelText("Name"), "Higher Secondary");
    await user.click(programDialog.getByRole("button", { name: "Create" }));
    await waitFor(() =>
      expect(createProgram).toHaveBeenCalledWith({
        campusId: "campus-1",
        academicUnitId: "unit-1",
        name: "Higher Secondary",
      }),
    );
    expect(await screen.findByText("Higher Secondary")).toBeInTheDocument();

    await user.click(screen.getAllByRole("button", { name: "Add class" })[1]!);
    const classDialog = within(screen.getByRole("dialog", { name: "Add class, year or semester" }));
    await user.click(classDialog.getByRole("combobox", { name: "Program or level" }));
    await user.click(await screen.findByRole("option", { name: "Higher Secondary" }));
    await user.click(classDialog.getByRole("combobox", { name: "Name" }));
    await user.click(await screen.findByRole("option", { name: "Class 11" }));
    await user.click(classDialog.getByRole("button", { name: "Create" }));
    await waitFor(() =>
      expect(createClass).toHaveBeenCalledWith({
        campusId: "campus-1",
        programId: "program-2",
        name: "Class 11",
      }),
    );
    expect(await screen.findByText("Class 11")).toBeInTheDocument();

    await user.click(screen.getAllByRole("button", { name: "Add section" })[1]!);
    const sectionDialog = within(screen.getByRole("dialog", { name: "Add section" }));
    const classSelect = sectionDialog.getByRole("combobox", {
      name: "Class, year or semester",
    });
    await user.click(classSelect);
    expect(await screen.findByRole("option", { name: "Class 11" })).toBeVisible();
    await user.click(screen.getByRole("option", { name: "Class 11" }));
    await user.type(sectionDialog.getByLabelText("Name"), "Section B");
    await user.click(sectionDialog.getByRole("button", { name: "Create" }));
    await waitFor(() =>
      expect(createSection).toHaveBeenCalledWith({
        campusId: "campus-1",
        programId: "program-2",
        classId: "class-2",
        name: "Section B",
      }),
    );
    expect(await screen.findByText("Section B")).toBeInTheDocument();
  });

  it("shows a clear view-only message and hides all edit and create actions", async () => {
    sessionState.permissions = ["academics.programs.read", "academics.classes.read"];
    render(
      <MemoryRouter>
        <AcademicStructureManagement />
      </MemoryRouter>,
    );

    expect(await screen.findByText(/View-only access/)).toBeVisible();
    expect(screen.queryByRole("button", { name: "Add program" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Add class" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Add section" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Edit Primary School" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Edit Grade 1" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Edit Section A" })).not.toBeInTheDocument();
  });

  it("shows an academic-unit loading error with a retry instead of a false empty state", async () => {
    const user = userEvent.setup();
    vi.mocked(listCampusAcademicUnits)
      .mockRejectedValueOnce(new Error("Settings service is unavailable"))
      .mockResolvedValueOnce([academicUnit]);
    render(
      <MemoryRouter>
        <AcademicStructureManagement />
      </MemoryRouter>,
    );

    expect(await screen.findByText("Settings service is unavailable")).toBeVisible();
    expect(screen.queryByText("Configure an academic unit first")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Primary School")).toBeVisible();
  });

  it("shows create validation and server errors inside the open form", async () => {
    const user = userEvent.setup();
    vi.mocked(createProgram).mockRejectedValue(new Error("Program name already exists"));
    render(
      <MemoryRouter>
        <AcademicStructureManagement />
      </MemoryRouter>,
    );

    await user.click(await screen.findByRole("button", { name: "Add program" }));
    const dialog = within(screen.getByRole("dialog", { name: "Add program or level" }));
    await user.type(dialog.getByLabelText("Name"), "   ");
    await user.click(dialog.getByRole("button", { name: "Create" }));
    expect(await dialog.findByRole("alert")).toHaveTextContent(
      "Enter a name for this academic record.",
    );
    expect(createProgram).not.toHaveBeenCalled();

    await user.clear(dialog.getByLabelText("Name"));
    await user.type(dialog.getByLabelText("Name"), "Primary Education");
    await user.click(dialog.getByRole("button", { name: "Create" }));
    expect(await dialog.findByRole("alert")).toHaveTextContent("Program name already exists");
    expect(screen.getByRole("dialog", { name: "Add program or level" })).toBeVisible();
  });
});
