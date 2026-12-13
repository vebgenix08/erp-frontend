import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import { FinanceDashboard } from "./finance-dashboard";

const financeApi = vi.hoisted(() => ({
  getFinanceDashboard: vi.fn(),
  listFinancePaymentPage: vi.fn(),
}));
const selectedContext = vi.hoisted(() => ({
  campus: { id: "campus-1", name: "Aarohan North" },
  academicYear: { id: "year-1", name: "2026-27" },
}));

vi.mock("../api/finance-operations.api", () => financeApi);
vi.mock("../../tenant-settings/model/selected-campus-provider", () => ({
  useSelectedCampus: () => ({ selectedCampus: selectedContext.campus }),
}));
vi.mock("../../tenant-settings/model/selected-academic-year-provider", () => ({
  useSelectedAcademicYear: () => ({ selectedAcademicYear: selectedContext.academicYear }),
}));

const summary = {
  campusId: "campus-1",
  academicYearId: "year-1",
  totalAssignedMinor: 100_000,
  grossCollectedMinor: 25_000,
  reversedMinor: 0,
  collectedMinor: 25_000,
  outstandingMinor: 75_000,
  collectedTodayMinor: 0,
  openOrders: 2,
  paidOrders: 1,
  paymentCount: 3,
  adjustmentCount: 0,
  generatedAt: "2026-12-13T00:00:00.000Z",
};

describe("FinanceDashboard error recovery", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    financeApi.listFinancePaymentPage.mockResolvedValue({
      items: [],
      total: 0,
      limit: 6,
      offset: 0,
    });
  });

  afterEach(cleanup);

  it("hides AWS throttling details and recovers when the user retries", async () => {
    financeApi.getFinanceDashboard
      .mockRejectedValueOnce(
        new Error(
          "software.amazon.awssdk.services.lambda.model.TooManyRequestsException: Rate Exceeded. (Service: Lambda, Status Code: 429, Request ID: abc-123)",
        ),
      )
      .mockResolvedValueOnce(summary);

    render(
      <MemoryRouter>
        <FinanceDashboard />
      </MemoryRouter>,
    );

    expect(
      await screen.findByText("The system is temporarily busy. Please try again in a moment."),
    ).toBeTruthy();
    expect(
      screen.queryByText(/software\.amazon\.awssdk|TooManyRequestsException|Request ID:/),
    ).toBeNull();

    await userEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByRole("heading", { name: "Finance Dashboard" })).toBeTruthy();
    expect(financeApi.getFinanceDashboard).toHaveBeenCalledTimes(2);
  });
});
