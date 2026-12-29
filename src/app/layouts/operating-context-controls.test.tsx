import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { OperatingAcademicYearControl, OperatingCampusControl } from "./operating-context-controls";

const yearContext = vi.hoisted(() => ({
  academicYears: [],
  selectedAcademicYear: null,
  loading: false,
  error: "",
  selectAcademicYear: vi.fn(),
  refreshAcademicYears: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("../../features/tenant-settings/model/selected-academic-year-provider", () => ({
  useSelectedAcademicYear: () => yearContext,
}));

const retryCampus = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));
vi.mock("../../features/tenant-settings/model/selected-campus-provider", () => ({
  useSelectedCampus: () => ({
    campuses: [],
    loading: false,
    error: "Service error",
    refreshCampuses: retryCampus,
  }),
}));

describe("OperatingAcademicYearControl", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    yearContext.error = "Lambda request failed with 429 TooManyRequests";
    yearContext.loading = false;
    yearContext.academicYears = [];
    yearContext.selectedAcademicYear = null;
    yearContext.refreshAcademicYears.mockResolvedValue(undefined);
  });

  afterEach(cleanup);

  it("allows a failed campus list to be retried without leaving the page", () => {
    render(<OperatingCampusControl />);
    expect(screen.getByRole("alert")).toHaveTextContent("Campuses unavailable");
    fireEvent.click(screen.getByRole("button", { name: "Retry loading campuses" }));
    expect(retryCampus).toHaveBeenCalledOnce();
  });

  it("shows a retry action after a year-list load failure without exposing backend details", () => {
    render(<OperatingAcademicYearControl />);

    expect(screen.getByRole("alert")).toHaveTextContent("Academic years unavailable");
    expect(screen.queryByText(/Lambda request failed|TooManyRequests/)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Retry loading academic years" })).toBeEnabled();
  });

  it("retries loading the academic years when requested", () => {
    render(<OperatingAcademicYearControl compact />);

    fireEvent.click(screen.getByRole("button", { name: "Retry loading academic years" }));

    expect(yearContext.refreshAcademicYears).toHaveBeenCalledOnce();
  });
});
