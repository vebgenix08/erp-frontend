import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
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
const selectedContext = vi.hoisted(() => ({
  campus: { id: "campus-1", name: "Wisdom Wings" },
  academicYear: { id: "year-1", name: "2026-27" },
}));
const exportApi = vi.hoisted(() => ({
  exportRowsToExcel: vi.fn(),
  exportRowsToPdf: vi.fn(),
}));
vi.mock("../api/finance-operations.api", () => financeApi);
vi.mock("../../../shared/lib/tabular-export", () => exportApi);

const academicApi = vi.hoisted(() => ({ listClasses: vi.fn(() => Promise.resolve([])) }));
vi.mock("../../academic-structure/api/academic-structure.api", () => academicApi);
vi.mock("../../tenant-settings/model/selected-campus-provider", () => ({
  useSelectedCampus: () => ({ selectedCampus: selectedContext.campus }),
}));
vi.mock("../../tenant-settings/model/selected-academic-year-provider", () => ({
  useSelectedAcademicYear: () => ({ selectedAcademicYear: selectedContext.academicYear }),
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
    window.localStorage.clear();
    financeApi.getRazorpayGatewayConfig.mockResolvedValue(null);
    financeApi.listFinancePaymentPage.mockResolvedValue({ items: [], total: 0 });
    exportApi.exportRowsToExcel.mockResolvedValue(undefined);
    exportApi.exportRowsToPdf.mockResolvedValue(undefined);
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

  it("filters collection payment history by class", async () => {
    academicApi.listClasses.mockResolvedValueOnce([
      { id: "class-5", name: "Grade 5", status: "ACTIVE" },
      { id: "class-6", name: "Grade 6", status: "ACTIVE" },
    ] as never);

    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <FinanceOperations mode="collections" />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole("tab", { name: "Payment history" }));
    await user.click(await screen.findByRole("button", { name: "Filter payment classes" }));
    await user.click(await screen.findByRole("menuitemcheckbox", { name: "Grade 5" }));
    await user.click(screen.getByRole("menuitemcheckbox", { name: "Grade 6" }));
    await user.click(screen.getByRole("button", { name: "Apply filters" }));

    await waitFor(() =>
      expect(financeApi.listFinancePaymentPage).toHaveBeenCalledWith(
        expect.objectContaining({
          campusId: "campus-1",
          academicYearId: "year-1",
          classIds: ["class-5", "class-6"],
          offset: 0,
        }),
      ),
    );
  });
  it("keeps payment history rows when an older fee-order request resolves late", async () => {
    let resolveFeeOrders!: (value: {
      items: FeeOrder[];
      total: number;
      limit: number;
      offset: number;
    }) => void;
    financeApi.listFeeOrderPage.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveFeeOrders = resolve;
        }),
    );
    financeApi.listFinancePaymentPage.mockResolvedValueOnce({
      items: [
        {
          id: "payment-latest",
          campusId: "campus-1",
          academicYearId: "year-1",
          studentId: "student-paid",
          studentName: "Paid Student",
          receiptNumber: "RCP/26-27/000099",
          amountMinor: 100_000,
          reversedMinor: 0,
          currency: "INR",
          method: "CASH",
          status: "SUCCESS",
          allocations: [],
          paidAt: "2026-11-21T10:00:00.000Z",
          createdAt: "2026-11-21T10:00:00.000Z",
        },
      ],
      total: 1,
      limit: 25,
      offset: 0,
    });

    render(
      <MemoryRouter>
        <FinanceOperations mode="collections" />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole("tab", { name: "Payment history" }));
    expect(await screen.findByText("RCP/26-27/000099")).toBeTruthy();
    expect(document.body.textContent).toContain("of 1 records");

    resolveFeeOrders({ items: [paidOrder()], total: 1, limit: 25, offset: 0 });

    await waitFor(() => expect(document.body.textContent).toContain("of 1 records"));
    expect(screen.getByText("RCP/26-27/000099")).toBeTruthy();
    expect(screen.queryByText("No receipts found")).toBeNull();
  });

  it("exports filtered payments with selectable fields and payment-date ranges", async () => {
    const payment = {
      id: "payment-report-1",
      campusId: "campus-1",
      academicYearId: "year-1",
      studentId: "student-paid",
      studentName: "Paid Student",
      receiptNumber: "RCP/26-27/000002",
      amountMinor: 125_000,
      reversedMinor: 0,
      currency: "INR",
      method: "CASH" as const,
      reference: "counter-42",
      note: "November instalment",
      status: "SUCCESS" as const,
      classSection: "Grade 5 · B",
      collectedByName: "Finance Officer",
      allocations: [],
      paidAt: "2026-11-21T10:00:00.000Z",
      createdAt: "2026-11-21T10:00:00.000Z",
    };
    financeApi.listFinancePaymentPage.mockResolvedValue({
      items: [payment],
      total: 1,
      limit: 200,
      offset: 0,
    });

    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <FinanceOperations mode="receipts" />
      </MemoryRouter>,
    );
    expect(await screen.findByText("RCP/26-27/000002")).toBeTruthy();

    await user.click(screen.getByRole("combobox", { name: "Payment date range" }));
    await user.click(screen.getByRole("option", { name: "Last month" }));

    await user.click(screen.getByRole("button", { name: "Filter payment methods" }));
    await user.click(screen.getByRole("menuitemcheckbox", { name: "Cash" }));
    await user.click(screen.getByRole("menuitemcheckbox", { name: "UPI" }));
    await user.click(screen.getByRole("button", { name: "Apply filters" }));

    await user.click(screen.getByRole("button", { name: "Filter payment statuses" }));
    await user.click(screen.getByRole("menuitemcheckbox", { name: "Successful" }));
    await user.click(screen.getByRole("menuitemcheckbox", { name: "Partially refunded" }));
    await user.click(screen.getByRole("button", { name: "Apply filters" }));

    await user.click(screen.getByRole("button", { name: "Filter fee statuses" }));
    await user.click(screen.getByRole("menuitemcheckbox", { name: "Partially paid" }));
    await user.click(screen.getByRole("menuitemcheckbox", { name: "Paid" }));
    await user.click(screen.getByRole("button", { name: "Apply filters" }));

    fireEvent.click(screen.getByRole("button", { name: /Report columns/ }));
    for (const field of [
      "Receipt number",
      "Student",
      "Class / Section",
      "Payment date",
      "Amount",
      "Method",
      "Status",
      "Reference / Note",
      "Collected by",
    ]) {
      expect(
        within(screen.getByLabelText("Payment report columns")).getByLabelText(field),
      ).toBeTruthy();
    }
    fireEvent.click(screen.getByLabelText("Class / Section"));
    fireEvent.click(screen.getByRole("button", { name: "Excel report" }));

    await waitFor(() => expect(exportApi.exportRowsToExcel).toHaveBeenCalledOnce());
    const reportRequest = financeApi.listFinancePaymentPage.mock.calls.find(
      ([filter]) => filter.includeReportDetails,
    )?.[0];
    expect(reportRequest).toEqual(
      expect.objectContaining({
        campusId: "campus-1",
        academicYearId: "year-1",
        methods: ["CASH", "UPI"],
        statuses: ["SUCCESS", "PARTIALLY_REFUNDED"],
        feeOrderStatuses: ["PARTIALLY_PAID", "PAID"],
        includeReportDetails: true,
        limit: 200,
      }),
    );
    expect(reportRequest?.paidFrom).toMatch(/^\d{4}-\d{2}-01$/);
    expect(reportRequest?.paidTo).toMatch(/^\d{4}-\d{2}-\d{2}$/);

    const [, sheetName, columns, rows] = exportApi.exportRowsToExcel.mock.calls[0] as [
      string,
      string,
      Array<{ header: string; value: (row: typeof payment) => string | number | Date }>,
      (typeof payment)[],
    ];
    expect(sheetName).toBe("Payments");
    expect(columns.map((column) => column.header)).toContain("Payment date");
    expect(columns.map((column) => column.header)).not.toContain("Class / Section");
    expect(columns.map((column) => column.header)).toContain("Collected by");
    expect(
      columns.find((column) => column.header === "Payment date")?.value(rows[0]!),
    ).toBeInstanceOf(Date);
  });
});
