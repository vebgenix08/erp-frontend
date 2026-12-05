import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { FeeOrder } from "../model/finance-operations.types";
import { FinanceOperations } from "./finance-operations";

const financeApi = vi.hoisted(() => ({
  collectFinancePayment: vi.fn(),
  createRazorpayOrder: vi.fn(),
  createFinancePaymentAdjustment: vi.fn(),
  getFinanceReceipt: vi.fn(),
  getRazorpayGatewayConfig: vi.fn(),
  listFeeOrderPage: vi.fn(),
  listFinancePaymentPage: vi.fn(),
  verifyRazorpayPayment: vi.fn(),
  recordRazorpayCheckoutOutcome: vi.fn(),
}));
const selectedContext = vi.hoisted(() => ({
  campus: { id: "campus-1", name: "Wisdom Wings" },
  academicYear: { id: "year-1", name: "2026-27" },
}));
const academicApi = vi.hoisted(() => ({ listClasses: vi.fn(() => Promise.resolve([])) }));
const studentApi = vi.hoisted(() => ({ getStudentContact: vi.fn() }));
const receiptDocumentApi = vi.hoisted(() => ({
  downloadReceiptPdf: vi.fn(),
  getReceiptPdfFile: vi.fn(),
  printReceiptPdf: vi.fn(),
  saveReceiptPdf: vi.fn(),
}));
const sessionContext = vi.hoisted(() => ({
  session: {
    user: {
      permissions: [
        "academics.student.read",
        "finance.fee-order.read",
        "finance.payment.read",
        "finance.receipt.read",
      ],
    },
  },
}));
const exportApi = vi.hoisted(() => ({
  exportRowsToExcel: vi.fn(),
  exportRowsToPdf: vi.fn(),
}));

vi.mock("../api/finance-operations.api", () => financeApi);
vi.mock("../lib/receipt-document", () => receiptDocumentApi);
vi.mock("../../students/api/students.api", () => studentApi);
vi.mock("../../session/model/session-provider", () => ({
  useSession: () => ({ session: sessionContext.session }),
}));
vi.mock("../../../shared/lib/tabular-export", () => exportApi);
vi.mock("../../academic-structure/api/academic-structure.api", () => academicApi);
vi.mock("../../tenant-settings/model/selected-campus-provider", () => ({
  useSelectedCampus: () => ({ selectedCampus: selectedContext.campus }),
}));
vi.mock("../../tenant-settings/model/selected-academic-year-provider", () => ({
  useSelectedAcademicYear: () => ({ selectedAcademicYear: selectedContext.academicYear }),
}));

function feeOrder(
  id: string,
  studentName: string,
  status: FeeOrder["status"],
  paidMinor: number,
  balanceMinor: number,
): FeeOrder {
  return {
    id,
    orderNumber: `ORDER-${id}`,
    sourceType: "ANNUAL",
    sourceId: "source-1",
    studentId: `student-${id}`,
    studentName,
    registrationNumber: `REG-${id}`,
    enrollmentId: `enrollment-${id}`,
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
    totalMinor: paidMinor + balanceMinor,
    paidMinor,
    balanceMinor,
    status,
    createdAt: "2026-04-01T00:00:00.000Z",
    updatedAt: "2026-04-01T00:00:00.000Z",
  };
}

describe("fee collection fee-order visibility", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    financeApi.getRazorpayGatewayConfig.mockResolvedValue(null);
    financeApi.listFinancePaymentPage.mockResolvedValue({ items: [], total: 0 });
    studentApi.getStudentContact.mockResolvedValue({
      id: "student-open",
      name: "Open Student",
      phone: "",
      guardian: { name: "Parent Rao", phone: "+91 98111 12233", relation: "Parent" },
    });
    receiptDocumentApi.getReceiptPdfFile.mockResolvedValue({
      blob: new Blob(["receipt"], { type: "application/pdf" }),
      fileName: "receipt.pdf",
    });
    exportApi.exportRowsToExcel.mockResolvedValue(undefined);
    exportApi.exportRowsToPdf.mockResolvedValue(undefined);
    financeApi.listFeeOrderPage.mockResolvedValue({
      items: [
        feeOrder("open", "Open Student", "OPEN", 0, 100_000),
        feeOrder("partial", "Partial Student", "PARTIALLY_PAID", 40_000, 60_000),
        feeOrder("paid", "Paid Student", "PAID", 100_000, 0),
      ],
      total: 3,
      limit: 25,
      offset: 0,
    });
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("shows paid orders alongside open and partial orders without offering another collection", async () => {
    render(
      <MemoryRouter>
        <FinanceOperations mode="collections" />
      </MemoryRouter>,
    );

    expect(await screen.findByText("Paid Student")).toBeTruthy();
    expect(screen.getByText("Open Student")).toBeTruthy();
    expect(screen.getByText("Partial Student")).toBeTruthy();
    expect(screen.getByRole("combobox", { name: "Filter order status" }).textContent).toContain(
      "All fee orders",
    );
    expect(financeApi.listFeeOrderPage).toHaveBeenCalledWith(
      expect.objectContaining({ campusId: "campus-1", academicYearId: "year-1" }),
    );
    expect(financeApi.listFeeOrderPage.mock.calls[0]?.[0]).not.toHaveProperty("payableOnly", true);

    const paidRow = screen.getByText("Paid Student").closest("tr");
    expect(paidRow).not.toBeNull();
    expect(within(paidRow as HTMLElement).getByText("Paid in full")).toBeTruthy();
    expect(within(paidRow as HTMLElement).queryByRole("button", { name: "Collect" })).toBeNull();
    expect(
      within(paidRow as HTMLElement).getByRole("button", {
        name: "Payment history for Paid Student",
      }),
    ).toBeTruthy();

    await waitFor(() => expect(financeApi.listFeeOrderPage).toHaveBeenCalled());
  });

  it("opens the selected fee order when reached from a student profile", async () => {
    window.history.replaceState(
      {},
      "",
      "/admin/finance/collections?studentId=student-open&campusId=campus-1&academicYearId=year-1&orderId=open",
    );
    render(
      <MemoryRouter initialEntries={[window.location.pathname + window.location.search]}>
        <FinanceOperations mode="collections" />
      </MemoryRouter>,
    );

    const paymentDialog = await screen.findByRole("dialog");
    expect(within(paymentDialog).getByText("Open Student · REG-open")).toBeTruthy();
    expect(financeApi.listFeeOrderPage).toHaveBeenCalledWith(
      expect.objectContaining({
        studentId: "student-open",
        campusId: "campus-1",
        academicYearId: "year-1",
      }),
    );
  });

  it("does not request class lists or gateway settings in the receipts view", async () => {
    render(
      <MemoryRouter>
        <FinanceOperations mode="receipts" />
      </MemoryRouter>,
    );

    expect(await screen.findByText("No receipts found")).toBeTruthy();
    expect(academicApi.listClasses).not.toHaveBeenCalled();
    expect(financeApi.getRazorpayGatewayConfig).not.toHaveBeenCalled();
  });

  it("prepares a fee reminder for the selected guardian without sending it automatically", async () => {
    const openWindow = vi.spyOn(window, "open").mockImplementation(() => null);
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <FinanceOperations mode="collections" />
      </MemoryRouter>,
    );

    await user.click(
      await screen.findByRole("button", { name: "Share fee reminder for Open Student" }),
    );
    expect(studentApi.getStudentContact).toHaveBeenCalledWith("student-open");
    await user.selectOptions(screen.getByRole("combobox", { name: "Send to" }), "guardian");
    expect((screen.getByLabelText("Message · editable") as HTMLTextAreaElement).value).toContain(
      "Balance due: ₹1,000.00",
    );
    await user.click(screen.getByRole("button", { name: "Open WhatsApp" }));
    expect(openWindow).toHaveBeenCalledOnce();
    expect(String(openWindow.mock.calls[0]?.[0])).toContain("https://wa.me/919811112233?");
  });

  it("offers receipt sharing and falls back to a downloadable full-page PDF", async () => {
    financeApi.listFinancePaymentPage.mockResolvedValue({
      items: [
        {
          id: "payment-share",
          campusId: "campus-1",
          academicYearId: "year-1",
          studentId: "student-open",
          studentName: "Open Student",
          receiptNumber: "RCP/26-27/000008",
          amountMinor: 25_000,
          reversedMinor: 0,
          currency: "INR",
          method: "UPI",
          status: "SUCCESS",
          allocations: [],
          paidAt: "2026-12-05T10:00:00.000Z",
          createdAt: "2026-12-05T10:00:00.000Z",
        },
      ],
      total: 1,
      limit: 25,
      offset: 0,
    });
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <FinanceOperations mode="receipts" />
      </MemoryRouter>,
    );

    await user.click(
      await screen.findByRole("button", {
        name: "Share receipt RCP/26-27/000008 on WhatsApp",
      }),
    );
    expect((screen.getByLabelText("Message · editable") as HTMLTextAreaElement).value).toContain(
      "Amount: ₹250.00",
    );
    await user.click(screen.getByRole("button", { name: "Share receipt PDF" }));
    await waitFor(() =>
      expect(receiptDocumentApi.getReceiptPdfFile).toHaveBeenCalledWith(
        "payment-share",
        "student-full-page",
      ),
    );
    expect(receiptDocumentApi.saveReceiptPdf).toHaveBeenCalledOnce();
  });

  it("loads payment records and their own pagination in the collection payment-history tab", async () => {
    financeApi.listFinancePaymentPage.mockResolvedValueOnce({
      items: [
        {
          id: "payment-1",
          campusId: "campus-1",
          academicYearId: "year-1",
          studentId: "student-paid",
          studentName: "Paid Student",
          receiptNumber: "RCP/26-27/000001",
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

    expect(await screen.findByText("RCP/26-27/000001")).toBeTruthy();
    expect(financeApi.listFinancePaymentPage).toHaveBeenCalledWith(
      expect.objectContaining({ campusId: "campus-1", academicYearId: "year-1", offset: 0 }),
    );
    expect(document.body.textContent).toContain("of 1 records");
    expect(screen.queryByText(/outstanding on this page/)).toBeNull();
  });

  it("filters collection payment history by class", async () => {
    academicApi.listClasses.mockResolvedValue([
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

  it("ignores an older fee-order response after switching to payment history", async () => {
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

    resolveFeeOrders({
      items: [feeOrder("stale", "Stale Student", "OPEN", 0, 100_000)],
      total: 1,
      limit: 25,
      offset: 0,
    });

    await waitFor(() => expect(document.body.textContent).toContain("of 1 records"));
    expect(screen.getByText("RCP/26-27/000099")).toBeTruthy();
    expect(screen.queryByText("No receipts found")).toBeNull();
  });

  it("exports all matching payments with chosen columns and report-only class and collector details", async () => {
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
    financeApi.listFinancePaymentPage.mockImplementation(async () => ({
      items: [payment],
      total: 1,
      limit: 200,
      offset: 0,
    }));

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
