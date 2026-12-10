import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  createTenantCampus,
  deactivateTenantCampus,
  listTenantCampuses,
  reactivateTenantCampus,
  updateTenantCampus,
} from "../api/tenants.api";
import { TenantCampusPanel } from "./tenant-campus-panel";

vi.mock("../api/tenants.api", () => ({
  createTenantCampus: vi.fn(),
  deactivateTenantCampus: vi.fn(),
  listTenantCampuses: vi.fn(),
  reactivateTenantCampus: vi.fn(),
  updateTenantCampus: vi.fn(),
}));

const campus = {
  id: "campus-1",
  tenantId: "tenant-1",
  code: "CAMP-001",
  name: "Main Campus",
  status: "ACTIVE" as const,
  address: "Bengaluru",
  contactEmail: "office@example.edu",
  contactPhone: "9876543210",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-02T00:00:00.000Z",
};

const secondCampus = {
  ...campus,
  id: "campus-2",
  code: "CAMP-002",
  name: "North Campus",
};

describe("TenantCampusPanel", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(listTenantCampuses).mockResolvedValue([campus, secondCampus]);
  });

  afterEach(cleanup);

  it("lists campus records and opens a readable detail view", async () => {
    const user = userEvent.setup();
    render(<TenantCampusPanel tenantId="tenant-1" />);

    expect(await screen.findByText("Main Campus")).toBeInTheDocument();
    expect(screen.getByText("CAMP-001")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "View Main Campus" }));
    expect((await screen.findAllByText("office@example.edu")).length).toBeGreaterThan(1);
    expect((await screen.findAllByText("Bengaluru")).length).toBeGreaterThan(1);
  });

  it("shows active campuses by default and lets platform admins inspect inactive campuses", async () => {
    const user = userEvent.setup();
    vi.mocked(listTenantCampuses).mockResolvedValue([
      campus,
      secondCampus,
      {
        ...campus,
        id: "campus-3",
        code: "CAMP-003",
        name: "Archived Campus",
        status: "INACTIVE" as const,
      },
    ]);
    render(<TenantCampusPanel tenantId="tenant-1" />);

    expect(await screen.findByText("Main Campus")).toBeInTheDocument();
    expect(screen.queryByText("Archived Campus")).not.toBeInTheDocument();
    await user.selectOptions(
      screen.getByRole("combobox", { name: "Filter campus status" }),
      "INACTIVE",
    );
    expect(await screen.findByText("Archived Campus")).toBeInTheDocument();
  });

  it("creates, edits, and safely deactivates a campus", async () => {
    const user = userEvent.setup();
    const created = { ...campus, id: "campus-3", code: "CAMP-003", name: "South Campus" };
    const updated = { ...secondCampus, name: "North Learning Campus" };
    const inactive = { ...campus, status: "INACTIVE" as const };
    vi.mocked(createTenantCampus).mockResolvedValue(created);
    vi.mocked(updateTenantCampus).mockResolvedValue(updated);
    vi.mocked(deactivateTenantCampus).mockResolvedValue(inactive);
    render(<TenantCampusPanel tenantId="tenant-1" />);

    await user.click(await screen.findByRole("button", { name: "Add campus" }));
    await user.type(screen.getByLabelText("Campus name"), "South Campus");
    await user.click(screen.getByRole("button", { name: "Create campus" }));
    await waitFor(() =>
      expect(createTenantCampus).toHaveBeenCalledWith("tenant-1", { name: "South Campus" }),
    );
    expect(await screen.findByText("CAMP-003")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Edit North Campus" }));
    const nameField = screen.getByLabelText("Campus name");
    await user.clear(nameField);
    await user.type(nameField, "North Learning Campus");
    await user.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() =>
      expect(updateTenantCampus).toHaveBeenCalledWith("tenant-1", "campus-2", {
        name: "North Learning Campus",
        address: "Bengaluru",
        contactEmail: "office@example.edu",
        contactPhone: "9876543210",
      }),
    );

    await user.click(screen.getByRole("button", { name: "Deactivate Main Campus" }));
    expect(await screen.findByRole("dialog", { name: "Deactivate campus?" })).toBeInTheDocument();
    expect(screen.getByRole("note")).toHaveTextContent("Campus history will be kept");
    expect(deactivateTenantCampus).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Deactivate campus" }));
    await waitFor(() =>
      expect(deactivateTenantCampus).toHaveBeenCalledWith("tenant-1", "campus-1"),
    );
    await user.selectOptions(
      screen.getByRole("combobox", { name: "Filter campus status" }),
      "INACTIVE",
    );
    expect(await screen.findByText("INACTIVE")).toBeInTheDocument();
  });

  it("keeps the campus active when the app-styled removal dialog is cancelled", async () => {
    const user = userEvent.setup();
    render(<TenantCampusPanel tenantId="tenant-1" />);

    await user.click(await screen.findByRole("button", { name: "Deactivate Main Campus" }));
    expect(await screen.findByRole("dialog", { name: "Deactivate campus?" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Cancel" }));

    expect(screen.queryByRole("dialog", { name: "Deactivate campus?" })).not.toBeInTheDocument();
    expect(deactivateTenantCampus).not.toHaveBeenCalled();
  });

  it("does not offer removal of the only active campus and can restore inactive campuses", async () => {
    const user = userEvent.setup();
    const inactiveCampus = { ...campus, status: "INACTIVE" as const };
    const restoredCampus = { ...campus, status: "ACTIVE" as const };
    vi.mocked(listTenantCampuses).mockResolvedValue([inactiveCampus]);
    vi.mocked(reactivateTenantCampus).mockResolvedValue(restoredCampus);
    render(<TenantCampusPanel tenantId="tenant-1" />);

    await user.selectOptions(
      screen.getByRole("combobox", { name: "Filter campus status" }),
      "INACTIVE",
    );
    await user.click(await screen.findByRole("button", { name: "Restore Main Campus" }));
    await waitFor(() =>
      expect(reactivateTenantCampus).toHaveBeenCalledWith("tenant-1", "campus-1"),
    );
    await user.selectOptions(
      screen.getByRole("combobox", { name: "Filter campus status" }),
      "ACTIVE",
    );
    expect(await screen.findByRole("button", { name: "Deactivate Main Campus" })).toBeDisabled();
    expect(deactivateTenantCampus).not.toHaveBeenCalled();
  });
});
