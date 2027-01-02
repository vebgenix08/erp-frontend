import { act, cleanup, render, screen } from "@testing-library/react";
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

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("separates closed balances and incoming credits from cash collected", async () => {
    financeApi.getFinanceDashboard.mockResolvedValue({
      ...summary,
      totalAssignedMinor: 341000000,
      collectedMinor: 3150000,
      closedBalanceMinor: 3100000,
      transferCreditMinor: 10000,
      outstandingMinor: 334740000,
    });
    render(
      <MemoryRouter>
        <FinanceDashboard />
      </MemoryRouter>,
    );
    expect(
      (await screen.findByText("Unpaid balances on closed orders")).nextElementSibling,
    ).toHaveTextContent("₹31,000");
    expect(screen.getByText("Credits from previous campuses").nextElementSibling).toHaveTextContent(
      "₹100",
    );
    expect(screen.queryByText(/Unreconciled difference/)).toBeNull();
  });

  it("keeps the dashboard available if only one payment list fails", async () => {
    financeApi.getFinanceDashboard.mockResolvedValueOnce(summary);
    financeApi.listFinancePaymentPage.mockRejectedValueOnce(new Error("service unavailable"));
    render(
      <MemoryRouter>
        <FinanceDashboard />
      </MemoryRouter>,
    );
    expect(await screen.findByText("Unable to load this payment list.")).toBeVisible();
    expect(screen.getByText("No receipts have been recorded today.")).toBeVisible();
    expect(screen.getByRole("heading", { name: "Finance Dashboard" })).toBeVisible();
  });

  it("does not request payments or expose shortcuts without read access", async () => {
    financeApi.getFinanceDashboard.mockResolvedValueOnce(summary);
    render(
      <MemoryRouter>
        <FinanceDashboard
          showFeeSetup={false}
          access={{ orders: false, read: false, receipts: false, collect: false, reconcile: false }}
        />
      </MemoryRouter>,
    );
    expect(await screen.findByText("Outstanding")).toBeVisible();
    expect(financeApi.listFinancePaymentPage).not.toHaveBeenCalled();
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("shows residual differences down to the paise without inventing transfer credits", async () => {
    financeApi.getFinanceDashboard.mockResolvedValue({ ...summary, outstandingMinor: 74_955 });
    render(
      <MemoryRouter>
        <FinanceDashboard />
      </MemoryRouter>,
    );
    expect(await screen.findByText(/Unreconciled difference/)).toHaveTextContent("₹0.45");
    expect(screen.queryByText("Credits from previous campuses")).toBeNull();
  });

  it("refreshes both the total and current receipts without using a cached page", async () => {
    financeApi.getFinanceDashboard
      .mockResolvedValueOnce(summary)
      .mockResolvedValueOnce({ ...summary, collectedTodayMinor: 3_090_000 });
    render(
      <MemoryRouter>
        <FinanceDashboard />
      </MemoryRouter>,
    );
    await userEvent.click(await screen.findByRole("button", { name: "Refresh collections" }));
    expect(await screen.findByText("₹30,900")).toBeVisible();
    expect(financeApi.listFinancePaymentPage).toHaveBeenCalledTimes(4);
    expect(financeApi.listFinancePaymentPage).toHaveBeenLastCalledWith(
      expect.objectContaining({
        campusId: "campus-1",
        academicYearId: "year-1",
        statuses: ["SUCCESS", "PARTIALLY_REFUNDED"],
        paidFrom: expect.any(String),
        paidTo: expect.any(String),
      }),
      { cacheTimeMs: 0 },
    );
  });

  it("rolls the report date at Indian midnight and coalesces duplicate focus events", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-31T18:29:59.500Z"));
    financeApi.getFinanceDashboard.mockResolvedValue(summary);
    await act(async () => {
      render(
        <MemoryRouter>
          <FinanceDashboard />
        </MemoryRouter>,
      );
    });
    expect(financeApi.listFinancePaymentPage.mock.calls.at(-1)?.[0].paidFrom).toBe("2026-12-31");
    await act(async () => {
      await vi.advanceTimersByTimeAsync(700);
    });
    expect(financeApi.listFinancePaymentPage.mock.calls.at(-1)?.[0].paidFrom).toBe("2027-01-01");
    await act(async () => {
      await vi.advanceTimersByTimeAsync(16_000);
      window.dispatchEvent(new Event("focus"));
      document.dispatchEvent(new Event("visibilitychange"));
    });
    expect(financeApi.getFinanceDashboard).toHaveBeenCalledTimes(3);
  });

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
