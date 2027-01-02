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
  getFeeOrderPaymentAvailability: vi.fn(),
  listFeeOrderPage: vi.fn(),
  listFinancePaymentPage: vi.fn(),
  verifyRazorpayPayment: vi.fn(),
  recordRazorpayCheckoutOutcome: vi.fn(),
}));
const selectedContext = vi.hoisted(() => ({
  campus: { id: "campus-1", name: "Wisdom Wings" },
  academicYear: { id: "year-1", name: "2026-27" },
}));
const academicApi = vi.hoisted(() => {
  const listClasses = vi.fn((campusId: string) => {
    void campusId;
    return Promise.resolve<Array<{ id: string; name: string; status: string }>>([]);
  });
  return {
    listClasses,
    listClassesWithProgramContext: vi.fn((campusId: string) => listClasses(campusId)),
  };
});
const exportApi = vi.hoisted(() => ({
  exportRowsToExcel: vi.fn(),
  exportRowsToPdf: vi.fn(),
}));
const receiptDocApi = vi.hoisted(() => ({
  downloadReceiptPdf: vi.fn(),
  printReceiptPdf: vi.fn(),
}));
const sessionState = vi.hoisted(() => ({ session: null as unknown }));

vi.mock("../api/finance-operations.api", () => financeApi);
vi.mock("../../../shared/lib/tabular-export", () => exportApi);
vi.mock("../lib/receipt-document", () => receiptDocApi);
vi.mock("../../academic-structure/api/academic-structure.api", () => academicApi);
vi.mock("../../session/model/session-provider", () => ({
  useSession: () => ({ session: sessionState.session }),
}));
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

function configureOnlineFeeOrder() {
  const order = feeOrder("open", "Open Student", "OPEN", 0, 100_000);
  order.charges = [
    {
      id: "tuition",
      feeHeadId: "fee-head-tuition",
      feeHeadCode: "TUITION",
      label: "Tuition fee",
      refundable: false,
      sequence: 1,
      amountMinor: 100_000,
      paidMinor: 0,
      balanceMinor: 100_000,
    },
  ];
  financeApi.listFeeOrderPage.mockResolvedValue({
    items: [order],
    total: 1,
    limit: 25,
    offset: 0,
  });
}

describe("fee collection fee-order visibility", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    academicApi.listClasses.mockResolvedValue([]);
    academicApi.listClassesWithProgramContext.mockImplementation((campusId) =>
      academicApi.listClasses(campusId),
    );
    sessionState.session = {
      user: {
        permissions: [
          "finance.payment.read",
          "finance.receipt.read",
          "academics.student.read",
          "finance.payment.collect",
          "finance.payment.void",
          "finance.payment.refund",
        ],
      },
    };
    financeApi.getFeeOrderPaymentAvailability.mockResolvedValue({
      enabled: false,
      minimumAnnualInstallmentMinor: 0,
    });
    financeApi.listFinancePaymentPage.mockResolvedValue({ items: [], total: 0 });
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

  afterEach(cleanup);

  it("shows a campus transfer credit separately from the amount collected here", async () => {
    financeApi.listFeeOrderPage.mockResolvedValue({
      items: [
        { ...feeOrder("credited", "Niyati Joshi", "OPEN", 0, 90000), transferCreditMinor: 10000 },
      ],
      total: 1,
      limit: 25,
      offset: 0,
    });
    window.localStorage.setItem(
      "vebgenix.finance.outstanding.columns.v3",
      JSON.stringify(["student", "class", "paid", "balance"]),
    );
    render(
      <MemoryRouter>
        <FinanceOperations mode="outstanding" />
      </MemoryRouter>,
    );
    const row = (await screen.findByText("Niyati Joshi")).closest("tr")!;
    expect(within(row).getByText(/Transfer credit/).textContent).toContain("100.00");
    expect(within(row).getByText(/Paid at the previous campus/)).toBeTruthy();
    expect(within(row).getByText(/900\.00/)).toBeTruthy();
    expect(within(row).getByText(/^\D*0\.00$/)).toBeTruthy();
  });

  it("explains the applied credit even with only the default collection columns visible", async () => {
    window.localStorage.setItem(
      "vebgenix.finance.collections.columns.v3",
      JSON.stringify(["student", "class", "feeItem"]),
    );
    financeApi.listFeeOrderPage.mockResolvedValue({
      items: [
        { ...feeOrder("credited", "Niyati Joshi", "PAID", 90000, 0), transferCreditMinor: 10000 },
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
    const row = (await screen.findByText("Niyati Joshi")).closest("tr")!;
    expect(within(row).getByText(/Paid at the previous campus/)).toBeTruthy();
    expect(within(row).queryByRole("button", { name: "Collect" })).toBeNull();
  });

  it("shows paid orders alongside open and partial orders without offering another collection", async () => {
    render(
      <MemoryRouter>
        <FinanceOperations mode="collections" />
      </MemoryRouter>,
    );

    expect(await screen.findByText("Paid Student")).toBeTruthy();
    expect(screen.queryByText(/Paid at the previous campus/)).toBeNull();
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

  it("loads class names and class filter options for outstanding fee orders", async () => {
    academicApi.listClasses.mockResolvedValue([
      {
        id: "class-1",
        name: "Grade 1",
        programId: "program-primary",
        programName: "Primary School",
        status: "ACTIVE",
      },
      {
        id: "class-2",
        name: "Grade 1",
        programId: "program-pu",
        programName: "Pre-University",
        status: "ACTIVE",
      },
      { id: "class-inactive", name: "Archived Class", status: "INACTIVE" },
    ] as never);
    financeApi.listFeeOrderPage.mockResolvedValue({
      items: [feeOrder("open", "Open Student", "OPEN", 0, 100_000)],
      total: 1,
      limit: 25,
      offset: 0,
    });

    render(
      <MemoryRouter>
        <FinanceOperations mode="outstanding" />
      </MemoryRouter>,
    );

    const row = (await screen.findByText("Open Student")).closest("tr");
    expect(row).not.toBeNull();
    expect(within(row as HTMLElement).getByText("Primary School · Grade 1")).toBeTruthy();
    await userEvent.setup().click(screen.getByRole("combobox", { name: "Filter class" }));
    expect(screen.getByRole("option", { name: "Primary School · Grade 1" })).toBeTruthy();
    expect(screen.getByRole("option", { name: "Pre-University · Grade 1" })).toBeTruthy();
    expect(within(row as HTMLElement).getByText("Annual fees")).toBeTruthy();
    expect(screen.queryByRole("option", { name: "Archived Class" })).toBeNull();
    expect(academicApi.listClasses).toHaveBeenCalledWith("campus-1");
    expect(academicApi.listClassesWithProgramContext).toHaveBeenCalledWith("campus-1");
    expect(financeApi.listFeeOrderPage).toHaveBeenCalledWith(
      expect.objectContaining({
        campusId: "campus-1",
        academicYearId: "year-1",
        payableOnly: true,
      }),
    );
  });

  it("migrates saved fee-order columns and adds the fee item column", async () => {
    window.localStorage.setItem(
      "vebgenix.finance.outstanding.columns.v2",
      JSON.stringify(["student", "class", "balance"]),
    );

    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <FinanceOperations mode="outstanding" />
      </MemoryRouter>,
    );

    await screen.findByText("Open Student");
    const row = screen.getByText("Open Student").closest("tr");
    expect(row).not.toBeNull();
    expect(within(row as HTMLElement).getByText("Annual fees")).toBeTruthy();
    expect(screen.getByRole("columnheader", { name: "Student" })).toBeTruthy();
    expect(screen.getByRole("columnheader", { name: "Class" })).toBeTruthy();
    expect(screen.getByRole("columnheader", { name: "Fee item" })).toBeTruthy();
    expect(screen.getByRole("columnheader", { name: "Balance" })).toBeTruthy();
    expect(screen.queryByRole("columnheader", { name: "Total" })).toBeNull();
    expect(window.localStorage.getItem("vebgenix.finance.outstanding.columns.v2")).toBeNull();
    expect(
      JSON.parse(window.localStorage.getItem("vebgenix.finance.outstanding.columns.v3") ?? "[]"),
    ).toEqual(["student", "class", "balance", "feeItem"]);

    await user.click(screen.getByTitle("Download Excel"));
    await waitFor(() => expect(exportApi.exportRowsToExcel).toHaveBeenCalled());
    const exportedColumns = exportApi.exportRowsToExcel.mock.calls.at(-1)?.[2] as Array<{
      header: string;
    }>;
    expect(exportedColumns.map((column) => column.header)).toContain("Fee item");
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
    expect(within(paymentDialog).getByText("Open Student · REG-open · 2026-27")).toBeTruthy();
    expect(financeApi.listFeeOrderPage).toHaveBeenCalledWith(
      expect.objectContaining({
        studentId: "student-open",
        campusId: "campus-1",
        academicYearId: "year-1",
      }),
    );
  });

  it("uses non-stepping decimal text fields for collection and manual allocations", async () => {
    configureOnlineFeeOrder();
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <FinanceOperations mode="collections" />
      </MemoryRouter>,
    );
    await user.click(await screen.findByRole("button", { name: "Collect" }));
    const dialog = within(await screen.findByRole("dialog"));
    const amount = dialog.getByRole("textbox", { name: "Amount (INR)" });
    expect(amount).toHaveAttribute("inputmode", "decimal");
    await user.clear(amount);
    await user.type(amount, "100.25");
    await user.click(dialog.getByRole("button", { name: "Adjust allocation" }));
    const allocation = dialog.getByRole("textbox", { name: "Allocate to Tuition fee" });
    expect(allocation).toHaveAttribute("inputmode", "decimal");
    expect(allocation).toHaveValue("100.25");
  });

  it("defers checkout checks until selection and retries without interrupting cash collection", async () => {
    const user = userEvent.setup();
    financeApi.getFeeOrderPaymentAvailability
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce({ enabled: true, minimumAnnualInstallmentMinor: 0 });
    render(
      <MemoryRouter>
        <FinanceOperations mode="collections" />
      </MemoryRouter>,
    );
    const order = await screen.findByText("Open Student");
    expect(financeApi.getFeeOrderPaymentAvailability).not.toHaveBeenCalled();
    await user.click(within(order.closest("tr")!).getByRole("button", { name: "Collect" }));
    const dialog = within(await screen.findByRole("dialog"));
    const retry = await dialog.findByRole("button", { name: "Try again" });
    expect(financeApi.getFeeOrderPaymentAvailability).toHaveBeenCalledWith("open");
    expect(dialog.queryByRole("option", { name: /Razorpay/ })).toBeNull();
    await user.selectOptions(dialog.getByLabelText("Payment method"), "CASH");
    await user.click(retry);
    expect(await dialog.findByRole("option", { name: "Online · Razorpay" })).toBeEnabled();
    expect(dialog.getByLabelText("Payment method")).toHaveValue("CASH");
    expect(financeApi.createRazorpayOrder).not.toHaveBeenCalled();
  });

  it("recovers class names without throwing away loaded fee records", async () => {
    academicApi.listClassesWithProgramContext
      .mockRejectedValueOnce(new Error("unavailable"))
      .mockResolvedValueOnce([{ id: "class-1", name: "Grade 1", status: "ACTIVE" }]);
    render(
      <MemoryRouter>
        <FinanceOperations mode="collections" />
      </MemoryRouter>,
    );
    expect(await screen.findByText("Open Student")).toBeVisible();
    await userEvent.click(await screen.findByRole("button", { name: "Retry classes" }));
    await waitFor(() => expect(screen.queryByRole("button", { name: "Retry classes" })).toBeNull());
    expect(await screen.findAllByText("Grade 1")).toHaveLength(3);
    expect(financeApi.listFeeOrderPage).toHaveBeenCalledTimes(1);
  });

  it("accepts editable Razorpay installments without a configured minimum", async () => {
    configureOnlineFeeOrder();
    financeApi.getFeeOrderPaymentAvailability.mockResolvedValue({
      enabled: true,
      minimumAnnualInstallmentMinor: 0,
    });
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <FinanceOperations mode="collections" />
      </MemoryRouter>,
    );

    const openOrderRow = await screen.findByText("Open Student");
    await user.click(
      within(openOrderRow.closest("tr") as HTMLElement).getByRole("button", {
        name: "Collect",
      }),
    );
    const dialog = await screen.findByRole("dialog");
    await screen.findByRole("option", { name: "Online · Razorpay" });
    await user.selectOptions(within(dialog).getByLabelText("Payment method"), "ONLINE");
    const amount = within(dialog).getByLabelText("Amount (INR)");
    await user.clear(amount);
    await user.type(amount, "10.00");

    expect(within(dialog).getByRole("button", { name: "Open Razorpay Checkout" })).toBeEnabled();
    expect(financeApi.createRazorpayOrder).not.toHaveBeenCalled();
    expect(screen.queryByText("Unable to load this view")).toBeNull();
  });

  it("enforces the administrator-set minimum for partial online installments", async () => {
    configureOnlineFeeOrder();
    financeApi.getFeeOrderPaymentAvailability.mockResolvedValue({
      enabled: true,
      minimumAnnualInstallmentMinor: 5_000,
    });
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <FinanceOperations mode="collections" />
      </MemoryRouter>,
    );

    const openOrderRow = await screen.findByText("Open Student");
    await user.click(
      within(openOrderRow.closest("tr") as HTMLElement).getByRole("button", {
        name: "Collect",
      }),
    );
    const dialog = await screen.findByRole("dialog");
    await screen.findByRole("option", { name: "Online · Razorpay" });
    await user.selectOptions(within(dialog).getByLabelText("Payment method"), "ONLINE");
    const amount = within(dialog).getByLabelText("Amount (INR)");
    await user.clear(amount);
    await user.type(amount, "49.99");

    expect(within(dialog).getByText(/at least ₹50\.00/i)).toBeTruthy();
    const checkoutButton = within(dialog).getByRole("button", {
      name: "Open Razorpay Checkout",
    });
    expect(checkoutButton).toBeDisabled();
    await user.clear(amount);
    await user.type(amount, "50.00");
    expect(checkoutButton).toBeEnabled();
    expect(financeApi.createRazorpayOrder).not.toHaveBeenCalled();
  });

  it("keeps gateway order errors inside the collection dialog", async () => {
    configureOnlineFeeOrder();
    financeApi.getFeeOrderPaymentAvailability.mockResolvedValue({
      enabled: true,
      minimumAnnualInstallmentMinor: 0,
    });
    financeApi.createRazorpayOrder.mockRejectedValueOnce(
      new Error("Razorpay checkout could not be started. Try again or contact your administrator."),
    );
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <FinanceOperations mode="collections" />
      </MemoryRouter>,
    );

    const openOrderRow = await screen.findByText("Open Student");
    await user.click(
      within(openOrderRow.closest("tr") as HTMLElement).getByRole("button", {
        name: "Collect",
      }),
    );
    const dialog = await screen.findByRole("dialog");
    await screen.findByRole("option", { name: "Online · Razorpay" });
    await user.selectOptions(within(dialog).getByLabelText("Payment method"), "ONLINE");
    await user.click(within(dialog).getByRole("button", { name: "Open Razorpay Checkout" }));

    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "Razorpay checkout could not be started. Try again or contact your administrator.",
    );
    expect(screen.queryByText("Unable to load this view")).toBeNull();
  });

  it("does not request class lists or gateway settings in the receipts view", async () => {
    render(
      <MemoryRouter>
        <FinanceOperations mode="receipts" />
      </MemoryRouter>,
    );

    expect(await screen.findByText("No receipts found")).toBeTruthy();
    expect(academicApi.listClasses).not.toHaveBeenCalled();
    expect(financeApi.getFeeOrderPaymentAvailability).not.toHaveBeenCalled();
  });

  it("shows fee orders as read-only when collection permission is missing", async () => {
    sessionState.session = {
      user: { permissions: ["finance.fee-order.read"] },
    };

    render(
      <MemoryRouter>
        <FinanceOperations mode="collections" />
      </MemoryRouter>,
    );

    expect(await screen.findByText("Open Student")).toBeTruthy();
    expect(screen.getByRole("status").textContent).toContain("View-only access");
    expect(screen.getByRole("status").textContent).toContain(
      "Collecting a payment is not permitted for your account.",
    );
    expect(screen.queryByRole("button", { name: "Collect" })).toBeNull();
    expect(financeApi.getFeeOrderPaymentAvailability).not.toHaveBeenCalled();
    expect(screen.queryByRole("tab", { name: "Payment history" })).toBeNull();
  });

  it("lets a read-only payments role view receipts without correction controls", async () => {
    sessionState.session = {
      user: { permissions: ["finance.payment.read", "finance.receipt.read"] },
    };
    financeApi.listFinancePaymentPage.mockResolvedValue({
      items: [
        {
          id: "payment-readonly",
          campusId: "campus-1",
          academicYearId: "year-1",
          studentId: "student-readonly",
          studentName: "Read Only Student",
          receiptNumber: "RCP/26-27/000003",
          amountMinor: 75_000,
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
        <FinanceOperations mode="receipts" />
      </MemoryRouter>,
    );

    expect(await screen.findByText("RCP/26-27/000003")).toBeTruthy();
    expect(screen.getByRole("status").textContent).toContain("View-only access");
    expect(screen.getByRole("button", { name: "View receipt RCP/26-27/000003" })).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: "Share receipt RCP/26-27/000003 on WhatsApp" }),
    ).toBeNull();
    expect(screen.queryByRole("button", { name: "Review RCP/26-27/000003" })).toBeNull();
  });

  it("loads payment records and their own pagination in the collection payment-history tab", async () => {
    financeApi.listFinancePaymentPage.mockResolvedValueOnce({
      items: [
        {
          id: "payment-1",
          campusId: "previous-campus",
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
      expect.objectContaining({
        campusId: "campus-1",
        academicYearId: "year-1",
        includeTransferReceipts: true,
        offset: 0,
      }),
    );
    expect(screen.getByText("Previous campus")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Review RCP/26-27/000001" })).toBeNull();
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
