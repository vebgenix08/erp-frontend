import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup } from "@testing-library/react";
import { FeeConfigurationManagement } from "./fee-configuration-management";
import { listClasses, listSections } from "../../academic-structure/api/academic-structure.api";

const financeApi = vi.hoisted(() => ({
  createFeeHead: vi.fn(),
  createFeeMapping: vi.fn(),
  createFeeSchedule: vi.fn(),
  createFeeStructure: vi.fn(),
  getFeeConfiguration: vi.fn(),
  setFeeConfigurationStatus: vi.fn(),
  updateFeeHead: vi.fn(),
}));

vi.mock("../api/fee-configuration.api", () => financeApi);
vi.mock("../../academic-structure/api/academic-structure.api", () => ({
  listClasses: vi.fn(),
  listClassesWithProgramContext: (campusId: string) => listClasses(campusId),
  listSections: vi.fn(),
}));
vi.mock("../../tenant-settings/model/selected-campus-provider", () => ({
  useSelectedCampus: () => ({
    selectedCampus: { id: "campus_1", name: "Central Campus" },
    loading: false,
    error: null,
  }),
}));
vi.mock("../../tenant-settings/model/selected-academic-year-provider", () => ({
  useSelectedAcademicYear: () => ({
    academicYears: [
      { id: "year_old", name: "2025-26" },
      { id: "year_1", name: "2026-27" },
    ],
    selectedAcademicYear: { id: "year_1", name: "2026-27" },
    loading: false,
    error: null,
  }),
}));

const sourceStructure = {
  id: "structure_1",
  campusId: "campus_1",
  academicYearId: "year_1",
  code: "FST-001",
  name: "Grade 5 Annual Fees",
  currency: "INR" as const,
  components: [
    { feeHeadId: "tuition", amountMinor: 125_050, allocationPriority: 1 },
    { feeHeadId: "library", amountMinor: 20_000, allocationPriority: 2 },
  ],
  totalAmountMinor: 145_050,
  status: "ACTIVE" as const,
};
const previousYearStructure = {
  ...sourceStructure,
  id: "structure_old",
  academicYearId: "year_old",
  code: "FST-OLD-001",
  name: "Previous Year Tuition Plan",
  components: [{ feeHeadId: "tuition", amountMinor: 99_000, allocationPriority: 1 }],
  totalAmountMinor: 99_000,
};
const previousYearSchedule = {
  id: "schedule_old",
  campusId: "campus_1",
  academicYearId: "year_old",
  code: "FS-OLD-001",
  name: "Four Term Installments",
  pattern: "PERIODIC" as const,
  collectionPolicy: "PARTIAL_ALLOWED" as const,
  status: "ACTIVE" as const,
};
const previousYearMapping = {
  id: "mapping_old",
  campusId: "campus_1",
  academicYearId: "year_old",
  structureId: "structure_old",
  scheduleId: "schedule_old",
  target: { classId: "class_5", sectionId: "section_a" },
  status: "ACTIVE" as const,
};

describe("fee structure duplication", () => {
  afterEach(cleanup);

  beforeEach(() => {
    vi.clearAllMocks();
    financeApi.createFeeStructure.mockResolvedValue({ id: "created_structure" });
    financeApi.createFeeSchedule.mockResolvedValue({ id: "created_schedule" });
    financeApi.createFeeMapping.mockResolvedValue({ id: "created_mapping" });
    vi.mocked(listClasses).mockResolvedValue([
      {
        id: "class_5",
        campusId: "campus_1",
        programId: "program_1",
        code: "G5",
        name: "Grade 5",
        status: "ACTIVE",
      },
    ]);
    vi.mocked(listSections).mockResolvedValue([
      {
        id: "section_a",
        campusId: "campus_1",
        programId: "program_1",
        classId: "class_5",
        code: "A",
        name: "A",
        status: "ACTIVE",
      },
    ]);
    financeApi.getFeeConfiguration.mockImplementation(({ academicYearId }) =>
      Promise.resolve({
        feeHeads: [
          { id: "tuition", name: "Tuition", category: "TUITION", status: "ACTIVE" },
          { id: "library", name: "Library", category: "LIBRARY", status: "ACTIVE" },
        ],
        schedules: academicYearId === "year_old" ? [previousYearSchedule] : [],
        structures: academicYearId === "year_old" ? [previousYearStructure] : [sourceStructure],
        mappings: academicYearId === "year_old" ? [previousYearMapping] : [],
      }),
    );
  });

  it("copies prior-year amounts and names the schedule for the target year without assigning classes", async () => {
    render(
      <MemoryRouter>
        <FeeConfigurationManagement tab="structures" />
      </MemoryRouter>,
    );

    fireEvent.click(
      await screen.findByRole("button", { name: "Copy full setup from another year" }),
    );
    fireEvent.click(await screen.findByRole("button", { name: "Copy fee structure and schedule" }));

    const name = screen.getByLabelText("Structure name");
    const amounts = screen.getAllByPlaceholderText("Amount (₹)");
    expect(screen.getByRole("textbox", { name: "Fee component 1 amount (₹)" })).toBe(amounts[0]);
    expect(amounts[0]).toHaveAttribute("inputmode", "decimal");
    expect(name).toHaveValue("Tuition Plan 2026-27");
    expect(amounts[0]).toHaveValue("990.00");
    expect(screen.getByText(/payment history is not copied/i)).toBeInTheDocument();
    expect(screen.getByText(/class mappings are not copied/i)).toBeInTheDocument();

    fireEvent.change(name, { target: { value: "Tuition Plan 2026-27" } });
    fireEvent.change(amounts[0]!, { target: { value: "1300.00" } });
    fireEvent.click(screen.getByRole("button", { name: "Copy fee structure and schedule" }));

    await waitFor(() =>
      expect(financeApi.createFeeStructure).toHaveBeenCalledWith({
        campusId: "campus_1",
        academicYearId: "year_1",
        name: "Tuition Plan 2026-27",
        components: [{ feeHeadId: "tuition", amountMinor: 130_000, allocationPriority: 1 }],
      }),
    );
    await waitFor(() =>
      expect(financeApi.createFeeSchedule).toHaveBeenCalledWith({
        campusId: "campus_1",
        academicYearId: "year_1",
        name: "Four Term Installments 2026-27",
        pattern: "PERIODIC",
        collectionPolicy: "PARTIAL_ALLOWED",
      }),
    );
    expect(financeApi.createFeeMapping).not.toHaveBeenCalled();
    expect(previousYearStructure.name).toBe("Previous Year Tuition Plan");
    expect(previousYearStructure.components[0]?.amountMinor).toBe(99_000);
    expect(await screen.findByText("Grade 5 Annual Fees")).toBeInTheDocument();
  });

  it("reuses the copied destination schedule for other structures with the same source schedule", async () => {
    const copiedSchedule = {
      ...previousYearSchedule,
      id: "existing_copy_schedule",
      academicYearId: "year_1",
      name: "Four Term Installments 2026-27",
    };
    financeApi.getFeeConfiguration.mockImplementation(({ academicYearId }) =>
      Promise.resolve({
        feeHeads: [
          { id: "tuition", name: "Tuition", category: "TUITION", status: "ACTIVE" },
          { id: "library", name: "Library", category: "LIBRARY", status: "ACTIVE" },
        ],
        schedules: academicYearId === "year_old" ? [previousYearSchedule] : [copiedSchedule],
        structures: academicYearId === "year_old" ? [previousYearStructure] : [sourceStructure],
        mappings: academicYearId === "year_old" ? [previousYearMapping] : [],
      }),
    );

    render(
      <MemoryRouter>
        <FeeConfigurationManagement tab="structures" />
      </MemoryRouter>,
    );

    fireEvent.click(
      await screen.findByRole("button", { name: "Copy full setup from another year" }),
    );
    fireEvent.click(await screen.findByRole("button", { name: "Copy fee structure and schedule" }));
    fireEvent.click(screen.getByRole("button", { name: "Copy fee structure and schedule" }));

    await waitFor(() => expect(financeApi.createFeeStructure).toHaveBeenCalled());
    expect(financeApi.createFeeSchedule).not.toHaveBeenCalled();
    expect(financeApi.createFeeMapping).not.toHaveBeenCalled();
  });

  it("does not create a structure when a copied draft is cancelled", async () => {
    render(
      <MemoryRouter>
        <FeeConfigurationManagement tab="structures" />
      </MemoryRouter>,
    );

    fireEvent.click(await screen.findByRole("button", { name: "Duplicate Grade 5 Annual Fees" }));
    expect(screen.getByLabelText("Structure name")).toHaveValue("Grade 5 Annual Fees 2026-27");
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));

    expect(financeApi.createFeeStructure).not.toHaveBeenCalled();
    expect(sourceStructure.name).toBe("Grade 5 Annual Fees");
  });

  it("resets a section selection when changing a mapping to another class", async () => {
    const [first] = await listClasses("campus_1");
    const [section] = await listSections("campus_1");
    vi.mocked(listClasses).mockResolvedValue([
      first!,
      { ...first!, id: "class_6", code: "G6", name: "Grade 6" },
    ]);
    vi.mocked(listSections).mockResolvedValue([{ ...section!, name: "Section A" }]);
    financeApi.getFeeConfiguration.mockResolvedValue({
      feeHeads: [],
      schedules: [previousYearSchedule],
      structures: [sourceStructure],
      mappings: [],
    });
    render(
      <MemoryRouter>
        <FeeConfigurationManagement tab="mappings" />
      </MemoryRouter>,
    );
    fireEvent.click(await screen.findByRole("button", { name: "Add mapping" }));
    const field = screen.getByLabelText("Section (optional)");
    expect(screen.getByRole("option", { name: "Section A" })).toBeTruthy();
    fireEvent.change(field, { target: { value: "section_a" } });
    expect(field).toHaveValue("section_a");
    fireEvent.change(screen.getByLabelText("Academic class"), { target: { value: "class_6" } });
    expect(field).toHaveValue("");
    expect(screen.queryByRole("option", { name: "Section A" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Save configuration" }));
    await waitFor(() =>
      expect(financeApi.createFeeMapping).toHaveBeenCalledWith(
        expect.objectContaining({ target: { classId: "class_6" } }),
      ),
    );
  });

  it("allows mapping a class fee schedule before students are promoted", async () => {
    financeApi.getFeeConfiguration.mockResolvedValue({
      feeHeads: [],
      schedules: [previousYearSchedule],
      structures: [sourceStructure],
      mappings: [],
    });
    render(
      <MemoryRouter>
        <FeeConfigurationManagement tab="mappings" />
      </MemoryRouter>,
    );

    fireEvent.click(await screen.findByRole("button", { name: "Add mapping" }));
    fireEvent.click(screen.getByRole("button", { name: "Save configuration" }));

    await waitFor(() =>
      expect(financeApi.createFeeMapping).toHaveBeenCalledWith({
        campusId: "campus_1",
        academicYearId: "year_1",
        structureId: sourceStructure.id,
        scheduleId: previousYearSchedule.id,
        target: { classId: "class_5" },
      }),
    );
  });

  it("does not create class mappings as part of copying even if the destination already has mappings", async () => {
    financeApi.getFeeConfiguration.mockImplementation(({ academicYearId }) =>
      Promise.resolve({
        feeHeads: [
          { id: "tuition", name: "Tuition", category: "TUITION", status: "ACTIVE" },
          { id: "library", name: "Library", category: "LIBRARY", status: "ACTIVE" },
        ],
        schedules: academicYearId === "year_old" ? [previousYearSchedule] : [],
        structures: academicYearId === "year_old" ? [previousYearStructure] : [sourceStructure],
        mappings:
          academicYearId === "year_old"
            ? [previousYearMapping]
            : [{ ...previousYearMapping, id: "destination_mapping", academicYearId: "year_1" }],
      }),
    );

    render(
      <MemoryRouter>
        <FeeConfigurationManagement tab="structures" />
      </MemoryRouter>,
    );

    fireEvent.click(
      await screen.findByRole("button", { name: "Copy full setup from another year" }),
    );
    const copyButton = await screen.findByRole("button", {
      name: "Copy fee structure and schedule",
    });
    expect(copyButton).toBeEnabled();
    fireEvent.click(copyButton);
    fireEvent.click(await screen.findByRole("button", { name: "Copy fee structure and schedule" }));
    await waitFor(() => expect(financeApi.createFeeStructure).toHaveBeenCalled());
    expect(financeApi.createFeeMapping).not.toHaveBeenCalled();
  });
});
