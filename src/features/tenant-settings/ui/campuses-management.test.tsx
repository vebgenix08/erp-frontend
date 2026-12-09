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
    vi.mocked(createCampusSetup).mockResolvedValue({
      campus: createdCampus,
      academicUnits: [createdUnit],
    });
    vi.mocked(updateCampus).mockResolvedValue({ ...campus, name: "Main Learning Campus" });
    vi.mocked(deactivateCampus).mockResolvedValue({
      ...campus,
      name: "Main Learning Campus",
      status: "INACTIVE",
    });
    vi.mocked(reactivateCampus).mockResolvedValue({ ...campus, name: "Main Learning Campus" });

    render(<CampusesManagement />);

    await user.click(await screen.findByRole("button", { name: "Add campus" }));
    const createDialog = within(screen.getByRole("dialog", { name: "Add campus" }));
    await user.type(createDialog.getByLabelText("Campus name"), "Learning Campus");
    await user.type(createDialog.getByLabelText("Contact phone"), "9876501234");
    await user.click(createDialog.getByRole("button", { name: "Create campus" }));

    await waitFor(() =>
      expect(createCampusSetup).toHaveBeenCalledWith({
        name: "Learning Campus",
        contactPhone: "9876501234",
        academicUnits: [{ type: "SCHOOL", name: "School", curriculumOrAffiliationId: "CBSE" }],
      }),
    );
    expect(await screen.findByText("Learning Campus")).toBeInTheDocument();
    expect(campusScope.refreshCampuses).toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Edit Main Campus" }));
    const editDialog = within(screen.getByRole("dialog", { name: "Edit campus" }));
    await user.clear(editDialog.getByLabelText("Campus name"));
    await user.type(editDialog.getByLabelText("Campus name"), "Main Learning Campus");
    await user.click(editDialog.getByRole("button", { name: "Save changes" }));
    await waitFor(() =>
      expect(updateCampus).toHaveBeenCalledWith("campus-1", {
        name: "Main Learning Campus",
        address: "Davanagere",
        contactEmail: "office@example.edu",
        contactPhone: "9876543210",
      }),
    );
    expect(await screen.findByText("Main Learning Campus")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Deactivate Main Learning Campus" }));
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
});
