import { cleanup, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { FeeOrder } from "../model/finance-operations.types";
import { FinanceOperations } from "./finance-operations";

const financeApi = vi.hoisted(() => ({
  collectFinancePayment: vi.fn(),
  createFinancePaymentAdjustment: vi.fn(),
  getFinanceReceipt: vi.fn(),
  getRazorpayGatewayConfig: vi.fn(),
  listFeeOrderPage: vi.fn(),
  listFinancePaymentPage: vi.fn(),
}));
vi.mock("../api/finance-operations.api", () => financeApi);
vi.mock("../../academic-structure/api/academic-structure.api", () => ({
  listClasses: vi.fn(() => Promise.resolve([])),
}));
vi.mock("../../tenant-settings/model/selected-campus-provider", () => ({
  useSelectedCampus: () => ({ selectedCampus: { id: "campus-1", name: "Wisdom Wings" } }),
}));
vi.mock("../../tenant-settings/model/selected-academic-year-provider", () => ({
  useSelectedAcademicYear: () => ({ selectedAcademicYear: { id: "year-1", name: "2026-27" } }),
}));

function paidOrder(): FeeOrder {
  return {
    id: "paid-order",
    orderNumber: "FEE-001",
    sourceType: "ANNUAL",
    sourceId: "source-1",
    studentId: "student-1",
    studentName: "Paid Student",
    registrationNumber: "REG-001",
    enrollmentId: "enrollment-1",
    campusId: "campus-1",
    academicYearId: "year-1",
    programId: "program-1",
    classId: "class-1",
    structureCode: "STR-1",
    structureName: "Annual fees",
    scheduleCode: "SCH-1",
    scheduleName: "Annual fee schedule 2026-27",
    collectionPolicy: "PARTIAL_ALLOWED",
    currency: "INR",
    charges: [],
    totalMinor: 100_000,
    paidMinor: 100_000,
    balanceMinor: 0,
    status: "PAID",
    createdAt: "2026-04-01T00:00:00.000Z",
    updatedAt: "2026-04-01T00:00:00.000Z",
  };
}

describe("fee collection paid orders", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    financeApi.getRazorpayGatewayConfig.mockResolvedValue(null);
    financeApi.listFinancePaymentPage.mockResolvedValue({ items: [], total: 0 });
    financeApi.listFeeOrderPage.mockResolvedValue({
      items: [paidOrder()],
      total: 1,
      limit: 25,
      offset: 0,
    });
  });

  afterEach(cleanup);

  it("shows fully paid students in Collections and prevents collecting again", async () => {
    render(
      <MemoryRouter>
        <FinanceOperations mode="collections" />
      </MemoryRouter>,
    );

    const student = await screen.findByText("Paid Student");
    expect(screen.getByRole("combobox", { name: "Filter order status" }).textContent).toContain(
      "All fee orders",
    );
    expect(financeApi.listFeeOrderPage.mock.calls[0]?.[0]).not.toHaveProperty("payableOnly", true);
    const row = student.closest("tr");
    expect(row).not.toBeNull();
    expect(within(row as HTMLElement).getByText("Paid in full")).toBeTruthy();
    expect(within(row as HTMLElement).queryByRole("button", { name: "Collect" })).toBeNull();
  });
});
