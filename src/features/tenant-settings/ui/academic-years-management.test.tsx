import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { activateAcademicYear, listAcademicYears, updateAcademicYear } from "../api/settings.api";
import type { AcademicYear } from "../model/settings.types";
import { AcademicYearsManagement } from "./academic-years-management";

const yearContext = vi.hoisted(() => ({
  refreshAcademicYears: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("../api/settings.api", () => ({
  activateAcademicYear: vi.fn(),
  closeAcademicYear: vi.fn(),
  createAcademicYear: vi.fn(),
  listAcademicYears: vi.fn(),
  reopenAcademicYear: vi.fn(),
  updateAcademicYear: vi.fn(),
}));

vi.mock("../model/selected-academic-year-provider", () => ({
  useSelectedAcademicYear: () => yearContext,
}));

const activeYear: AcademicYear = {
  id: "year-active",
  tenantId: "tenant-1",
  code: "2026-27",
  name: "Academic Year 2026-2027",
  startDate: "2026-06-01T00:00:00.000Z",
  endDate: "2027-05-31T23:59:59.999Z",
  status: "ACTIVE",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const draftYear: AcademicYear = {
  ...activeYear,
  id: "year-draft",
  code: "2027-28",
  name: "Academic Year 2027-28",
  startDate: "2027-06-01T00:00:00.000Z",
  endDate: "2028-05-31T23:59:59.999Z",
  status: "DRAFT",
};

describe("AcademicYearsManagement", () => {
  let rows: AcademicYear[];

  beforeEach(() => {
    vi.clearAllMocks();
    yearContext.refreshAcademicYears.mockResolvedValue(undefined);
    rows = [activeYear, draftYear];
    vi.mocked(listAcademicYears).mockImplementation(async () => rows);
    vi.mocked(activateAcademicYear).mockImplementation(async (id) => {
      rows = rows.map((item) =>
        item.id === id
          ? { ...item, status: "ACTIVE" }
          : item.status === "ACTIVE"
            ? { ...item, status: "CLOSED" }
            : item,
      );
      return rows.find((item) => item.id === id)!;
    });
    vi.mocked(updateAcademicYear).mockImplementation(async (id, input) => {
      const previous = rows.find((item) => item.id === id)!;
      const updated = { ...previous, ...input, updatedAt: "2026-02-01T00:00:00.000Z" };
      rows = rows.map((item) => (item.id === id ? updated : item));
      return updated;
    });
  });

  afterEach(cleanup);

  it("explains the campus-wide effect and requires confirmation before activation", async () => {
    const user = userEvent.setup();
    render(<AcademicYearsManagement />);

    await user.click(await screen.findByRole("button", { name: "Activate Academic Year 2027-28" }));
    const dialogElement = screen.getByRole("dialog", { name: "Activate academic year" });
    const dialog = within(dialogElement);
    expect(dialogElement).toHaveTextContent(
      "This changes the operating year for every campus from Academic Year 2026-2027 to Academic Year 2027-28. The current year will close.",
    );
    expect(activateAcademicYear).not.toHaveBeenCalled();

    await user.click(dialog.getByRole("button", { name: "Activate Academic Year 2027-28" }));

    await waitFor(() => expect(activateAcademicYear).toHaveBeenCalledWith("year-draft"));
    expect(await screen.findByText("Current operating year")).toBeInTheDocument();
    expect(yearContext.refreshAcademicYears).toHaveBeenCalledOnce();
  });

  it("edits a draft year and refreshes both the table and operating-year context", async () => {
    const user = userEvent.setup();
    render(<AcademicYearsManagement />);

    await user.click(await screen.findByRole("button", { name: "Edit Academic Year 2027-28" }));
    const dialog = within(screen.getByRole("dialog", { name: "Edit academic year" }));
    const startDate = dialog.getByLabelText("Start date");
    const endDate = dialog.getByLabelText("End date");
    fireEvent.change(startDate, { target: { value: "2027-07-01" } });
    fireEvent.change(endDate, { target: { value: "2028-06-30" } });
    await user.click(dialog.getByRole("button", { name: "Save changes" }));

    await waitFor(() =>
      expect(updateAcademicYear).toHaveBeenCalledWith("year-draft", {
        name: "Academic Year 2027-28",
        startDate: "2027-07-01",
        endDate: "2028-06-30",
      }),
    );
    expect(await screen.findByText("1 Jul 2027 – 30 Jun 2028")).toBeInTheDocument();
    expect(yearContext.refreshAcademicYears).toHaveBeenCalledOnce();
  });

  it("locks dates on the active year and does not offer editing for closed years", async () => {
    const user = userEvent.setup();
    rows = [
      activeYear,
      draftYear,
      { ...draftYear, id: "year-closed", name: "Archived Year 2027-28", status: "CLOSED" },
    ];
    render(<AcademicYearsManagement />);

    expect(
      await screen.findAllByRole("button", { name: "Edit Academic Year 2027-28" }),
    ).toHaveLength(1);
    expect(
      screen.queryByRole("button", { name: "Edit Archived Year 2027-28" }),
    ).not.toBeInTheDocument();
    await user.click(await screen.findByRole("button", { name: "Edit Academic Year 2026-2027" }));
    const dialog = within(screen.getByRole("dialog", { name: "Edit academic year" }));
    expect(dialog.getByLabelText("Start date")).toBeDisabled();
    expect(dialog.getByLabelText("End date")).toBeDisabled();
    expect(dialog.getByLabelText("Name")).toBeEnabled();
  });
});
