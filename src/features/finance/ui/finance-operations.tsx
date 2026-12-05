import {
  Banknote,
  Columns3,
  FileText,
  FileSpreadsheet,
  History,
  LoaderCircle,
  MessageCircle,
  MoreHorizontal,
  Search,
  WalletCards,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Link, useLocation } from "react-router-dom";
import { listClasses } from "../../academic-structure/api/academic-structure.api";
import { getStudentContact, type StudentContact } from "../../students/api/students.api";
import { studentDetailPath } from "../../students/model/student-routes";
import type { AcademicClass } from "../../academic-structure/model/academic-structure.types";
import {
  exportRowsToExcel,
  exportRowsToPdf,
  type ExportColumn,
} from "../../../shared/lib/tabular-export";
import { loadColumnPreference, saveColumnPreference } from "../../../shared/lib/column-preferences";
import { useSelectedAcademicYear } from "../../tenant-settings/model/selected-academic-year-provider";
import { useSelectedCampus } from "../../tenant-settings/model/selected-campus-provider";
import {
  collectFinancePayment,
  createRazorpayOrder,
  createFinancePaymentAdjustment,
  getFinanceReceipt,
  getRazorpayGatewayConfig,
  listFeeOrderPage,
  listFinancePaymentPage,
  verifyRazorpayPayment,
  recordRazorpayCheckoutOutcome,
} from "../api/finance-operations.api";
import type {
  FeeOrder,
  FinancePayment,
  FinancePaymentAdjustment,
  FinanceReceipt,
  PaymentMethod,
  RazorpayGatewayConfig,
} from "../model/finance-operations.types";
import {
  downloadReceiptPdf,
  getReceiptPdfFile,
  printReceiptPdf,
  saveReceiptPdf,
  type ReceiptCopyMode,
  type ReceiptDownloadStage,
} from "../lib/receipt-document";
import {
  buildFeeReminderMessage,
  buildPaymentReceiptMessage,
  buildWhatsAppUrl,
  normalizeWhatsAppPhone,
} from "../lib/whatsapp-share";
import { formatFinanceDate } from "../lib/finance-date";
import { openRazorpayCheckout, RazorpayCheckoutError } from "../lib/razorpay-checkout";
import { constrainPaymentAmountInput, isPaymentAmountAllowed } from "../lib/payment-amount";
import {
  currentPaymentTimeInput,
  paymentDateRangeForPreset,
  paymentDateToIso,
  todayForPaymentInput,
  type PaymentDatePreset,
} from "../lib/payment-date";
import { EmptyState, ErrorState, LoadingState } from "../../../shared/ui/page-state";
import { Modal } from "../../../shared/ui/modal";
import { Button } from "../../../shared/ui/button";
import { Input } from "../../../shared/ui/input";
import { Label } from "../../../shared/ui/label";
import { DateInput } from "../../../shared/ui/date-input";
import { ModernSelect } from "../../../shared/ui/select";
import { MultiSelectFilter } from "../../../shared/ui/multi-select-filter";
import { Badge } from "../../../shared/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../../../shared/ui/table";
import { Separator } from "../../../shared/ui/separator";
import { ServerPagination } from "../../../shared/ui/server-pagination";
import { useSession } from "../../session/model/session-provider";
import { hasSessionPermission } from "../../session/api/session.api";

type Mode = "collections" | "outstanding" | "receipts";
type OrderColumnId = "student" | "class" | "total" | "paid" | "balance" | "status";
type ReceiptColumnId =
  | "receipt"
  | "student"
  | "paid"
  | "reversed"
  | "method"
  | "status"
  | "date"
  | "reference";
type FinanceColumnId = OrderColumnId | ReceiptColumnId;
type PaymentReportColumnId =
  | "receiptNumber"
  | "student"
  | "classSection"
  | "paymentDate"
  | "amount"
  | "method"
  | "status"
  | "reference"
  | "collectedBy";

type WhatsAppShareTarget =
  | { kind: "reminder"; order: FeeOrder; className: string; campusName: string }
  | { kind: "receipt"; payment: FinancePayment; campusName: string };

type WhatsAppShareRecipient = {
  id: "student" | "guardian";
  label: string;
  name: string;
  phone: string;
};

function paymentDateCell(value: string) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date(value));
  const values = Object.fromEntries(parts.map(({ type, value: part }) => [type, part]));
  return new Date(Date.UTC(Number(values.year), Number(values.month) - 1, Number(values.day), 12));
}

const orderColumns: Array<{ id: OrderColumnId; label: string }> = [
  { id: "student", label: "Student" },
  { id: "class", label: "Class" },
  { id: "total", label: "Total" },
  { id: "paid", label: "Paid" },
  { id: "balance", label: "Balance" },
  { id: "status", label: "Status" },
];
const receiptColumns: Array<{ id: ReceiptColumnId; label: string }> = [
  { id: "receipt", label: "Receipt" },
  { id: "student", label: "Student" },
  { id: "paid", label: "Paid" },
  { id: "reversed", label: "Reversed" },
  { id: "method", label: "Method" },
  { id: "status", label: "Status" },
  { id: "date", label: "Date" },
  { id: "reference", label: "Note / Reference" },
];
const paymentReportColumns: Array<{
  id: PaymentReportColumnId;
  label: string;
  column: ExportColumn<FinancePayment>;
}> = [
  {
    id: "receiptNumber",
    label: "Receipt number",
    column: { header: "Receipt number", value: (payment) => payment.receiptNumber, width: 22 },
  },
  {
    id: "student",
    label: "Student",
    column: { header: "Student", value: (payment) => payment.studentName, width: 26 },
  },
  {
    id: "classSection",
    label: "Class / Section",
    column: {
      header: "Class / Section",
      value: (payment) => payment.classSection || "—",
      width: 22,
    },
  },
  {
    id: "paymentDate",
    label: "Payment date",
    column: {
      header: "Payment date",
      value: (payment) => paymentDateCell(payment.paidAt),
      width: 18,
      numberFormat: "dd mmm yyyy",
    },
  },
  {
    id: "amount",
    label: "Amount",
    column: {
      header: "Amount (INR)",
      value: (payment) => payment.amountMinor / 100,
      width: 18,
      numberFormat: "₹#,##0.00",
    },
  },
  {
    id: "method",
    label: "Method",
    column: {
      header: "Method",
      value: (payment) => payment.method.replaceAll("_", " "),
      width: 18,
    },
  },
  {
    id: "status",
    label: "Status",
    column: {
      header: "Status",
      value: (payment) => payment.status.replaceAll("_", " "),
      width: 22,
    },
  },
  {
    id: "reference",
    label: "Reference / Note",
    column: {
      header: "Reference / Note",
      value: (payment) =>
        [payment.reference, payment.note].filter((value) => value?.trim()).join(" · ") || "—",
      width: 36,
    },
  },
  {
    id: "collectedBy",
    label: "Collected by",
    column: {
      header: "Collected by",
      value: (payment) => payment.collectedByName || "Unavailable",
      width: 26,
    },
  },
];

const paymentMethodFilterOptions = [
  { value: "CASH", label: "Cash" },
  { value: "CARD", label: "Card" },
  { value: "UPI", label: "UPI" },
  { value: "BANK_TRANSFER", label: "Bank transfer" },
  { value: "CHEQUE", label: "Cheque" },
  { value: "ONLINE", label: "Online" },
] satisfies Array<{ value: PaymentMethod; label: string }>;

const paymentStatusFilterOptions = [
  { value: "SUCCESS", label: "Successful" },
  { value: "PARTIALLY_REFUNDED", label: "Partially refunded" },
  { value: "VOIDED", label: "Voided" },
  { value: "REFUNDED", label: "Refunded" },
] satisfies Array<{ value: FinancePayment["status"]; label: string }>;

const feeStatusFilterOptions = [
  { value: "OPEN", label: "Open" },
  { value: "PARTIALLY_PAID", label: "Partially paid" },
  { value: "PAID", label: "Paid" },
  { value: "CLOSED", label: "Closed" },
  { value: "CANCELLED", label: "Cancelled" },
] satisfies Array<{ value: FeeOrder["status"]; label: string }>;

const money = (minor: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(minor / 100);

const date = formatFinanceDate;

export function FinanceOperations({ mode }: { mode: Mode }) {
  return <FinanceOperationsContent key={mode} mode={mode} />;
}

function FinanceOperationsContent({ mode }: { mode: Mode }) {
  const { session } = useSession();
  const canReadStudentContact = hasSessionPermission(session, "academics.student.read");
  const canShareFeeReminders =
    canReadStudentContact &&
    (hasSessionPermission(session, "finance.fee-order.read") ||
      hasSessionPermission(session, "finance.payment.read") ||
      hasSessionPermission(session, "finance.payment.collect"));
  const canShareReceipts =
    canReadStudentContact && hasSessionPermission(session, "finance.receipt.read");
  const { selectedCampus } = useSelectedCampus();
  const { selectedAcademicYear } = useSelectedAcademicYear();
  const selectedCampusId = selectedCampus?.id;
  const selectedAcademicYearId = selectedAcademicYear?.id;
  const [orders, setOrders] = useState<FeeOrder[]>([]);
  const [payments, setPayments] = useState<FinancePayment[]>([]);
  const [classes, setClasses] = useState<AcademicClass[]>([]);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [total, setTotal] = useState(0);

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const loadRequestId = useRef(0);

  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [studentId, setStudentId] = useState(
    () => new URLSearchParams(window.location.search).get("studentId") ?? "",
  );
  const [paymentOrderId, setPaymentOrderId] = useState(
    () => new URLSearchParams(window.location.search).get("orderId") ?? "",
  );
  const [studentCampusId, setStudentCampusId] = useState(
    () => new URLSearchParams(window.location.search).get("campusId") ?? "",
  );
  const [studentAcademicYearId, setStudentAcademicYearId] = useState(
    () => new URLSearchParams(window.location.search).get("academicYearId") ?? "",
  );
  const [classId, setClassId] = useState("");
  const [paymentClassIds, setPaymentClassIds] = useState<string[]>([]);
  const [orderStatus, setOrderStatus] = useState<FeeOrder["status"] | "">("");
  const [sourceType, setSourceType] = useState<FeeOrder["sourceType"] | "">(() => {
    const value = new URLSearchParams(window.location.search).get("sourceType");
    return value === "ANNUAL" || value === "GENERAL" || value === "TRANSFER_ADJUSTMENT"
      ? value
      : "";
  });
  const [sourceId, setSourceId] = useState(
    () => new URLSearchParams(window.location.search).get("sourceId") ?? "",
  );
  const [paymentStatuses, setPaymentStatuses] = useState<FinancePayment["status"][]>([]);
  const [feeStatuses, setFeeStatuses] = useState<FeeOrder["status"][]>([]);
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>([]);
  const [paidFrom, setPaidFrom] = useState("");
  const [paidTo, setPaidTo] = useState("");
  const [paymentDatePreset, setPaymentDatePreset] = useState<PaymentDatePreset>("ALL");
  const [reportColumnsOpen, setReportColumnsOpen] = useState(false);
  const paymentReportColumnIds = paymentReportColumns.map((column) => column.id);
  const [selectedReportColumnIds, setSelectedReportColumnIds] = useState<PaymentReportColumnId[]>(
    () =>
      loadColumnPreference(
        "vebgenix.finance.payment-report.columns.v1",
        paymentReportColumnIds,
        paymentReportColumnIds,
      ),
  );
  const selectedPaymentReportColumns = useMemo(
    () => new Set(selectedReportColumnIds),
    [selectedReportColumnIds],
  );
  const [collectionTab, setCollectionTab] = useState<"collect" | "payments" | "references">(
    "collect",
  );
  const viewingPayments = mode === "collections" && collectionTab !== "collect";
  const viewingReferences = mode === "collections" && collectionTab === "references";
  const viewingReceipts = mode === "receipts" || viewingPayments;

  const [selectedOrders, setSelectedOrders] = useState<Map<string, FeeOrder>>(new Map());
  const [exportScope, setExportScope] = useState<"FILTERED" | "SELECTED">("FILTERED");
  const [exporting, setExporting] = useState(false);
  const financeColumns = viewingReceipts ? receiptColumns : orderColumns;
  const financeColumnPreferenceKey = `vebgenix.finance.${viewingReferences ? "receipts" : mode}.columns.v2`;
  const [columnsOpen, setColumnsOpen] = useState(false);
  const [selectedColumnIds, setSelectedColumnIds] = useState<FinanceColumnId[]>(() =>
    loadColumnPreference(
      financeColumnPreferenceKey,
      financeColumns.map((column) => column.id),
      financeColumns.map((column) => column.id),
      viewingReceipts ? ["receipt", "student", "reference"] : ["student", "class"],
    ),
  );
  const visibleColumnIds = useMemo(() => new Set(selectedColumnIds), [selectedColumnIds]);

  function switchCollectionTab(tab: "collect" | "payments" | "references") {
    loadRequestId.current += 1;
    const key = `vebgenix.finance.${tab === "collect" ? "collections" : "receipts"}.columns.v2`;
    setSelectedColumnIds(
      loadColumnPreference(
        key,
        (tab === "collect" ? orderColumns : receiptColumns).map((column) => column.id),
        (tab === "collect" ? orderColumns : receiptColumns).map((column) => column.id),
        tab === "collect" ? ["student", "class"] : ["receipt", "student", "reference"],
      ),
    );
    setCollectionTab(tab);
    setColumnsOpen(false);
    setPage(1);
    setOrders([]);
    setPayments([]);
    setTotal(0);
    setError(null);
    setLoading(true);
  }

  function changePaymentDatePreset(preset: PaymentDatePreset) {
    setPage(1);
    setPaymentDatePreset(preset);
    const range = paymentDateRangeForPreset(preset);
    setPaidFrom(range.from);
    setPaidTo(range.to);
  }

  function clearPaymentFilters() {
    setPage(1);
    setPaymentClassIds([]);
    setPaymentMethods([]);
    setPaymentStatuses([]);
    setFeeStatuses([]);
    setSearchInput("");
    setSearch("");
    changePaymentDatePreset("ALL");
  }

  const [selected, setSelected] = useState<FeeOrder | null>(null);
  const [historyStudent, setHistoryStudent] = useState<FeeOrder | null>(null);
  const [historyPayments, setHistoryPayments] = useState<FinancePayment[]>([]);
  const [historyTotal, setHistoryTotal] = useState(0);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [amount, setAmount] = useState("");
  const [amountNotice, setAmountNotice] = useState<string | null>(null);
  const [method, setMethod] = useState<PaymentMethod>("UPI");
  const [paymentDate, setPaymentDate] = useState(() => todayForPaymentInput());
  const [paymentTime, setPaymentTime] = useState(() => currentPaymentTimeInput());
  const [reference, setReference] = useState("");
  const [paymentNote, setPaymentNote] = useState("");
  const [adjustAllocation, setAdjustAllocation] = useState(false);
  const [manualAllocation, setManualAllocation] = useState<Record<string, string>>({});
  const [collectionRequestId, setCollectionRequestId] = useState("");
  const [razorpayConfig, setRazorpayConfig] = useState<RazorpayGatewayConfig | null>(null);
  const [razorpayCheckoutOpen, setRazorpayCheckoutOpen] = useState(false);

  const [receipt, setReceipt] = useState<FinanceReceipt | null>(null);
  const [receiptCopies, setReceiptCopies] = useState<ReceiptCopyMode>("student");
  const [receiptDownloadStage, setReceiptDownloadStage] = useState<ReceiptDownloadStage | null>(
    null,
  );
  const [shareTarget, setShareTarget] = useState<WhatsAppShareTarget | null>(null);
  const [shareRecipients, setShareRecipients] = useState<WhatsAppShareRecipient[]>([]);
  const [shareRecipientId, setShareRecipientId] = useState<WhatsAppShareRecipient["id"] | "">("");
  const [shareMessage, setShareMessage] = useState("");
  const [shareLoading, setShareLoading] = useState(false);
  const [sharePdfBusy, setSharePdfBusy] = useState(false);
  const [shareError, setShareError] = useState<string | null>(null);
  const [shareNotice, setShareNotice] = useState<string | null>(null);
  const [reviewPayment, setReviewPayment] = useState<FinancePayment | null>(null);
  const [adjustmentType, setAdjustmentType] = useState<FinancePaymentAdjustment["type"]>("VOID");
  const [adjustmentAmount, setAdjustmentAmount] = useState("");
  const [adjustmentReason, setAdjustmentReason] = useState("");

  const load = useCallback(async () => {
    const requestId = ++loadRequestId.current;
    const isCurrentRequest = () => requestId === loadRequestId.current;
    const campusId = studentCampusId || selectedCampusId;
    const academicYearId = studentAcademicYearId || selectedAcademicYearId;
    if (!campusId || !academicYearId) {
      if (isCurrentRequest()) {
        setOrders([]);
        setPayments([]);
        setTotal(0);
        setError(null);
        setLoading(false);
      }
      return;
    }
    setLoading(true);
    setError(null);
    try {
      if (mode === "receipts" || viewingPayments) {
        const result = await listFinancePaymentPage({
          campusId,
          academicYearId,
          ...(paymentClassIds.length ? { classIds: paymentClassIds } : {}),
          ...(feeStatuses.length ? { feeOrderStatuses: feeStatuses } : {}),
          ...(viewingReferences ? { hasReference: true } : {}),
          ...(search ? { search } : {}),
          ...(paymentStatuses.length ? { statuses: paymentStatuses } : {}),
          ...(paymentMethods.length ? { methods: paymentMethods } : {}),
          ...(paidFrom ? { paidFrom } : {}),
          ...(paidTo ? { paidTo } : {}),
          limit: pageSize,
          offset: (page - 1) * pageSize,
        });
        if (!isCurrentRequest()) return;
        setPayments(result.items);
        setTotal(result.total);
      } else {
        const result = await listFeeOrderPage({
          campusId,
          academicYearId,
          ...(classId ? { classId } : {}),
          ...(studentId ? { studentId } : {}),
          ...(orderStatus ? { status: orderStatus } : {}),
          ...(sourceType ? { sourceType } : {}),
          ...(sourceId ? { sourceId } : {}),
          ...(!orderStatus && mode === "outstanding" ? { payableOnly: true } : {}),
          ...(search ? { search } : {}),
          limit: pageSize,
          offset: (page - 1) * pageSize,
        });
        if (!isCurrentRequest()) return;
        setOrders(result.items);
        setTotal(result.total);
      }
    } catch (value) {
      if (!isCurrentRequest()) return;
      setError(value instanceof Error ? value.message : "Unable to load financial records");
    } finally {
      if (isCurrentRequest()) setLoading(false);
    }
  }, [
    classId,
    paymentClassIds,
    paymentStatuses,
    feeStatuses,
    paymentMethods,
    studentId,
    studentCampusId,
    studentAcademicYearId,
    mode,
    viewingPayments,
    viewingReferences,
    orderStatus,
    sourceType,
    sourceId,
    page,
    pageSize,
    paidFrom,
    paidTo,
    search,
    selectedAcademicYearId,
    selectedCampusId,
  ]);

  useEffect(() => {
    void load();
    return () => {
      loadRequestId.current += 1;
    };
  }, [load]);

  useEffect(() => {
    if (!paymentOrderId || loading) return;
    const order = orders.find((item) => item.id === paymentOrderId);
    if (!order) return;
    beginCollection(order);
    setPaymentOrderId("");
    const params = new URLSearchParams(window.location.search);
    params.delete("orderId");
    const query = params.toString();
    window.history.replaceState({}, "", `${window.location.pathname}${query ? `?${query}` : ""}`);
  }, [loading, orders, paymentOrderId]);

  useEffect(() => {
    if (mode !== "collections" || collectionTab !== "collect") {
      setRazorpayConfig(null);
      return;
    }
    void getRazorpayGatewayConfig()
      .then(setRazorpayConfig)
      .catch(() => setRazorpayConfig(null));
  }, [collectionTab, mode]);

  useEffect(() => {
    if (!selectedCampusId || mode !== "collections") {
      setClasses([]);
      return;
    }
    void listClasses(selectedCampusId).then((rows) =>
      setClasses(rows.filter((item) => item.status === "ACTIVE")),
    );
  }, [mode, selectedCampusId]);

  useEffect(() => {
    setClassId("");
    setPaymentClassIds([]);
    setPaymentStatuses([]);
    setFeeStatuses([]);
    setPaymentMethods([]);
    setPage(1);
  }, [selectedCampusId]);

  useEffect(() => {
    setSelectedOrders(new Map());
  }, [
    classId,
    mode,
    orderStatus,
    sourceType,
    sourceId,
    paidFrom,
    paidTo,
    paymentClassIds,
    paymentMethods,
    paymentStatuses,
    feeStatuses,
    search,
    selectedAcademicYear?.id,
    selectedCampus?.id,
  ]);

  useEffect(() => {
    saveColumnPreference(financeColumnPreferenceKey, selectedColumnIds);
  }, [financeColumnPreferenceKey, selectedColumnIds]);

  useEffect(() => {
    saveColumnPreference("vebgenix.finance.payment-report.columns.v1", selectedReportColumnIds);
  }, [selectedReportColumnIds]);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      const nextSearch = searchInput.trim();
      if (nextSearch !== search) {
        setPage(1);
        setSearch(nextSearch);
      }
    }, 300);
    return () => window.clearTimeout(timeout);
  }, [search, searchInput]);

  const classNameById = useMemo(
    () => new Map(classes.map((item) => [item.id, item.name])),
    [classes],
  );

  const outstandingOrders = useMemo(
    () =>
      orders.filter(
        (item) => item.balanceMinor > 0 && item.status !== "CANCELLED" && item.status !== "CLOSED",
      ),
    [orders],
  );

  const totalOutstanding = outstandingOrders.reduce((sum, item) => sum + item.balanceMinor, 0);

  async function getFilteredFeeOrders(): Promise<FeeOrder[]> {
    if (!selectedCampus || !selectedAcademicYear) return [];
    const all: FeeOrder[] = [];
    for (let offset = 0; ; offset += 100) {
      const batch = await listFeeOrderPage({
        campusId: selectedCampus.id,
        academicYearId: selectedAcademicYear.id,
        ...(classId ? { classId } : {}),
        ...(orderStatus ? { status: orderStatus } : {}),
        ...(sourceType ? { sourceType } : {}),
        ...(sourceId ? { sourceId } : {}),
        ...(!orderStatus && mode === "outstanding" ? { payableOnly: true } : {}),
        ...(search ? { search } : {}),
        limit: 100,
        offset,
      });
      all.push(
        ...batch.items.filter(
          (item) =>
            mode === "collections" ||
            (item.balanceMinor > 0 && item.status !== "CANCELLED" && item.status !== "CLOSED"),
        ),
      );
      if (batch.items.length < 100 || offset + batch.items.length >= batch.total) return all;
    }
  }

  async function getFilteredPaymentsForReport(): Promise<FinancePayment[]> {
    if (!selectedCampus || !selectedAcademicYear) return [];
    if (paidFrom && paidTo && paidFrom > paidTo)
      throw new Error("The payment date range is invalid. Check the start and end dates.");
    const all: FinancePayment[] = [];
    let offset = 0;
    let totalCount = Number.POSITIVE_INFINITY;
    while (offset < totalCount) {
      const pageResult = await listFinancePaymentPage(
        {
          campusId: selectedCampus.id,
          academicYearId: selectedAcademicYear.id,
          ...(paymentClassIds.length ? { classIds: paymentClassIds } : {}),
          ...(feeStatuses.length ? { feeOrderStatuses: feeStatuses } : {}),
          ...(viewingReferences ? { hasReference: true } : {}),
          ...(search ? { search } : {}),
          ...(paymentStatuses.length ? { statuses: paymentStatuses } : {}),
          ...(paymentMethods.length ? { methods: paymentMethods } : {}),
          ...(paidFrom ? { paidFrom } : {}),
          ...(paidTo ? { paidTo } : {}),
          includeReportDetails: true,
          limit: 200,
          offset,
        },
        { cacheTimeMs: 0 },
      );
      all.push(...pageResult.items);
      totalCount = pageResult.total;
      offset += pageResult.items.length;
      if (!pageResult.items.length) break;
    }
    return all;
  }

  async function exportPaymentReport() {
    setExporting(true);
    setError(null);
    try {
      const rows = await getFilteredPaymentsForReport();
      if (!rows.length) throw new Error("No payments match the selected report filters.");
      const columns = paymentReportColumns
        .filter((column) => selectedPaymentReportColumns.has(column.id))
        .map((column) => column.column);
      if (!columns.length) throw new Error("Select at least one report column to export.");
      await exportRowsToExcel("fee-payment-report", "Payments", columns, rows);
    } catch (value) {
      setError(value instanceof Error ? value.message : "Unable to export payment report");
    } finally {
      setExporting(false);
    }
  }

  async function exportFeeOrders(format: "XLSX" | "PDF") {
    setExporting(true);
    setError(null);
    try {
      const rows =
        exportScope === "SELECTED" ? [...selectedOrders.values()] : await getFilteredFeeOrders();
      if (!rows.length) throw new Error("No fee records are available to export");
      const columns = (
        [
          {
            id: "student",
            header: "Student",
            value: (row: FeeOrder) => row.studentName,
            width: 24,
          },
          {
            id: "class",
            header: "Class",
            value: (row: FeeOrder) => classNameById.get(row.classId) ?? "—",
            width: 15,
          },
          {
            id: "total",
            header: "Total",
            value: (row: FeeOrder) => row.totalMinor / 100,
            width: 14,
          },
          { id: "paid", header: "Paid", value: (row: FeeOrder) => row.paidMinor / 100, width: 14 },
          {
            id: "balance",
            header: "Balance",
            value: (row: FeeOrder) => row.balanceMinor / 100,
            width: 14,
          },
          { id: "status", header: "Status", value: (row: FeeOrder) => row.status, width: 16 },
        ] satisfies Array<ExportColumn<FeeOrder> & { id: OrderColumnId }>
      ).filter((column) => visibleColumnIds.has(column.id));
      const suffix = exportScope === "SELECTED" ? "selected" : "filtered";
      if (format === "XLSX")
        await exportRowsToExcel(`fee-records-${suffix}`, "Fee Records", columns, rows);
      else await exportRowsToPdf(`fee-records-${suffix}`, "Student Fee Records", columns, rows);
    } catch (value) {
      setError(value instanceof Error ? value.message : "Unable to export fee records");
    } finally {
      setExporting(false);
    }
  }

  function toggleOrder(order: FeeOrder) {
    setSelectedOrders((current) => {
      const next = new Map(current);
      if (next.has(order.id)) next.delete(order.id);
      else next.set(order.id, order);
      return next;
    });
  }

  function beginCollection(order: FeeOrder) {
    setSelected(order);
    setReference("");
    setPaymentDate(todayForPaymentInput());
    setPaymentTime(currentPaymentTimeInput());
    setPaymentNote("");
    setAdjustAllocation(false);
    setManualAllocation({});
    setCollectionRequestId(crypto.randomUUID());
    setError(null);
    setAmountNotice(null);
    setAmount((order.balanceMinor / 100).toFixed(2));
  }

  async function openPaymentHistory(order: FeeOrder) {
    setHistoryStudent(order);
    setHistoryPayments([]);
    setHistoryTotal(0);
    setHistoryError(null);
    setHistoryLoading(true);
    try {
      const result = await listFinancePaymentPage(
        {
          campusId: order.campusId,
          academicYearId: order.academicYearId,
          studentId: order.studentId,
          limit: 5,
          offset: 0,
        },
        { cacheTimeMs: 0 },
      );
      setHistoryPayments(result.items);
      setHistoryTotal(result.total);
    } catch (value) {
      setHistoryError(
        value instanceof Error ? value.message : "Payment history could not be loaded",
      );
    } finally {
      setHistoryLoading(false);
    }
  }

  async function collect(event: FormEvent) {
    event.preventDefault();
    if (!selected) return;
    const minor = Math.round(Number(amount) * 100);
    if (
      !isPaymentAmountAllowed(
        amount,
        selected.balanceMinor,
        selected.collectionPolicy === "FULL_ONLY",
      )
    ) {
      setAmountNotice(
        selected.collectionPolicy === "FULL_ONLY"
          ? `This fee order requires the full outstanding balance of ${money(selected.balanceMinor)}.`
          : `Enter an amount between ${money(1)} and ${money(selected.balanceMinor)}.`,
      );
      return;
    }
    const chargeAllocations = adjustAllocation
      ? selected.charges
          .map((charge) => ({
            chargeId: charge.id,
            amountMinor: Math.round(Number(manualAllocation[charge.id] ?? "0") * 100),
          }))
          .filter((allocation) => allocation.amountMinor > 0)
      : undefined;
    if (
      chargeAllocations &&
      chargeAllocations.reduce((sum, allocation) => sum + allocation.amountMinor, 0) !== minor
    ) {
      setError("Adjusted allocation must equal the amount received");
      return;
    }
    if (
      chargeAllocations?.some((allocation) => {
        const charge = selected.charges.find((item) => item.id === allocation.chargeId);
        return !charge || allocation.amountMinor > charge.balanceMinor;
      })
    ) {
      setError("Adjusted allocation cannot exceed a fee-head balance");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const allocations = [
        {
          feeOrderId: selected.id,
          amountMinor: minor,
          ...(chargeAllocations ? { chargeAllocations } : {}),
        },
      ];
      const payload =
        method === "ONLINE"
          ? await (async () => {
              const order = await createRazorpayOrder({
                studentId: selected.studentId,
                allocations,
                note: paymentNote.trim(),
                idempotencyKey: collectionRequestId,
              });
              let response;
              try {
                setRazorpayCheckoutOpen(true);
                response = await openRazorpayCheckout(
                  order,
                  `${selected.orderNumber} · ${selected.structureName}`,
                );
              } catch (checkoutError) {
                if (checkoutError instanceof RazorpayCheckoutError) {
                  const details = checkoutError.details;
                  try {
                    await recordRazorpayCheckoutOutcome({
                      gatewayOrderId: order.gatewayOrderId,
                      clientAttemptId: crypto.randomUUID(),
                      status: details.status,
                      errorDescription: checkoutError.message,
                      ...(details.gatewayPaymentId
                        ? { gatewayPaymentId: details.gatewayPaymentId }
                        : {}),
                      ...(details.errorCode ? { errorCode: details.errorCode } : {}),
                      ...(details.errorSource ? { errorSource: details.errorSource } : {}),
                      ...(details.errorStep ? { errorStep: details.errorStep } : {}),
                      ...(details.errorReason ? { errorReason: details.errorReason } : {}),
                    });
                  } catch {
                    // Webhook failure tracking remains authoritative when client reporting is unavailable.
                  }
                  // A terminal gateway result cannot be retried with the same order. Give the next
                  // checkout submission a fresh idempotency key while keeping the form open.
                  setCollectionRequestId(crypto.randomUUID());
                }
                throw checkoutError;
              }
              return verifyRazorpayPayment({
                gatewayOrderId: response.razorpay_order_id,
                gatewayPaymentId: response.razorpay_payment_id,
                signature: response.razorpay_signature,
              });
            })()
          : await collectFinancePayment({
              studentId: selected.studentId,
              method,
              paidAt: paymentDateToIso(paymentDate, paymentTime),
              reference: reference.trim(),
              note: paymentNote.trim(),
              allocations,
              idempotencyKey: collectionRequestId,
            });
      setSelected(null);
      setCollectionRequestId("");
      const [, receiptDetails] = await Promise.all([load(), getFinanceReceipt(payload.id)]);
      setReceipt(receiptDetails);
    } catch (value) {
      setError(
        value instanceof Error ? value.message : "Payment collection could not be completed",
      );
    } finally {
      setRazorpayCheckoutOpen(false);
      setBusy(false);
    }
  }

  async function openReceipt(id: string) {
    setError(null);
    try {
      setReceipt(await getFinanceReceipt(id));
    } catch (value) {
      setError(value instanceof Error ? value.message : "Receipt document could not be retrieved");
    }
  }

  function messageForRecipient(target: WhatsAppShareTarget, recipientName: string): string {
    if (target.kind === "reminder") {
      return buildFeeReminderMessage({
        recipientName,
        studentName: target.order.studentName,
        campusName: target.campusName,
        feeName: target.order.structureName,
        className: target.className,
        orderNumber: target.order.orderNumber,
        totalMinor: target.order.totalMinor,
        paidMinor: target.order.paidMinor,
        balanceMinor: target.order.balanceMinor,
      });
    }
    return buildPaymentReceiptMessage({
      recipientName,
      studentName: target.payment.studentName,
      campusName: target.campusName,
      receiptNumber: target.payment.receiptNumber,
      amountMinor: target.payment.amountMinor,
      paidDate: date(target.payment.paidAt),
      method: target.payment.method.replaceAll("_", " "),
    });
  }

  function studentShareRecipients(student: StudentContact): WhatsAppShareRecipient[] {
    const recipients: WhatsAppShareRecipient[] = [];
    const studentPhone = normalizeWhatsAppPhone(student.phone);
    const guardianPhone = normalizeWhatsAppPhone(student.guardian?.phone);
    if (studentPhone) {
      recipients.push({
        id: "student",
        label: `Student · ${student.name}`,
        name: student.name,
        phone: studentPhone,
      });
    }
    if (guardianPhone) {
      const guardianName = student.guardian?.name?.trim() || "Parent / guardian";
      const relation = student.guardian?.relation?.trim();
      recipients.push({
        id: "guardian",
        label: `${relation ? `${relation} · ` : "Guardian · "}${guardianName}`,
        name: guardianName,
        phone: guardianPhone,
      });
    }
    return recipients;
  }

  async function prepareWhatsAppShare(target: WhatsAppShareTarget) {
    setShareTarget(target);
    setShareRecipients([]);
    setShareRecipientId("");
    setShareMessage("");
    setShareError(null);
    setShareNotice(null);
    setShareLoading(true);
    try {
      const student = await getStudentContact(
        target.kind === "reminder" ? target.order.studentId : target.payment.studentId,
      );
      const recipients = studentShareRecipients(student);
      setShareRecipients(recipients);
      const preferredRecipient =
        recipients.find((recipient) => recipient.id === "student") ?? recipients[0];
      if (preferredRecipient) {
        setShareRecipientId(preferredRecipient.id);
        setShareMessage(messageForRecipient(target, preferredRecipient.name));
      } else {
        setShareMessage(messageForRecipient(target, "Parent / Student"));
      }
    } catch (cause) {
      setShareError(
        cause instanceof Error
          ? cause.message
          : "Student contact details could not be loaded. Check student access and try again.",
      );
    } finally {
      setShareLoading(false);
    }
  }

  function selectShareRecipient(id: WhatsAppShareRecipient["id"]) {
    if (!shareTarget) return;
    const recipient = shareRecipients.find((item) => item.id === id);
    if (!recipient) return;
    setShareRecipientId(id);
    setShareMessage(messageForRecipient(shareTarget, recipient.name));
    setShareNotice(null);
  }

  function openWhatsAppChat() {
    const recipient = shareRecipients.find((item) => item.id === shareRecipientId);
    if (!recipient) return;
    window.open(buildWhatsAppUrl(recipient.phone, shareMessage), "_blank", "noopener,noreferrer");
    setShareNotice(
      "WhatsApp opened with the message prepared. Review it and tap Send there; delivery is not confirmed by the ERP.",
    );
  }

  async function shareReceiptPdf() {
    if (shareTarget?.kind !== "receipt") return;
    setSharePdfBusy(true);
    setShareError(null);
    setShareNotice(null);
    try {
      const { blob, fileName } = await getReceiptPdfFile(
        shareTarget.payment.id,
        "student-full-page",
      );
      const file = new File([blob], fileName, { type: "application/pdf" });
      const shareData: ShareData = {
        files: [file],
        title: `Receipt ${shareTarget.payment.receiptNumber}`,
        text: shareMessage,
      };
      if (typeof navigator.share === "function" && navigator.canShare?.(shareData)) {
        try {
          await navigator.share(shareData);
          setShareNotice(
            "The device share sheet closed. Confirm the recipient and send in the selected app; delivery is not confirmed by the ERP.",
          );
        } catch (cause) {
          if (cause instanceof Error && cause.name === "AbortError") {
            setShareNotice("Receipt sharing was cancelled.");
          } else {
            saveReceiptPdf(blob, fileName);
            setShareNotice(
              "The device share sheet could not open. Receipt PDF downloaded; attach it in WhatsApp before sending.",
            );
          }
        }
      } else {
        saveReceiptPdf(blob, fileName);
        setShareNotice(
          "Receipt PDF downloaded. Open the WhatsApp chat and attach the PDF before sending.",
        );
      }
    } catch (cause) {
      setShareError(
        cause instanceof Error ? cause.message : "Receipt PDF could not be prepared for sharing.",
      );
    } finally {
      setSharePdfBusy(false);
    }
  }

  function closeWhatsAppShare() {
    setShareTarget(null);
    setShareRecipients([]);
    setShareRecipientId("");
    setShareMessage("");
    setShareError(null);
    setShareNotice(null);
  }

  function beginReview(payment: FinancePayment) {
    setReviewPayment(payment);
    setAdjustmentType("VOID");
    setAdjustmentAmount(((payment.amountMinor - payment.reversedMinor) / 100).toFixed(2));
    setAdjustmentReason("");
    setError(null);
  }

  const refundableMinor = reviewPayment
    ? reviewPayment.amountMinor - reviewPayment.reversedMinor
    : 0;

  async function submitAdjustment(event: FormEvent) {
    event.preventDefault();
    if (!reviewPayment) return;
    const parsed = Math.round(Number(adjustmentAmount) * 100);
    if (
      adjustmentType === "REFUND" &&
      (!Number.isSafeInteger(parsed) || parsed <= 0 || parsed > refundableMinor)
    ) {
      setError(`Refund amount must be between ${money(1)} and ${money(refundableMinor)}`);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await createFinancePaymentAdjustment({
        paymentId: reviewPayment.id,
        type: adjustmentType,
        reason: adjustmentReason.trim(),
        idempotencyKey: crypto.randomUUID(),
        ...(adjustmentType === "REFUND" ? { amountMinor: parsed } : {}),
      });
      setReviewPayment(null);
      await load();
    } catch (value) {
      setError(
        value instanceof Error ? value.message : "Payment adjustment could not be completed",
      );
    } finally {
      setBusy(false);
    }
  }

  const reviewLedgerReady =
    reviewPayment?.allocations.every((allocation) => allocation.chargeAllocations.length > 0) ??
    false;

  const parsedCollectionMinor = Math.round(Number(amount || "0") * 100);
  const collectionAmountAllowed = selected
    ? isPaymentAmountAllowed(
        amount,
        selected.balanceMinor,
        selected.collectionPolicy === "FULL_ONLY",
      )
    : false;
  const automaticAllocationPreview = useMemo(() => {
    if (!selected || !Number.isSafeInteger(parsedCollectionMinor)) return [];
    let remaining = Math.max(0, parsedCollectionMinor);
    return [...selected.charges]
      .sort((a, b) => a.sequence - b.sequence)
      .map((charge) => {
        const paidNowMinor = Math.min(charge.balanceMinor, remaining);
        remaining -= paidNowMinor;
        return { ...charge, paidNowMinor };
      });
  }, [parsedCollectionMinor, selected]);
  const allocationPreview = useMemo(
    () =>
      adjustAllocation && selected
        ? [...selected.charges]
            .sort((a, b) => a.sequence - b.sequence)
            .map((charge) => ({
              ...charge,
              paidNowMinor: Math.round(Number(manualAllocation[charge.id] ?? "0") * 100),
            }))
        : automaticAllocationPreview,
    [adjustAllocation, automaticAllocationPreview, manualAllocation, selected],
  );
  const previewAllocatedMinor = allocationPreview.reduce(
    (sum, charge) => sum + Math.max(0, charge.paidNowMinor),
    0,
  );

  if (!selectedCampus) {
    return (
      <EmptyState
        title="Select an operating campus"
        description="Finance records are always campus scoped."
      />
    );
  }
  if (!selectedAcademicYear) {
    return (
      <EmptyState
        title="Select an academic year"
        description="Finance records are always academic-year scoped."
      />
    );
  }

  return (
    <section className="space-y-5">
      {/* Header */}
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            {mode === "collections"
              ? "Fee collection"
              : mode === "outstanding"
                ? "Outstanding fees"
                : "Receipts"}
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            {selectedCampus.name} · {selectedAcademicYear.name}
          </p>
          {mode === "collections" ? (
            <div
              className="mt-3 inline-flex rounded-lg border border-slate-200 bg-slate-50 p-1"
              role="tablist"
              aria-label="Fee collection views"
            >
              <button
                type="button"
                role="tab"
                aria-selected={collectionTab === "collect"}
                onClick={() => switchCollectionTab("collect")}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold ${collectionTab === "collect" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800"}`}
              >
                Collect fees
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={collectionTab === "payments"}
                onClick={() => switchCollectionTab("payments")}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold ${collectionTab === "payments" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800"}`}
              >
                Payment history
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={viewingReferences}
                onClick={() => switchCollectionTab("references")}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold ${viewingReferences ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800"}`}
              >
                References
              </button>
            </div>
          ) : null}
          {mode === "collections" && sourceId ? (
            <button
              type="button"
              className="mt-2 text-xs font-semibold text-accent-700 underline"
              onClick={() => {
                setPage(1);
                setSourceId("");
                const params = new URLSearchParams(window.location.search);
                params.delete("sourceId");
                const query = params.toString();
                window.history.replaceState(
                  {},
                  "",
                  `${window.location.pathname}${query ? `?${query}` : ""}`,
                );
              }}
            >
              Showing one additional fee assignment · Clear
            </button>
          ) : null}
          {mode === "collections" && studentId ? (
            <button
              type="button"
              className="mt-2 text-xs font-semibold text-accent-700 underline"
              onClick={() => {
                setPage(1);
                setStudentId("");
                setStudentCampusId("");
                setStudentAcademicYearId("");
                const params = new URLSearchParams(window.location.search);
                params.delete("studentId");
                params.delete("campusId");
                params.delete("academicYearId");
                params.delete("orderId");
                const query = params.toString();
                window.history.replaceState(
                  {},
                  "",
                  `${window.location.pathname}${query ? `?${query}` : ""}`,
                );
              }}
            >
              Showing this student’s fee orders · Clear
            </button>
          ) : null}
        </div>
        {mode !== "receipts" && !viewingReceipts && (
          <div className="flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700">
            <WalletCards size={14} className="text-slate-400" />
            <span>{money(totalOutstanding)} outstanding on this page</span>
          </div>
        )}
      </header>

      {viewingReceipts ? (
        <section
          aria-label="Payment filters"
          className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Payment filters</h3>
              <p className="mt-0.5 text-xs text-slate-500">
                Choose one or more classes, methods, or statuses, then apply your choices.
              </p>
            </div>
            {paymentClassIds.length ||
            paymentMethods.length ||
            paymentStatuses.length ||
            feeStatuses.length ||
            paymentDatePreset !== "ALL" ||
            search ||
            searchInput.trim() ? (
              <button
                type="button"
                onClick={clearPaymentFilters}
                className="rounded-md px-2.5 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-50"
              >
                Clear filters
              </button>
            ) : null}
          </div>
          <div
            className={`grid grid-cols-1 items-end gap-3 sm:grid-cols-2 ${mode === "collections" ? "xl:grid-cols-6" : "xl:grid-cols-5"}`}
          >
            {mode === "collections" ? (
              <MultiSelectFilter
                label="Class"
                ariaLabel="Filter payment classes"
                allLabel="All classes"
                options={classes.map((item) => ({ value: item.id, label: item.name }))}
                value={paymentClassIds}
                onChange={(next) => {
                  setPage(1);
                  setPaymentClassIds(next);
                }}
              />
            ) : null}
            <MultiSelectFilter
              label="Payment method"
              ariaLabel="Filter payment methods"
              allLabel="All methods"
              options={paymentMethodFilterOptions}
              value={paymentMethods}
              onChange={(next) => {
                setPage(1);
                setPaymentMethods(next as PaymentMethod[]);
              }}
            />
            <MultiSelectFilter
              label="Payment status"
              ariaLabel="Filter payment statuses"
              allLabel="All payment statuses"
              options={paymentStatusFilterOptions}
              value={paymentStatuses}
              onChange={(next) => {
                setPage(1);
                setPaymentStatuses(next as FinancePayment["status"][]);
              }}
            />
            <MultiSelectFilter
              label="Fee status"
              ariaLabel="Filter fee statuses"
              allLabel="All fee statuses"
              options={feeStatusFilterOptions}
              value={feeStatuses}
              onChange={(next) => {
                setPage(1);
                setFeeStatuses(next as FeeOrder["status"][]);
              }}
            />
            <label className="min-w-0 space-y-1.5 xl:col-span-2">
              <span className="block text-[11px] font-semibold text-slate-600">Payment date</span>
              <ModernSelect
                aria-label="Payment date range"
                value={paymentDatePreset}
                onValueChange={(value) => changePaymentDatePreset(value as PaymentDatePreset)}
                options={[
                  { value: "ALL", label: "All dates" },
                  { value: "TODAY", label: "Today" },
                  { value: "THIS_MONTH", label: "This month" },
                  { value: "LAST_MONTH", label: "Last month" },
                  { value: "CUSTOM", label: "Custom range" },
                ]}
                className="h-10 rounded-lg text-sm"
              />
            </label>
          </div>
          {paymentDatePreset === "CUSTOM" ? (
            <div
              className={`mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 ${mode === "collections" ? "xl:grid-cols-6" : "xl:grid-cols-5"}`}
            >
              <label
                className={`space-y-1.5 sm:col-start-1 ${mode === "collections" ? "xl:col-start-5" : "xl:col-start-4"}`}
              >
                <span className="block text-[11px] font-semibold text-slate-600">From date</span>
                <DateInput
                  aria-label="Payment date from"
                  value={paidFrom}
                  onChange={(value) => {
                    setPage(1);
                    setPaidFrom(value);
                  }}
                  className="h-10 w-full rounded-lg"
                />
              </label>
              <label className="space-y-1.5">
                <span className="block text-[11px] font-semibold text-slate-600">To date</span>
                <DateInput
                  aria-label="Payment date to"
                  value={paidTo}
                  onChange={(value) => {
                    setPage(1);
                    setPaidTo(value);
                  }}
                  className="h-10 w-full rounded-lg"
                />
              </label>
            </div>
          ) : null}
        </section>
      ) : null}

      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search
            size={15}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
          />
          <Input
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder={
              viewingReceipts
                ? viewingReferences
                  ? "Search receipt, student or note"
                  : "Search receipt or student"
                : "Search student, registration or order"
            }
            className="pl-9"
          />
        </div>
        {!viewingReceipts && (
          <>
            <select
              aria-label="Filter class"
              value={classId}
              onChange={(event) => {
                setPage(1);
                setClassId(event.target.value);
              }}
              className="h-9 rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-700 shadow-sm focus:outline-none focus:ring-2 focus:ring-accent-600"
            >
              <option value="">All classes</option>
              {classes.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter fee type"
              value={sourceType}
              onChange={(event) => {
                setPage(1);
                setSourceType(event.target.value as FeeOrder["sourceType"] | "");
              }}
              className="h-9 rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-700 shadow-sm focus:outline-none focus:ring-2 focus:ring-accent-600"
            >
              <option value="">All fee types</option>
              <option value="ANNUAL">Annual fees</option>
              <option value="GENERAL">Additional fees</option>
              <option value="TRANSFER_ADJUSTMENT">Transfer adjustments</option>
            </select>
            <select
              aria-label="Filter order status"
              value={orderStatus}
              onChange={(event) => {
                setPage(1);
                setOrderStatus(event.target.value as FeeOrder["status"] | "");
              }}
              className="h-9 rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-700 shadow-sm focus:outline-none focus:ring-2 focus:ring-accent-600"
            >
              <option value="">{mode === "collections" ? "All fee orders" : "Outstanding"}</option>
              <option value="OPEN">Open</option>
              <option value="PARTIALLY_PAID">Partially paid</option>
              {mode === "collections" ? (
                <>
                  <option value="PAID">Paid</option>
                  <option value="CLOSED">Closed</option>
                  <option value="CANCELLED">Cancelled</option>
                </>
              ) : null}
            </select>
          </>
        )}
        {viewingReceipts ? (
          <>
            <Button
              variant="outline"
              size="sm"
              aria-expanded={reportColumnsOpen}
              onClick={() => setReportColumnsOpen((current) => !current)}
            >
              <Columns3 size={15} /> Report columns ({selectedReportColumnIds.length})
            </Button>
            <Button size="sm" disabled={exporting} onClick={() => void exportPaymentReport()}>
              {exporting ? (
                <LoaderCircle size={15} className="animate-spin" />
              ) : (
                <FileSpreadsheet size={15} />
              )}
              {exporting ? "Preparing report…" : "Excel report"}
            </Button>
          </>
        ) : null}
        <Button size="sm" onClick={() => void load()}>
          Search
        </Button>
        {!viewingReceipts && (
          <>
            <select
              aria-label="Export selection"
              value={exportScope}
              onChange={(event) => setExportScope(event.target.value as "FILTERED" | "SELECTED")}
              className="h-9 rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-700 shadow-sm focus:outline-none focus:ring-2 focus:ring-accent-600"
            >
              <option value="FILTERED">Filtered results</option>
              <option value="SELECTED" disabled={!selectedOrders.size}>
                Selected ({selectedOrders.size})
              </option>
            </select>
            <Button
              variant="outline"
              size="icon-sm"
              title="Download Excel"
              disabled={exporting || (exportScope === "SELECTED" && !selectedOrders.size)}
              onClick={() => void exportFeeOrders("XLSX")}
            >
              <FileSpreadsheet size={16} />
            </Button>
            <Button
              variant="outline"
              size="icon-sm"
              title="Download PDF"
              disabled={exporting || (exportScope === "SELECTED" && !selectedOrders.size)}
              onClick={() => void exportFeeOrders("PDF")}
            >
              <FileText size={16} />
            </Button>
          </>
        )}
        <Button
          variant="outline"
          size="sm"
          aria-expanded={columnsOpen}
          onClick={() => setColumnsOpen((current) => !current)}
        >
          <Columns3 size={15} /> Columns ({selectedColumnIds.length})
        </Button>
      </div>

      {columnsOpen && (
        <div
          className="border-y border-slate-200 bg-white px-4 py-3"
          aria-label="Finance table columns"
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-bold text-slate-800">Visible finance columns</p>
              <p className="text-[11px] text-slate-500">
                Selections are retained for this finance page after refresh.
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setSelectedColumnIds(financeColumns.map((column) => column.id))}
            >
              Select all
            </Button>
          </div>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
            {financeColumns.map((column) => (
              <label
                key={column.id}
                className="flex cursor-pointer items-center gap-2 rounded border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <input
                  type="checkbox"
                  checked={visibleColumnIds.has(column.id)}
                  onChange={() =>
                    setSelectedColumnIds((current) => {
                      if (current.includes(column.id) && current.length === 1) return current;
                      return current.includes(column.id)
                        ? current.filter((item) => item !== column.id)
                        : [...current, column.id];
                    })
                  }
                  className="h-4 w-4 rounded border-slate-300"
                />
                {column.label}
              </label>
            ))}
          </div>
        </div>
      )}

      {viewingReceipts && reportColumnsOpen ? (
        <div
          className="border-y border-slate-200 bg-white px-4 py-3"
          aria-label="Payment report columns"
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-bold text-slate-800">Excel report columns</p>
              <p className="text-[11px] text-slate-500">
                Choose the payment details to include. The workbook will include Excel column
                filters.
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setSelectedReportColumnIds(paymentReportColumnIds)}
            >
              Select all
            </Button>
          </div>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {paymentReportColumns.map((column) => (
              <label
                key={column.id}
                className="flex cursor-pointer items-center gap-2 rounded border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <input
                  type="checkbox"
                  checked={selectedPaymentReportColumns.has(column.id)}
                  onChange={() =>
                    setSelectedReportColumnIds((current) =>
                      current.includes(column.id)
                        ? current.length === 1
                          ? current
                          : current.filter((item) => item !== column.id)
                        : [...current, column.id],
                    )
                  }
                  className="h-4 w-4 rounded border-slate-300"
                />
                {column.label}
              </label>
            ))}
          </div>
        </div>
      ) : null}

      {error ? (
        <ErrorState message={error} retry={() => void load()} />
      ) : loading ? (
        <LoadingState label={viewingReceipts ? "Loading receipts" : "Loading student fee orders"} />
      ) : viewingReceipts ? (
        <ReceiptTable
          payments={payments}
          visibleColumns={visibleColumnIds}
          openReceipt={openReceipt}
          reviewPayment={beginReview}
          {...(canShareReceipts
            ? {
                shareReceipt: (payment: FinancePayment) => {
                  void prepareWhatsAppShare({
                    kind: "receipt",
                    payment,
                    campusName: selectedCampus?.name ?? "Institution",
                  });
                },
              }
            : {})}
          referencesOnly={viewingReferences}
        />
      ) : (
        <OrderTable
          orders={mode === "collections" ? orders : outstandingOrders}
          classes={classNameById}
          selected={selectedOrders}
          toggleOrder={toggleOrder}
          setSelected={setSelectedOrders}
          visibleColumns={visibleColumnIds}
          {...(mode === "collections" ? { collect: beginCollection } : {})}
          {...(mode === "collections" ? { viewHistory: openPaymentHistory } : {})}
          {...(canShareFeeReminders
            ? {
                shareReminder: (order: FeeOrder) => {
                  void prepareWhatsAppShare({
                    kind: "reminder",
                    order,
                    className: classNameById.get(order.classId) ?? "Class not recorded",
                    campusName: selectedCampus?.name ?? "Institution",
                  });
                },
              }
            : {})}
          emptyTitle={mode === "collections" ? "No fee orders found" : "No outstanding fee orders"}
        />
      )}
      {!loading && !error ? (
        <ServerPagination
          page={page}
          pageSize={pageSize}
          total={total}
          onPageChange={setPage}
          onPageSizeChange={(value) => {
            setPageSize(value);
            setPage(1);
          }}
        />
      ) : null}

      {/* Collect Payment Modal */}
      <Modal
        open={Boolean(selected) && !razorpayCheckoutOpen}
        title="Collect payment"
        {...(selected
          ? {
              description: `${selected.studentName} · ${selected.registrationNumber}`,
            }
          : {})}
        onClose={() => {
          if (!busy) {
            setSelected(null);
            setCollectionRequestId("");
            setAmountNotice(null);
          }
        }}
      >
        <form onSubmit={(event) => void collect(event)} className="space-y-4">
          <div className="grid grid-cols-3 gap-3 border-y border-slate-200 py-4 text-sm">
            <div>
              <span className="block text-xs text-slate-500">Order total</span>
              <strong className="text-slate-900">{money(selected?.totalMinor ?? 0)}</strong>
            </div>
            <div>
              <span className="block text-xs text-slate-500">Total paid</span>
              <strong className="text-slate-900">{money(selected?.paidMinor ?? 0)}</strong>
            </div>
            <div>
              <span className="block text-xs text-slate-500">Balance</span>
              <strong className="text-slate-900">{money(selected?.balanceMinor ?? 0)}</strong>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="col-amount">Amount (INR)</Label>
              <Input
                id="col-amount"
                required
                inputMode="decimal"
                type="text"
                value={amount}
                aria-invalid={!collectionAmountAllowed}
                aria-describedby="col-amount-help"
                onChange={(event) => {
                  if (!selected) return;
                  const constrained = constrainPaymentAmountInput(
                    event.target.value,
                    selected.balanceMinor,
                  );
                  if (!constrained) return;
                  setAmount(constrained.value);
                  setAmountNotice(
                    constrained.capped
                      ? `Amount capped at the outstanding balance of ${money(selected.balanceMinor)}.`
                      : null,
                  );
                }}
                placeholder="0.00"
              />
              <p
                id="col-amount-help"
                className={`text-xs ${amountNotice || !collectionAmountAllowed ? "text-red-700" : "text-slate-500"}`}
              >
                {amountNotice ??
                  (selected?.collectionPolicy === "FULL_ONLY"
                    ? `Full payment required: ${money(selected.balanceMinor)}`
                    : `Maximum: ${money(selected?.balanceMinor ?? 0)}`)}
              </p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="col-method">Payment method</Label>
              <select
                id="col-method"
                value={method}
                onChange={(event) => setMethod(event.target.value as PaymentMethod)}
                className="flex h-9 w-full rounded-md border border-slate-200 bg-white px-3 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-accent-600"
              >
                <option value="UPI">UPI</option>
                <option value="CASH">Cash</option>
                <option value="CARD">Card</option>
                <option value="BANK_TRANSFER">Bank transfer</option>
                <option value="CHEQUE">Cheque</option>
                <option value="ONLINE" disabled={!razorpayConfig?.enabled}>
                  {razorpayConfig?.enabled ? "Online · Razorpay" : "Online · setup required"}
                </option>
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="col-payment-date">Payment date</Label>
              <DateInput
                id="col-payment-date"
                required
                value={paymentDate}
                onChange={setPaymentDate}
                disabled={method === "ONLINE"}
                max={todayForPaymentInput()}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="col-payment-time">Payment time (IST)</Label>
              <Input
                id="col-payment-time"
                type="text"
                required
                inputMode="text"
                placeholder="10:38 AM"
                value={paymentTime}
                onChange={(event) => setPaymentTime(event.target.value.toUpperCase())}
                disabled={method === "ONLINE"}
                pattern="(0?[1-9]|1[0-2]):[0-5][0-9]\s?(AM|PM)"
                title="Enter time as HH:MM AM/PM"
              />
              <p className="text-xs text-slate-500">Enter the actual collection time.</p>
            </div>
            {method !== "ONLINE" ? (
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="col-ref">
                  {method === "CASH" ? "Reference (optional)" : "Transaction reference (optional)"}
                </Label>
                <Input
                  id="col-ref"
                  value={reference}
                  onChange={(event) => setReference(event.target.value)}
                  placeholder="Transaction or cheque reference"
                />
                <p className="text-xs text-slate-500">Add a reference when one is available.</p>
              </div>
            ) : (
              <div className="sm:col-span-2 border-l-4 border-brand-500 bg-brand-50 px-4 py-3 text-xs text-brand-900">
                Razorpay Checkout will open after you review the allocation. The receipt is created
                only after payment verification.
              </div>
            )}
            <div className="space-y-1.5 sm:col-span-2">
              <div className="flex items-center justify-between gap-3">
                <Label htmlFor="col-note">Note (optional)</Label>
                <span className="text-xs text-slate-400">{paymentNote.length}/500</span>
              </div>
              <textarea
                id="col-note"
                value={paymentNote}
                maxLength={500}
                rows={2}
                onChange={(event) => setPaymentNote(event.target.value)}
                placeholder="Add collection context for the finance record"
                className="flex w-full resize-none rounded-md border border-slate-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-accent-600"
              />
            </div>
          </div>

          <div className="space-y-3 border-t border-slate-200 pt-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <strong className="block text-sm text-slate-900">Allocation preview</strong>
                <span className="text-xs text-slate-500">
                  Automatic allocation follows the priority saved in the fee structure.
                </span>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setAdjustAllocation((current) => !current);
                  setManualAllocation(
                    Object.fromEntries(
                      automaticAllocationPreview.map((charge) => [
                        charge.id,
                        charge.paidNowMinor ? (charge.paidNowMinor / 100).toFixed(2) : "",
                      ]),
                    ),
                  );
                }}
              >
                {adjustAllocation ? "Use automatic allocation" : "Adjust allocation"}
              </Button>
            </div>
            <div className="overflow-hidden rounded-md border border-slate-200">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Fee head</TableHead>
                    <TableHead>Total</TableHead>
                    <TableHead>Paid</TableHead>
                    <TableHead>Balance</TableHead>
                    <TableHead>Paid now</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {allocationPreview.map((charge) => (
                    <TableRow key={charge.id}>
                      <TableCell className="font-semibold">{charge.label}</TableCell>
                      <TableCell>{money(charge.amountMinor)}</TableCell>
                      <TableCell>{money(charge.paidMinor)}</TableCell>
                      <TableCell>{money(charge.balanceMinor)}</TableCell>
                      <TableCell>
                        {adjustAllocation ? (
                          <Input
                            type="text"
                            inputMode="decimal"
                            value={manualAllocation[charge.id] ?? ""}
                            aria-label={`Allocate to ${charge.label}`}
                            onChange={(event) =>
                              /^\d*(\.\d{0,2})?$/.test(event.target.value) &&
                              setManualAllocation((current) => ({
                                ...current,
                                [charge.id]: event.target.value,
                              }))
                            }
                            className="h-8 w-28"
                          />
                        ) : (
                          <strong>{money(charge.paidNowMinor)}</strong>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span
                className={
                  previewAllocatedMinor === parsedCollectionMinor
                    ? "text-slate-600"
                    : "font-semibold text-red-700"
                }
              >
                Allocated {money(previewAllocatedMinor)}
              </span>
              <strong className="text-slate-900">
                Balance after payment:{" "}
                {money(Math.max(0, (selected?.balanceMinor ?? 0) - parsedCollectionMinor))}
              </strong>
            </div>
          </div>

          <Separator />
          <div className="flex justify-end">
            <Button
              disabled={
                busy || !collectionAmountAllowed || previewAllocatedMinor !== parsedCollectionMinor
              }
            >
              {busy
                ? method === "ONLINE"
                  ? "Waiting for Razorpay..."
                  : "Collecting..."
                : method === "ONLINE"
                  ? "Open Razorpay Checkout"
                  : "Collect & generate receipt"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* View Receipt Modal */}
      <Modal
        open={Boolean(receipt)}
        title={receipt?.receiptNumber ?? "Receipt"}
        description="Generated by Finance service"
        className="sm:max-w-3xl"
        onClose={() => setReceipt(null)}
      >
        {receipt && (
          <div className="space-y-3">
            <ReceiptPreview receipt={receipt} />
            <Separator />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div
                className="inline-flex rounded-md border border-slate-200 bg-slate-50 p-1"
                aria-label="Receipt copies"
              >
                <button
                  type="button"
                  onClick={() => setReceiptCopies("student")}
                  className={`rounded px-3 py-1.5 text-xs font-semibold ${receiptCopies === "student" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"}`}
                >
                  Student copy · half page
                </button>
                <button
                  type="button"
                  onClick={() => setReceiptCopies("both")}
                  className={`rounded px-3 py-1.5 text-xs font-semibold ${receiptCopies === "both" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"}`}
                >
                  Student + office
                </button>
                <button
                  type="button"
                  onClick={() => setReceiptCopies("student-full-page")}
                  className={`rounded px-3 py-1.5 text-xs font-semibold ${receiptCopies === "student-full-page" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"}`}
                >
                  Student copy · full page
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    void printReceipt(receipt, receiptCopies).catch((cause) =>
                      setError(
                        cause instanceof Error ? cause.message : "Receipt could not be printed",
                      ),
                    )
                  }
                >
                  Print
                </Button>
                <Button
                  size="sm"
                  disabled={receiptDownloadStage !== null}
                  onClick={() => {
                    setError(null);
                    void downloadReceipt(receipt, receiptCopies, setReceiptDownloadStage)
                      .catch((cause) =>
                        setError(
                          cause instanceof Error
                            ? cause.message
                            : "Receipt could not be downloaded",
                        ),
                      )
                      .finally(() => setReceiptDownloadStage(null));
                  }}
                >
                  {receiptDownloadStage ? (
                    <>
                      <LoaderCircle className="animate-spin" aria-hidden="true" />
                      {receiptDownloadStage === "generating"
                        ? "Generating PDF…"
                        : "Starting download…"}
                    </>
                  ) : (
                    "Download"
                  )}
                </Button>
              </div>
              {receiptDownloadStage && (
                <p
                  className="w-full text-right text-xs text-slate-500"
                  role="status"
                  aria-live="polite"
                >
                  {receiptDownloadStage === "generating"
                    ? "Generating the receipt PDF…"
                    : "Starting the receipt download…"}
                </p>
              )}
            </div>
          </div>
        )}
      </Modal>

      <Modal
        open={Boolean(historyStudent)}
        title="Payment history"
        {...(historyStudent
          ? { description: `${historyStudent.studentName} · recent payments` }
          : {})}
        className="sm:max-w-lg"
        onClose={() => setHistoryStudent(null)}
      >
        {historyLoading ? (
          <p className="py-5 text-center text-sm text-slate-500">Loading payment history…</p>
        ) : historyError ? (
          <div
            role="alert"
            className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700"
          >
            {historyError}
          </div>
        ) : historyPayments.length ? (
          <div className="space-y-2">
            {historyPayments.map((payment) => (
              <div
                key={payment.id}
                className="flex items-center justify-between gap-3 rounded-md border border-slate-200 px-3 py-2.5"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-slate-800">
                    {payment.receiptNumber}
                  </p>
                  <p className="text-xs text-slate-500">
                    {date(payment.paidAt)} · {payment.method.replaceAll("_", " ")} ·{" "}
                    {payment.status.replaceAll("_", " ")}
                  </p>
                  {payment.reference || payment.note ? (
                    <p className="mt-1 line-clamp-2 text-xs text-slate-600">
                      {payment.reference && payment.note
                        ? `${payment.reference} · ${payment.note}`
                        : payment.reference || payment.note}
                    </p>
                  ) : null}
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1.5">
                  <strong className="text-sm text-slate-900">{money(payment.amountMinor)}</strong>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-7 px-2 text-[11px]"
                    onClick={() => {
                      setHistoryStudent(null);
                      void openReceipt(payment.id);
                    }}
                  >
                    <FileText size={13} /> Generate receipt
                  </Button>
                </div>
              </div>
            ))}
            {historyTotal > historyPayments.length ? (
              <p className="pt-1 text-center text-xs text-slate-500">
                Showing the 5 most recent of {historyTotal} payments.
              </p>
            ) : null}
          </div>
        ) : (
          <p className="py-5 text-center text-sm text-slate-500">
            No payments recorded for this student in this academic year.
          </p>
        )}
      </Modal>

      {/* Adjustments Modal */}
      <Modal
        open={Boolean(reviewPayment)}
        title="Payment correction review"
        {...(reviewPayment
          ? {
              description: `${reviewPayment.receiptNumber} · ${reviewPayment.studentName}`,
            }
          : {})}
        onClose={() => !busy && setReviewPayment(null)}
      >
        <form onSubmit={(event) => void submitAdjustment(event)} className="space-y-4">
          <div className="rounded-lg bg-slate-50 border border-slate-200 p-4 text-sm space-y-1">
            <span className="block text-slate-400 font-medium">Original payment</span>
            <strong className="block text-xl text-slate-900">
              {money(reviewPayment?.amountMinor ?? 0)}
            </strong>
            <span className="block text-xs text-slate-500">
              {money(reviewPayment?.reversedMinor ?? 0)} reversed ·{" "}
              {money((reviewPayment?.amountMinor ?? 0) - (reviewPayment?.reversedMinor ?? 0))}{" "}
              remaining
            </span>
          </div>

          {!reviewLedgerReady && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-705"
            >
              This payment predates charge-level allocation tracking. Automated correction is
              blocked.
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="adj-type">Action</Label>
            <select
              id="adj-type"
              disabled={!reviewLedgerReady}
              value={adjustmentType}
              onChange={(event) =>
                setAdjustmentType(event.target.value as FinancePaymentAdjustment["type"])
              }
              className="flex h-9 w-full rounded-md border border-slate-200 bg-white px-3 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-accent-600 disabled:opacity-50"
            >
              <option value="VOID">Void incorrect payment in full</option>
              <option value="REFUND" disabled={refundableMinor <= 0}>
                Refund eligible amount
              </option>
            </select>
          </div>

          {adjustmentType === "REFUND" ? (
            <div className="space-y-1.5">
              <Label htmlFor="adj-amount">Refund amount (INR)</Label>
              <Input
                id="adj-amount"
                type="text"
                inputMode="decimal"
                required
                value={adjustmentAmount}
                onChange={(event) =>
                  /^\d*(\.\d{0,2})?$/.test(event.target.value) &&
                  setAdjustmentAmount(event.target.value)
                }
                placeholder="0.00"
              />
              <span className="block text-xs text-slate-400 mt-1">
                {money(refundableMinor)} currently eligible from refundable fee heads
              </span>
            </div>
          ) : (
            <p className="text-xs text-slate-500 leading-normal bg-slate-50 border border-slate-200 rounded-md p-3">
              Voiding restores the entire remaining payment to the original fee order. It does not
              delete the payment or receipt.
            </p>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="adj-reason">Reason</Label>
            <textarea
              id="adj-reason"
              required
              minLength={10}
              value={adjustmentReason}
              onChange={(event) => setAdjustmentReason(event.target.value)}
              placeholder="Record the verified reason for this correction"
              rows={3}
              className="flex w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-accent-600 resize-none"
            />
          </div>

          <Separator />
          <div className="flex justify-end">
            <Button
              variant="destructive"
              disabled={busy || !reviewLedgerReady || adjustmentReason.trim().length < 10}
            >
              {busy
                ? "Processing..."
                : adjustmentType === "VOID"
                  ? "Confirm void"
                  : "Confirm refund"}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(shareTarget)}
        title={shareTarget?.kind === "reminder" ? "Share fee reminder" : "Share payment receipt"}
        description="Choose a saved contact and review the message before opening WhatsApp."
        className="sm:max-w-xl"
        onClose={closeWhatsAppShare}
      >
        {shareLoading ? (
          <p className="py-5 text-center text-sm text-slate-500">Loading saved contact details…</p>
        ) : (
          <div className="space-y-4">
            {shareRecipients.length ? (
              <div className="space-y-1.5">
                <Label htmlFor="whatsapp-share-recipient">Send to</Label>
                <select
                  id="whatsapp-share-recipient"
                  value={shareRecipientId}
                  onChange={(event) =>
                    selectShareRecipient(event.currentTarget.value as WhatsAppShareRecipient["id"])
                  }
                  className="flex h-10 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-accent-600"
                >
                  {shareRecipients.map((recipient) => (
                    <option key={recipient.id} value={recipient.id}>
                      {recipient.label} · +{recipient.phone}
                    </option>
                  ))}
                </select>
              </div>
            ) : !shareError ? (
              <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                No valid student or guardian mobile number is saved. Update the contact in the
                student profile before sharing.
              </div>
            ) : null}
            {shareError ? (
              <div
                role="alert"
                className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700"
              >
                {shareError}
              </div>
            ) : null}
            {!shareError ? (
              <div className="space-y-1.5">
                <Label htmlFor="whatsapp-share-message">Message · editable</Label>
                <textarea
                  id="whatsapp-share-message"
                  value={shareMessage}
                  onChange={(event) => setShareMessage(event.currentTarget.value)}
                  rows={shareTarget?.kind === "reminder" ? 11 : 9}
                  className="w-full resize-y rounded-md border border-slate-200 bg-white px-3 py-2 text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-accent-600"
                />
              </div>
            ) : null}
            <p className="text-xs leading-relaxed text-slate-500">
              WhatsApp opens with a prepared message. Review it and send it in WhatsApp; the ERP
              cannot confirm delivery.
            </p>
            {shareTarget?.kind === "receipt" ? (
              <p className="text-xs leading-relaxed text-slate-500">
                On compatible phones, use the device share menu to attach the full-page receipt PDF.
                Otherwise it downloads for you to attach manually.
              </p>
            ) : null}
            {shareNotice ? (
              <p
                role="status"
                className="rounded-md border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800"
              >
                {shareNotice}
              </p>
            ) : null}
            <div className="flex flex-wrap justify-end gap-2 border-t border-slate-200 pt-3">
              <Button type="button" variant="outline" onClick={closeWhatsAppShare}>
                Close
              </Button>
              {shareTarget?.kind === "receipt" ? (
                <Button
                  type="button"
                  variant="outline"
                  disabled={sharePdfBusy || shareLoading}
                  onClick={() => void shareReceiptPdf()}
                >
                  {sharePdfBusy ? <LoaderCircle className="animate-spin" /> : null}
                  Share receipt PDF
                </Button>
              ) : null}
              <Button
                type="button"
                disabled={shareLoading || !shareRecipients.length || !shareRecipientId}
                onClick={openWhatsAppChat}
              >
                <MessageCircle size={15} /> Open WhatsApp
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </section>
  );
}

function OrderTable({
  orders,
  classes,
  selected,
  toggleOrder,
  setSelected,
  visibleColumns,
  collect,
  viewHistory,
  shareReminder,
  emptyTitle = "No outstanding fee orders",
}: {
  orders: FeeOrder[];
  classes: Map<string, string>;
  selected: Map<string, FeeOrder>;
  toggleOrder: (order: FeeOrder) => void;
  setSelected: (orders: Map<string, FeeOrder>) => void;
  visibleColumns: ReadonlySet<FinanceColumnId>;
  collect?: (order: FeeOrder) => void;
  viewHistory?: (order: FeeOrder) => void;
  shareReminder?: (order: FeeOrder) => void;
  emptyTitle?: string;
}) {
  const location = useLocation();
  if (!orders.length)
    return (
      <EmptyState
        title={emptyTitle}
        description="Orders appear after admission confirmation, enrollment, and an active class fee mapping."
      />
    );

  return (
    <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-10">
              <input
                type="checkbox"
                aria-label="Select all displayed fee records"
                checked={orders.length > 0 && orders.every((order) => selected.has(order.id))}
                onChange={() => {
                  const next = new Map(selected);
                  if (orders.every((order) => selected.has(order.id)))
                    orders.forEach((order) => next.delete(order.id));
                  else orders.forEach((order) => next.set(order.id, order));
                  setSelected(next);
                }}
                className="h-4 w-4 rounded border-slate-300"
              />
            </TableHead>
            {visibleColumns.has("student") && <TableHead>Student</TableHead>}
            {visibleColumns.has("class") && <TableHead>Class</TableHead>}
            {visibleColumns.has("total") && <TableHead>Total</TableHead>}
            {visibleColumns.has("paid") && <TableHead>Paid</TableHead>}
            {visibleColumns.has("balance") && <TableHead>Balance</TableHead>}
            {visibleColumns.has("status") && <TableHead>Status</TableHead>}
            {collect || shareReminder ? <TableHead>Actions</TableHead> : null}
          </TableRow>
        </TableHeader>
        <TableBody>
          {orders.map((order) => {
            const canCollect =
              Boolean(collect) &&
              order.balanceMinor > 0 &&
              order.status !== "CANCELLED" &&
              order.status !== "CLOSED";
            const canRemind =
              Boolean(shareReminder) &&
              order.balanceMinor > 0 &&
              order.status !== "CANCELLED" &&
              order.status !== "CLOSED";
            return (
              <TableRow
                key={order.id}
                className={canCollect ? "cursor-pointer" : undefined}
                onClick={canCollect ? () => collect?.(order) : undefined}
              >
                <TableCell onClick={(event) => event.stopPropagation()}>
                  <input
                    type="checkbox"
                    aria-label={`Select fee record for ${order.studentName}`}
                    checked={selected.has(order.id)}
                    onChange={() => toggleOrder(order)}
                    className="h-4 w-4 rounded border-slate-300"
                  />
                </TableCell>
                {visibleColumns.has("student") && (
                  <TableCell>
                    <Link
                      className="font-semibold text-slate-900 hover:text-accent-600 transition-colors"
                      to={studentDetailPath(location.pathname, order.studentId)}
                      onClick={(event) => event.stopPropagation()}
                    >
                      {order.studentName}
                    </Link>
                  </TableCell>
                )}
                {visibleColumns.has("class") && (
                  <TableCell className="text-slate-650 text-sm">
                    {classes.get(order.classId) ?? "—"}
                  </TableCell>
                )}
                {visibleColumns.has("total") && (
                  <TableCell className="text-slate-650 text-sm">
                    {money(order.totalMinor)}
                  </TableCell>
                )}
                {visibleColumns.has("paid") && (
                  <TableCell className="text-slate-650 text-sm">{money(order.paidMinor)}</TableCell>
                )}
                {visibleColumns.has("balance") && (
                  <TableCell>
                    <strong className="text-slate-900">{money(order.balanceMinor)}</strong>
                  </TableCell>
                )}
                {visibleColumns.has("status") && (
                  <TableCell>
                    <Badge
                      variant={
                        order.status === "PAID"
                          ? "success"
                          : order.status === "PARTIALLY_PAID"
                            ? "brand"
                            : "warning"
                      }
                    >
                      {order.status.replaceAll("_", " ")}
                    </Badge>
                  </TableCell>
                )}
                {collect || shareReminder ? (
                  <TableCell onClick={(event) => event.stopPropagation()}>
                    <div className="flex items-center gap-1.5">
                      {viewHistory ? (
                        <Button
                          variant="ghost"
                          size="sm"
                          aria-label={`Payment history for ${order.studentName}`}
                          onClick={() => viewHistory(order)}
                          className="h-8 px-2 text-xs"
                        >
                          <History size={13} />
                          History
                        </Button>
                      ) : null}
                      {canCollect ? (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => collect?.(order)}
                          className="h-8 px-2.5 text-xs"
                        >
                          <Banknote size={13} />
                          Collect
                        </Button>
                      ) : order.status === "PAID" ? (
                        <span className="px-2 text-xs font-medium text-emerald-700">
                          Paid in full
                        </span>
                      ) : null}
                      {canRemind ? (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          title="Share fee reminder on WhatsApp"
                          aria-label={`Share fee reminder for ${order.studentName}`}
                          onClick={() => shareReminder?.(order)}
                        >
                          <MessageCircle size={15} />
                        </Button>
                      ) : null}
                    </div>
                  </TableCell>
                ) : null}
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}

function ReceiptTable({
  payments,
  openReceipt,
  reviewPayment,
  shareReceipt,
  visibleColumns,
  referencesOnly = false,
}: {
  payments: FinancePayment[];
  openReceipt: (id: string) => void;
  reviewPayment: (payment: FinancePayment) => void;
  shareReceipt?: (payment: FinancePayment) => void;
  visibleColumns: ReadonlySet<FinanceColumnId>;
  referencesOnly?: boolean;
}) {
  if (!payments.length)
    return (
      <EmptyState
        title={referencesOnly ? "No receipt references found" : "No receipts found"}
        description={
          referencesOnly
            ? "Payments with a note or transaction reference will appear here."
            : "Successful backend-generated receipts appear here."
        }
      />
    );

  return (
    <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
      <Table>
        <TableHeader>
          <TableRow>
            {visibleColumns.has("receipt") && <TableHead>Receipt</TableHead>}
            {visibleColumns.has("student") && <TableHead>Student</TableHead>}
            {visibleColumns.has("paid") && <TableHead>Paid</TableHead>}
            {visibleColumns.has("reversed") && <TableHead>Reversed</TableHead>}
            {visibleColumns.has("method") && <TableHead>Method</TableHead>}
            {visibleColumns.has("status") && <TableHead>Status</TableHead>}
            {visibleColumns.has("date") && <TableHead>Date</TableHead>}
            {visibleColumns.has("reference") && <TableHead>Note / Reference</TableHead>}
            <TableHead>Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {payments.map((payment) => (
            <TableRow key={payment.id}>
              {visibleColumns.has("receipt") && (
                <TableCell className="font-semibold text-slate-900">
                  {payment.receiptNumber}
                </TableCell>
              )}
              {visibleColumns.has("student") && (
                <TableCell className="text-slate-750">{payment.studentName}</TableCell>
              )}
              {visibleColumns.has("paid") && (
                <TableCell className="text-slate-650 text-sm">
                  {money(payment.amountMinor)}
                </TableCell>
              )}
              {visibleColumns.has("reversed") && (
                <TableCell className="text-slate-650 text-sm">
                  {money(payment.reversedMinor)}
                </TableCell>
              )}
              {visibleColumns.has("method") && (
                <TableCell className="text-slate-650 text-sm">
                  {payment.method.replaceAll("_", " ")}
                </TableCell>
              )}
              {visibleColumns.has("status") && (
                <TableCell>
                  <Badge variant={payment.status === "SUCCESS" ? "success" : "secondary"}>
                    {payment.status.replaceAll("_", " ")}
                  </Badge>
                </TableCell>
              )}
              {visibleColumns.has("date") && (
                <TableCell className="text-slate-500 text-xs">{date(payment.paidAt)}</TableCell>
              )}
              {visibleColumns.has("reference") && (
                <TableCell className="max-w-[260px] whitespace-normal text-xs text-slate-650">
                  {payment.reference && payment.note
                    ? `${payment.reference} · ${payment.note}`
                    : payment.reference || payment.note || "—"}
                </TableCell>
              )}
              <TableCell>
                <div className="flex items-center gap-1.5">
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    title="View receipt"
                    aria-label={`View receipt ${payment.receiptNumber}`}
                    onClick={() => openReceipt(payment.id)}
                  >
                    <FileText size={15} />
                  </Button>
                  {shareReceipt && payment.status === "SUCCESS" ? (
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      title="Share receipt on WhatsApp"
                      aria-label={`Share receipt ${payment.receiptNumber} on WhatsApp`}
                      onClick={() => shareReceipt(payment)}
                    >
                      <MessageCircle size={15} />
                    </Button>
                  ) : null}
                  {payment.status !== "VOIDED" && payment.status !== "REFUNDED" && (
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      title="Review correction or refund"
                      aria-label={`Review ${payment.receiptNumber}`}
                      onClick={() => void reviewPayment(payment)}
                    >
                      <MoreHorizontal size={15} />
                    </Button>
                  )}
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

function ReceiptPreview({ receipt }: { receipt: FinanceReceipt }) {
  return <ReceiptDocument receipt={receipt} />;
}

function ReceiptDocument({ receipt }: { receipt: FinanceReceipt }) {
  return (
    <article className="border border-slate-200 bg-white rounded-lg p-4 text-sm space-y-3">
      <header className="flex items-center justify-between">
        <div>
          <span className="block text-xs text-slate-400 font-medium">Receipt number</span>
          <strong className="block text-slate-905">{receipt.receiptNumber}</strong>
        </div>
        <Badge variant={receipt.status === "SUCCESS" ? "success" : "secondary"}>
          {receipt.status}
        </Badge>
      </header>
      <Separator />
      <dl className="grid grid-cols-2 gap-3">
        <div>
          <dt className="text-slate-400 font-medium text-xs">Student</dt>
          <dd className="font-semibold text-slate-800">{receipt.student.name}</dd>
        </div>
        <div>
          <dt className="text-slate-400 font-medium text-xs">Paid amount</dt>
          <dd className="font-semibold text-slate-800">{money(receipt.amountMinor)}</dd>
        </div>
        <div>
          <dt className="text-slate-400 font-medium text-xs">Method</dt>
          <dd className="font-semibold text-slate-800">{receipt.method.replaceAll("_", " ")}</dd>
        </div>
        <div>
          <dt className="text-slate-400 font-medium text-xs">Paid on</dt>
          <dd className="font-semibold text-slate-800">{date(receipt.paidAt)}</dd>
        </div>
        {receipt.reference && (
          <div className="col-span-2">
            <dt className="text-slate-400 font-medium text-xs">Reference</dt>
            <dd className="font-semibold text-slate-850 bg-slate-50 border border-slate-150 rounded px-2.5 py-1 text-xs">
              {receipt.reference}
            </dd>
          </div>
        )}
      </dl>
      <Separator />
      <div className="space-y-2">
        <span className="block text-xs text-slate-400 font-medium">Allocated charges</span>
        {receipt.allocations.map((item) => (
          <div key={item.feeOrderId} className="py-1 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-650">
                {item.label.replace(/^FEE[/_-][^·]+·\s*/i, "")}
              </span>
              <strong className="text-slate-900">{money(item.amountMinor)}</strong>
            </div>
            {item.chargeAllocations.map((charge) => (
              <div
                key={charge.chargeId}
                className="mt-1 flex items-center justify-between pl-4 text-slate-500"
              >
                <span>{charge.label}</span>
                <span>{money(charge.amountMinor)}</span>
              </div>
            ))}
          </div>
        ))}
      </div>
      {receipt.note ? (
        <>
          <Separator />
          <div>
            <span className="block text-xs font-medium text-slate-400">Note</span>
            <p className="mt-1 text-xs text-slate-650">{receipt.note}</p>
          </div>
        </>
      ) : null}
      <Separator />
      <footer className="text-[10px] text-slate-400 text-center leading-normal">
        Issued {date(receipt.issuedAt)} · This receipt is generated from the authoritative payment
        record.
      </footer>
    </article>
  );
}

async function printReceipt(receipt: FinanceReceipt, copies: ReceiptCopyMode) {
  await printReceiptPdf(receipt, copies);
}

async function downloadReceipt(
  receipt: FinanceReceipt,
  copies: ReceiptCopyMode,
  onStage: (stage: ReceiptDownloadStage) => void,
) {
  await downloadReceiptPdf(receipt, copies, onStage);
}
