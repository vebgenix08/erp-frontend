import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  createCampusSetup,
  deactivateCampus,
  listCampuses,
  listCampusAcademicUnits,
  reactivateCampus,
  updateCampus,
  updateCampusAcademicUnit,
} from "../api/settings.api";
import type { Campus, CampusAcademicUnit } from "../model/settings.types";
import { CampusesManagement } from "./campuses-management";

const campusScope = vi.hoisted(() => ({ refreshCampuses: vi.fn().mockResolvedValue(undefined) }));

vi.mock("../api/settings.api", () => ({
  createCampusSetup: vi.fn(),
  createCampusAcademicUnit: vi.fn(),
  deactivateCampus: vi.fn(),
  listCampuses: vi.fn(),
  listCampusAcademicUnits: vi.fn(),
  reactivateCampus: vi.fn(),
  updateCampus: vi.fn(),
  updateCampusAcademicUnit: vi.fn(),
}));

vi.mock("../model/selected-campus-provider", () => ({
  useSelectedCampus: () => campusScope,
}));

const campus: Campus = {
  id: "campus-1",
  tenantId: "tenant-1",
  code: "CAMP-001",
  name: "Main Campus",
  status: "ACTIVE",
  address: "Davanagere",
  contactEmail: "office@example.edu",
  contactPhone: "9876543210",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const academicUnit: CampusAcademicUnit = {
  id: "unit-1",
  tenantId: "tenant-1",
  campusId: campus.id,
  code: "SCHOOL",
  name: "School",
  type: "SCHOOL",
  curriculumOrAffiliationId: "CBSE",
  affiliationName: "CBSE, New Delhi",
  affiliationNumber: "830123",
  status: "ACTIVE",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

describe("CampusesManagement", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    campusScope.refreshCampuses.mockResolvedValue(undefined);
    vi.mocked(listCampuses).mockResolvedValue([campus]);
    vi.mocked(listCampusAcademicUnits).mockResolvedValue([academicUnit]);
  });

  afterEach(cleanup);

  it("creates a campus with its initial academic unit, edits it, and deactivates/reactivates it", async () => {
    const user = userEvent.setup();
    const createdCampus: Campus = {
      ...campus,
      id: "campus-2",
      code: "CAMP-002",
      name: "Learning Campus",
    };
    const createdUnit: CampusAcademicUnit = {
      ...academicUnit,
      id: "unit-2",
      campusId: createdCampus.id,
    };
    const createdDegreeUnit: CampusAcademicUnit = {
      ...academicUnit,
      id: "unit-3",
      campusId: createdCampus.id,
      code: "DEGREE",
      name: "Degree College",
      type: "DEGREE",
      curriculumOrAffiliationId: "AUTONOMOUS",
    };
    vi.mocked(createCampusSetup).mockResolvedValue({
      campus: createdCampus,
      academicUnits: [createdUnit, createdDegreeUnit],
    });
    vi.mocked(updateCampus).mockResolvedValue({
      ...campus,
      name: "Main Learning Campus",
      address: "Bengaluru",
      contactEmail: "office@learning.example",
    });
    vi.mocked(updateCampusAcademicUnit).mockResolvedValue({
      ...academicUnit,
      name: "Main School",
      curriculumOrAffiliationId: "STATE_BOARD",
      affiliationName: "Karnataka State Board",
      affiliationNumber: "KSEAB-2026",
    });
    vi.mocked(deactivateCampus).mockResolvedValue({
      ...campus,
      name: "Main Learning Campus",
      status: "INACTIVE",
    });
    vi.mocked(reactivateCampus).mockResolvedValue({ ...campus, name: "Main Learning Campus" });

    render(<CampusesManagement />);

    await user.click(await screen.findByRole("button", { name: "Add campus" }));
    const createDialog = within(screen.getByRole("dialog", { name: "Add campus" }));
    expect(createDialog.getAllByLabelText("Address")).toHaveLength(1);
    expect(createDialog.getAllByLabelText("Contact email")).toHaveLength(1);
    await user.type(createDialog.getByLabelText("Campus name"), "Learning Campus");
    await user.type(createDialog.getByLabelText("Address"), "Mysuru Road, Bengaluru");
    await user.type(createDialog.getByLabelText("Contact phone"), "9876501234");
    await user.type(createDialog.getByLabelText("Contact email"), "office@learning.example");
    await user.click(createDialog.getByRole("button", { name: "Add degree unit" }));
    expect(createDialog.getByLabelText("Degree unit name")).toHaveValue("Degree College");
    await user.click(createDialog.getByRole("combobox", { name: "University / affiliation" }));
    await user.click(await screen.findByRole("option", { name: "Autonomous" }));
    await user.click(createDialog.getByRole("button", { name: "Create campus" }));

    await waitFor(() =>
      expect(createCampusSetup).toHaveBeenCalledWith({
        name: "Learning Campus",
        address: "Mysuru Road, Bengaluru",
        contactPhone: "9876501234",
        contactEmail: "office@learning.example",
        academicUnits: [
          { type: "SCHOOL", name: "School", curriculumOrAffiliationId: "CBSE" },
          {
            type: "DEGREE",
            name: "Degree College",
            curriculumOrAffiliationId: "AUTONOMOUS",
          },
        ],
      }),
    );
    expect(await screen.findByText("Learning Campus")).toBeInTheDocument();
    expect(campusScope.refreshCampuses).toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Edit Main Campus" }));
    const editDialog = within(screen.getByRole("dialog", { name: "Edit campus" }));
    expect(editDialog.getAllByLabelText("Address")).toHaveLength(1);
    expect(editDialog.getAllByLabelText("Contact email")).toHaveLength(1);
    await user.clear(editDialog.getByLabelText("Campus name"));
    await user.type(editDialog.getByLabelText("Campus name"), "Main Learning Campus");
    await user.clear(editDialog.getByLabelText("Address"));
    await user.type(editDialog.getByLabelText("Address"), "Bengaluru");
    await user.clear(editDialog.getByLabelText("Contact email"));
    await user.type(editDialog.getByLabelText("Contact email"), "office@learning.example");
    await user.clear(editDialog.getByLabelText("School name"));
    await user.type(editDialog.getByLabelText("School name"), "Main School");
    expect(editDialog.queryByText("SCHOOL")).not.toBeInTheDocument();
    await user.click(editDialog.getByRole("combobox", { name: "Board / curriculum" }));
    await user.click(await screen.findByRole("option", { name: "State Board" }));
    await user.click(editDialog.getByRole("button", { name: "Save changes" }));
    await waitFor(() =>
      expect(updateCampus).toHaveBeenCalledWith("campus-1", {
        name: "Main Learning Campus",
        address: "Bengaluru",
        contactEmail: "office@learning.example",
        contactPhone: "9876543210",
      }),
    );
    await waitFor(() =>
      expect(updateCampusAcademicUnit).toHaveBeenCalledWith("unit-1", {
        name: "Main School",
        curriculumOrAffiliationId: "STATE_BOARD",
      }),
    );
    expect(await screen.findByText("Main Learning Campus")).toBeInTheDocument();
    expect(await screen.findByText(/Main School · State Board/)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Deactivate Main Learning Campus" }));
    const deactivateDialog = within(screen.getByRole("dialog", { name: "Deactivate campus?" }));
    expect(deactivateDialog.getByText(/Its records are retained/)).toBeInTheDocument();
    await user.click(deactivateDialog.getByRole("button", { name: "Cancel" }));
    expect(deactivateCampus).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Deactivate Main Learning Campus" }));
    await user.click(
      within(screen.getByRole("dialog", { name: "Deactivate campus?" })).getByRole("button", {
        name: "Deactivate campus",
      }),
    );
    await waitFor(() => expect(deactivateCampus).toHaveBeenCalledWith("campus-1"));
    expect(screen.queryByText("Main Learning Campus")).not.toBeInTheDocument();

    await user.click(screen.getByRole("combobox", { name: "Campus status" }));
    await user.click(await screen.findByRole("option", { name: "Inactive" }));
    await user.click(
      await screen.findByRole("button", { name: "Reactivate Main Learning Campus" }),
    );
    await waitFor(() => expect(reactivateCampus).toHaveBeenCalledWith("campus-1"));
    expect(screen.queryByText("Main Learning Campus")).not.toBeInTheDocument();

    await user.click(screen.getByRole("combobox", { name: "Campus status" }));
    await user.click(await screen.findByRole("option", { name: "Active" }));
    expect(await screen.findByText("Main Learning Campus")).toBeInTheDocument();
  });

  it("saves receipt affiliation details on a new academic unit", async () => {
    const user = userEvent.setup();
    const createdCampus = { ...campus, id: "campus-2", name: "North Campus" };
    const createdUnit = { ...academicUnit, id: "unit-2", campusId: createdCampus.id };
    vi.mocked(createCampusSetup).mockResolvedValue({
      campus: createdCampus,
      academicUnits: [createdUnit],
    });
    render(<CampusesManagement />);

    await user.click(await screen.findByRole("button", { name: "Add campus" }));
    const dialog = within(screen.getByRole("dialog", { name: "Add campus" }));
    await user.type(dialog.getByLabelText("Campus name"), "North Campus");
    await user.type(dialog.getByLabelText("Affiliation name / authority"), "CBSE, New Delhi");
    await user.type(dialog.getByLabelText("Affiliation number"), "830123");
    await user.click(dialog.getByRole("button", { name: "Create campus" }));

    await waitFor(() =>
      expect(createCampusSetup).toHaveBeenCalledWith(
        expect.objectContaining({
          name: "North Campus",
          academicUnits: [
            {
              type: "SCHOOL",
              name: "School",
              curriculumOrAffiliationId: "CBSE",
              affiliationName: "CBSE, New Delhi",
              affiliationNumber: "830123",
            },
          ],
        }),
      ),
    );
  });

  it("shows a read-only campus view with contact and academic-unit details", async () => {
    const user = userEvent.setup();
    render(<CampusesManagement />);

    await user.click(await screen.findByRole("button", { name: "View Main Campus" }));

    const dialog = within(await screen.findByRole("dialog", { name: "Campus details" }));
    expect(dialog.getByText("Main Campus")).toBeInTheDocument();
    expect(dialog.getByText("CAMP-001")).toBeInTheDocument();
    expect(dialog.getByText("Davanagere")).toBeInTheDocument();
    expect(dialog.getByText("9876543210")).toBeInTheDocument();
    expect(dialog.getByText("office@example.edu")).toBeInTheDocument();
    expect(dialog.getAllByText("School")).toHaveLength(2);
    expect(dialog.getByText("CBSE, New Delhi")).toBeInTheDocument();
    expect(dialog.getByText("Affiliation No. 830123")).toBeInTheDocument();
    expect(dialog.getByText("ACTIVE")).toBeInTheDocument();
  });

  it("keeps an edit open and shows the server error when saving fails", async () => {
    const user = userEvent.setup();
    vi.mocked(updateCampus).mockRejectedValue(new Error("Campus update failed"));
    render(<CampusesManagement />);

    await user.click(await screen.findByRole("button", { name: "Edit Main Campus" }));
    const dialog = within(screen.getByRole("dialog", { name: "Edit campus" }));
    await user.click(dialog.getByRole("button", { name: "Save changes" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Campus update failed");
    expect(screen.getByRole("dialog", { name: "Edit campus" })).toBeInTheDocument();
  });

  it("keeps existing academic-unit edits visible when the unit update fails", async () => {
    const user = userEvent.setup();
    vi.mocked(updateCampus).mockResolvedValue(campus);
    vi.mocked(updateCampusAcademicUnit).mockRejectedValue(new Error("Affiliation already exists"));
    render(<CampusesManagement />);

    await user.click(await screen.findByRole("button", { name: "Edit Main Campus" }));
    const dialog = within(screen.getByRole("dialog", { name: "Edit campus" }));
    await user.clear(dialog.getByLabelText("School name"));
    await user.type(dialog.getByLabelText("School name"), "Updated School Name");
    await user.click(dialog.getByRole("combobox", { name: "Board / curriculum" }));
    await user.click(await screen.findByRole("option", { name: "State Board" }));
    await user.click(dialog.getByRole("button", { name: "Save changes" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Affiliation already exists");
    expect(screen.getByRole("dialog", { name: "Edit campus" })).toBeInTheDocument();
    expect(dialog.getByLabelText("School name")).toHaveValue("Updated School Name");
  });

  it("keeps the deactivation confirmation open and shows the server error when deactivation fails", async () => {
    const user = userEvent.setup();
    vi.mocked(deactivateCampus).mockRejectedValue(
      new Error("The only active campus cannot be deactivated"),
    );
    render(<CampusesManagement />);

    await user.click(await screen.findByRole("button", { name: "Deactivate Main Campus" }));
    const dialog = within(screen.getByRole("dialog", { name: "Deactivate campus?" }));
    await user.click(dialog.getByRole("button", { name: "Deactivate campus" }));

    expect(await dialog.findByRole("alert")).toHaveTextContent(
      "The only active campus cannot be deactivated",
    );
    expect(screen.getByRole("dialog", { name: "Deactivate campus?" })).toBeInTheDocument();
  });
});
