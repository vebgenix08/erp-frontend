import { useActiveIndicator } from "../../../shared/ui/movement";
import { TransferCredit } from "./transfer-credit";
import {
  Banknote,
  Columns3,
  FileText,
  FileSpreadsheet,
  History,
  LoaderCircle,
  MoreHorizontal,
  Search,
  WalletCards,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Link, useLocation } from "react-router-dom";
import { listClassesWithProgramContext } from "../../academic-structure/api/academic-structure.api";
import { studentDetailPath } from "../../students/model/student-routes";
import type { AcademicClassOption } from "../../academic-structure/model/class-options";
import { academicClassOptionLabel } from "../../academic-structure/model/class-options";
import {
  exportRowsToExcel,
  exportRowsToPdf,
  type ExportColumn,
} from "../../../shared/lib/tabular-export";
import { loadColumnPreference, saveColumnPreference } from "../../../shared/lib/column-preferences";
import { useSelectedAcademicYear } from "../../tenant-settings/model/selected-academic-year-provider";
import { yearLabel } from "../../academic-promotions/promotion";
import { useSelectedCampus } from "../../tenant-settings/model/selected-campus-provider";
import {
  collectFinancePayment,
  createRazorpayOrder,
  createFinancePaymentAdjustment,
  getFinanceReceipt,
  getFeeOrderPaymentAvailability,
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
} from "../model/finance-operations.types";
import {
  downloadReceiptPdf,
  printReceiptPdf,
  type ReceiptCopyMode,
  type ReceiptDownloadStage,
} from "../lib/receipt-document";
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
import { DecimalInput, Input } from "../../../shared/ui/input";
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
import { AccessModeNotice } from "../../../shared/ui/access-mode-notice";
import { useSession } from "../../session/model/session-provider";
import { hasSessionPermission } from "../../session/api/session.api";

type Mode = "collections" | "outstanding" | "receipts";
type OrderColumnId = "student" | "class" | "feeItem" | "total" | "paid" | "balance" | "status";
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
  { id: "feeItem", label: "Fee item" },
  { id: "total", label: "Total" },
  { id: "paid", label: "Paid" },
  { id: "balance", label: "Balance" },
  { id: "status", label: "Status" },
];
const orderColumnIds = orderColumns.map((column) => column.id);
const legacyOrderColumnIds = orderColumnIds.filter((id) => id !== "feeItem");

function loadOrderColumnPreference(mode: "collections" | "outstanding") {
  const key = `vebgenix.finance.${mode}.columns.v3`;
  const legacyKey = `vebgenix.finance.${mode}.columns.v2`;
  let hasCurrentPreference = false;
  try {
    hasCurrentPreference =
      typeof window !== "undefined" && window.localStorage.getItem(key) !== null;
  } catch {
    // Fall back to safe defaults when browser storage is unavailable.
  }
  if (hasCurrentPreference) {
    return loadColumnPreference(key, orderColumnIds, orderColumnIds, ["student", "class"]);
  }

  const legacy = loadColumnPreference(legacyKey, ["student", "class"], legacyOrderColumnIds, [
    "student",
    "class",
  ]);
  const migrated = [...legacy, "feeItem" as const];
  saveColumnPreference(key, migrated);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(legacyKey);
    } catch {
      // Keep the finance table usable when browser storage is unavailable.
    }
  }
  return migrated;
}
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

const currency = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" });
const money = (minor: number) => currency.format(minor / 100);

const date = formatFinanceDate;

export function FinanceOperations({ mode }: { mode: Mode }) {
  return <FinanceOperationsContent key={mode} mode={mode} />;
}

function FinanceOperationsContent({ mode }: { mode: Mode }) {
  const { session } = useSession();
  const canReadPayments = hasSessionPermission(session, "finance.payment.read");
  const canReadReceipts = hasSessionPermission(session, "finance.receipt.read");
  const canCollectPayments = hasSessionPermission(session, "finance.payment.collect");
  const canVoidPayments = hasSessionPermission(session, "finance.payment.void");
  const canRefundPayments = hasSessionPermission(session, "finance.payment.refund");
  const canCorrectPayments = canVoidPayments || canRefundPayments;
  const { selectedCampus, campuses = [] } = useSelectedCampus();
  const { selectedAcademicYear, academicYears = [] } = useSelectedAcademicYear();
  const selectedCampusId = selectedCampus?.id;
  const [filterCampusId, setFilterCampusId] = useState(selectedCampusId);
  const selectedAcademicYearId = selectedAcademicYear?.id;
  const [orders, setOrders] = useState<FeeOrder[]>([]);
  const [payments, setPayments] = useState<FinancePayment[]>([]);
  const [classes, setClasses] = useState<AcademicClassOption[]>([]);
  const [classListState, setClassListState] = useState<"loading" | "ready" | "failed">("loading");
  const [classRetry, retryClasses] = useState(0);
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
  const indicator = useActiveIndicator<HTMLDivElement>();
  const [collectionTab, setCollectionTab] = useState<"collect" | "payments" | "references">(
    "collect",
  );
  const viewingPayments = mode === "collections" && collectionTab !== "collect";
  const viewingReferences = mode === "collections" && collectionTab === "references";
  const viewingReceipts = mode === "receipts" || viewingPayments;
  const [pendingOnly, setPendingOnly] = useState(false);
  const allPending = pendingOnly && !studentId && !sourceId && !viewingReceipts;
  const labelForYear = (id: string) => {
    const year = academicYears.find((y) => y.id === id);
    return year
      ? yearLabel(year)
      : selectedAcademicYear?.id === id
        ? yearLabel(selectedAcademicYear)
        : "Year unavailable";
  };
  const readOnlyNotice =
    mode === "collections" && collectionTab === "collect" && !canCollectPayments
      ? "You can review fee orders, paid amounts, and balances. Collecting a payment is not permitted for your account. Ask your institution administrator to enable payment collection if you need it."
      : (mode === "receipts" || viewingPayments) && !canCorrectPayments
        ? `You can review payment history${canReadReceipts ? " and receipts" : ""}. Payment corrections and refunds are not permitted for your account.`
        : null;

  const [selectedOrders, setSelectedOrders] = useState<Map<string, FeeOrder>>(new Map());
  const [exportScope, setExportScope] = useState<"FILTERED" | "SELECTED">("FILTERED");
  const [exporting, setExporting] = useState(false);
  const financeColumns = viewingReceipts ? receiptColumns : orderColumns;
  const financeColumnPreferenceKey = viewingReceipts
    ? `vebgenix.finance.${viewingReferences ? "receipts" : mode}.columns.v2`
    : `vebgenix.finance.${mode}.columns.v3`;
  const [columnsOpen, setColumnsOpen] = useState(false);
  const [selectedColumnIds, setSelectedColumnIds] = useState<FinanceColumnId[]>(() =>
    viewingReceipts
      ? loadColumnPreference(
          financeColumnPreferenceKey,
          financeColumns.map((column) => column.id),
          financeColumns.map((column) => column.id),
          ["receipt", "student", "reference"],
        )
      : loadOrderColumnPreference(mode === "outstanding" ? "outstanding" : "collections"),
  );
  const visibleColumnIds = useMemo(() => new Set(selectedColumnIds), [selectedColumnIds]);

  function switchCollectionTab(tab: "collect" | "payments" | "references") {
    if (tab === collectionTab || (tab !== "collect" && !canReadPayments)) return;
    loadRequestId.current += 1;
    const key = `vebgenix.finance.${tab === "collect" ? "collections" : "receipts"}.columns.v2`;
    setSelectedColumnIds(
      tab === "collect"
        ? loadOrderColumnPreference("collections")
        : loadColumnPreference(
            key,
            receiptColumns.map((column) => column.id),
            receiptColumns.map((column) => column.id),
            ["receipt", "student", "reference"],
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
  const [loadingReceiptId, setLoadingReceiptId] = useState<string | null>(null);
  const [historyStudent, setHistoryStudent] = useState<FeeOrder | null>(null);
  const [historyPayments, setHistoryPayments] = useState<FinancePayment[]>([]);
  const [historyTotal, setHistoryTotal] = useState(0);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [amount, setAmount] = useState("");
  const [amountNotice, setAmountNotice] = useState<string | null>(null);
  const [collectionError, setCollectionError] = useState<string | null>(null);
  const [method, setMethod] = useState<PaymentMethod>("UPI");
  const [paymentDate, setPaymentDate] = useState(() => todayForPaymentInput());
  const [paymentTime, setPaymentTime] = useState(() => currentPaymentTimeInput());
  const [reference, setReference] = useState("");
  const [paymentNote, setPaymentNote] = useState("");
  const [adjustAllocation, setAdjustAllocation] = useState(false);
  const [manualAllocation, setManualAllocation] = useState<Record<string, string>>({});
  const [collectionRequestId, setCollectionRequestId] = useState("");
  const [checkoutRetry, retryCheckoutCheck] = useState(0);
  const [checkout, setCheckout] = useState<
    Awaited<ReturnType<typeof getFeeOrderPaymentAvailability>> | "failed" | null
  >(null);
  const onlineEnabled = !!checkout && checkout !== "failed" && checkout.enabled;
  const [razorpayCheckoutOpen, setRazorpayCheckoutOpen] = useState(false);

  const [receipt, setReceipt] = useState<FinanceReceipt | null>(null);
  const [receiptCopies, setReceiptCopies] = useState<ReceiptCopyMode>("student");
  const [receiptDownloadStage, setReceiptDownloadStage] = useState<ReceiptDownloadStage | null>(
    null,
  );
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
          ...(!viewingReferences ? { includeTransferReceipts: true } : {}),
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
          ...(allPending ? { payableOnly: true } : { academicYearId }),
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
    allPending,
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

  const beginCollection = useCallback(
    (order: FeeOrder) => {
      if (!canCollectPayments) {
        setError(
          "You have view-only access to fee orders. Payment collection is not permitted for your account.",
        );
        return;
      }
      setSelected(order);
      setCheckout(null);
      setMethod((current) => (current === "ONLINE" ? "UPI" : current));
      setReference("");
      setPaymentDate(todayForPaymentInput());
      setPaymentTime(currentPaymentTimeInput());
      setPaymentNote("");
      setAdjustAllocation(false);
      setManualAllocation({});
      setCollectionRequestId(crypto.randomUUID());
      setError(null);
      setAmountNotice(null);
      setCollectionError(null);
      setAmount((order.balanceMinor / 100).toFixed(2));
    },
    [canCollectPayments],
  );

  useEffect(() => {
    // Never query a new campus with filters left over from the previous campus.
    if (filterCampusId !== selectedCampusId) return;
    void load();
    return () => {
      loadRequestId.current += 1;
    };
  }, [load, filterCampusId, selectedCampusId]);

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
  }, [beginCollection, loading, orders, paymentOrderId]);

  useEffect(() => {
    setCheckout(null);
    if (!selected || !canCollectPayments || mode !== "collections" || collectionTab !== "collect")
      return;
    let current = true;
    void getFeeOrderPaymentAvailability(selected.id)
      .then((result) => {
        if (current) setCheckout(result);
      })
      .catch(() => {
        if (current) setCheckout("failed");
      });
    return () => {
      current = false;
    };
  }, [selected, canCollectPayments, collectionTab, mode, checkoutRetry]);

  useEffect(() => {
    const id = studentCampusId || selectedCampusId;
    let current = true;
    if (!id || mode === "receipts") {
      setClasses([]);
      setClassListState("ready");
      return;
    }
    setClasses([]);
    setClassListState("loading");
    void listClassesWithProgramContext(id)
      .then((rows) => {
        if (!current) return;
        setClasses(rows.filter((item) => item.status === "ACTIVE"));
        setClassListState("ready");
      })
      .catch(() => {
        if (current) setClassListState("failed");
      });
    return () => {
      current = false;
    };
  }, [mode, selectedCampusId, studentCampusId, classRetry]);

  useEffect(() => {
    if (filterCampusId === selectedCampusId) return;
    setFilterCampusId(selectedCampusId);
    setClassId("");
    setPaymentClassIds([]);
    setPaymentStatuses([]);
    setFeeStatuses([]);
    setPaymentMethods([]);
    setPage(1);
  }, [filterCampusId, selectedCampusId]);

  useEffect(() => {
    setSelectedOrders(new Map());
  }, [
    classId,
    mode,
    orderStatus,
    allPending,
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
    () => new Map(classes.map((item) => [item.id, academicClassOptionLabel(item)])),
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
        campusId: studentCampusId || selectedCampus.id,
        ...(allPending
          ? { payableOnly: true }
          : { academicYearId: studentAcademicYearId || selectedAcademicYear.id }),
        ...(studentId ? { studentId } : {}),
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
      const columns: Array<
        ExportColumn<FeeOrder> & { id: OrderColumnId | "transferCredit" | "year" }
      > = (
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
            id: "feeItem",
            header: "Fee item",
            value: (row: FeeOrder) => row.structureName || row.note || row.sourceType,
            width: 30,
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
      if (
        rows.some((order) => order.transferCreditMinor) &&
        (visibleColumnIds.has("paid") || visibleColumnIds.has("balance"))
      ) {
        const position = columns.findIndex((column) => column.id === "paid");
        columns.splice(
          position >= 0 ? position + 1 : columns.findIndex((column) => column.id === "balance"),
          0,
          {
            id: "transferCredit",
            header: "Transfer credit",
            value: (row) => (row.transferCreditMinor ?? 0) / 100,
            width: 18,
          },
        );
      }
      if (allPending && !visibleColumnIds.has("balance"))
        columns.push({
          id: "balance",
          header: "Balance",
          value: (row) => row.balanceMinor / 100,
          width: 15,
        });
      if (allPending)
        columns.unshift({
          id: "year",
          header: "Academic year",
          value: (row) => labelForYear(row.academicYearId),
          width: 16,
        });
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
          includeTransferReceipts: true,
          limit: 200,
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
    if (!canCollectPayments) {
      setError(
        "You have view-only access to fee orders. Payment collection is not permitted for your account.",
      );
      return;
    }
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
    if (method === "ONLINE" && !onlineEnabled) {
      setCollectionError("Online checkout is unavailable. Choose another payment method.");
      return;
    }
    if (method === "ONLINE" && !onlineAmountAllowed) {
      setAmountNotice(onlineAmountMessage);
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
      setCollectionError("Adjusted allocation must equal the amount received");
      return;
    }
    if (
      chargeAllocations?.some((allocation) => {
        const charge = selected.charges.find((item) => item.id === allocation.chargeId);
        return !charge || allocation.amountMinor > charge.balanceMinor;
      })
    ) {
      setCollectionError("Adjusted allocation cannot exceed a fee-head balance");
      return;
    }
    setBusy(true);
    setCollectionError(null);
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
      setCollectionError(
        value instanceof Error ? value.message : "Payment collection could not be completed",
      );
    } finally {
      setRazorpayCheckoutOpen(false);
      setBusy(false);
    }
  }

  async function openReceipt(id: string) {
    if (loadingReceiptId) return;
    setLoadingReceiptId(id);
    setError(null);
    try {
      setReceipt(await getFinanceReceipt(id));
      setHistoryStudent(null);
    } catch (value) {
      setError(value instanceof Error ? value.message : "Receipt document could not be retrieved");
    } finally {
      setLoadingReceiptId(null);
    }
  }

  function beginReview(payment: FinancePayment) {
    if (!canCorrectPayments) return;
    setReviewPayment(payment);
    setAdjustmentType(canVoidPayments ? "VOID" : "REFUND");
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
    if (
      (adjustmentType === "VOID" && !canVoidPayments) ||
      (adjustmentType === "REFUND" && !canRefundPayments)
    ) {
      setError("This payment action is not permitted for your account.");
      return;
    }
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
  const onlineInstallmentMinimumMinor = Math.max(
    100,
    checkout && checkout !== "failed" ? checkout.minimumAnnualInstallmentMinor : 0,
  );
  const onlineInstallmentsAllowed = Boolean(
    selected?.sourceType === "ANNUAL" && selected.collectionPolicy === "PARTIAL_ALLOWED",
  );
  const onlineAmountAllowed = Boolean(
    method !== "ONLINE" ||
      !selected ||
      parsedCollectionMinor === selected.balanceMinor ||
      (onlineInstallmentsAllowed && parsedCollectionMinor >= onlineInstallmentMinimumMinor),
  );
  const onlineAmountMessage = selected
    ? onlineInstallmentsAllowed
      ? `Online installments must be at least ${money(onlineInstallmentMinimumMinor)}; paying the full balance of ${money(selected.balanceMinor)} is also allowed.`
      : `Online payment requires the full outstanding balance of ${money(selected.balanceMinor)}. Partial online installments are not enabled for this order.`
    : "Online payment requires the full outstanding balance.";
  const collectionAmountAllowed = Boolean(
    selected &&
      isPaymentAmountAllowed(
        amount,
        selected.balanceMinor,
        selected.collectionPolicy === "FULL_ONLY",
      ) &&
      (method !== "ONLINE" || onlineEnabled) &&
      onlineAmountAllowed,
  );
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
            {studentCampusId && studentCampusId !== selectedCampus.id && (
              <>{campuses.find((c) => c.id === studentCampusId)?.name ?? "Other campus"} · </>
            )}
            {allPending
              ? "All academic years"
              : labelForYear(studentAcademicYearId || selectedAcademicYear.id)}
          </p>
          {mode === "collections" && (canCollectPayments || canReadPayments) ? (
            <div
              className="mt-3 inline-flex max-w-full rounded-lg border border-slate-200 bg-slate-50 p-1 max-sm:[&>button]:px-1.5"
              ref={indicator}
              role="tablist"
              aria-label="Fee collection views"
              onKeyDown={(event) => {
                const tabs = Array.from(
                  event.currentTarget.querySelectorAll<HTMLButtonElement>("button[role=tab]"),
                );
                const index = tabs.findIndex((tab) => tab === event.target);
                const next =
                  event.key === "Home"
                    ? 0
                    : event.key === "End"
                      ? tabs.length - 1
                      : event.key === "ArrowLeft"
                        ? (index + tabs.length - 1) % tabs.length
                        : event.key === "ArrowRight"
                          ? (index + 1) % tabs.length
                          : -1;
                if (index < 0 || next === -1) return;
                event.preventDefault();
                tabs[next]?.focus();
                tabs[next]?.click();
              }}
            >
              <button
                type="button"
                role="tab"
                tabIndex={collectionTab === "collect" ? 0 : -1}
                aria-selected={collectionTab === "collect"}
                onClick={() => switchCollectionTab("collect")}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold ${collectionTab === "collect" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800"}`}
              >
                {canCollectPayments ? "Collect fees" : "Fee orders"}
              </button>
              {canReadPayments ? (
                <>
                  <button
                    type="button"
                    role="tab"
                    tabIndex={collectionTab === "payments" ? 0 : -1}
                    aria-selected={collectionTab === "payments"}
                    onClick={() => switchCollectionTab("payments")}
                    className={`rounded-md px-3 py-1.5 text-xs font-semibold ${collectionTab === "payments" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800"}`}
                  >
                    Payment history
                  </button>
                  <button
                    type="button"
                    role="tab"
                    tabIndex={viewingReferences ? 0 : -1}
                    aria-selected={viewingReferences}
                    onClick={() => switchCollectionTab("references")}
                    className={`rounded-md px-3 py-1.5 text-xs font-semibold ${viewingReferences ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800"}`}
                  >
                    References
                  </button>
                </>
              ) : null}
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

      {readOnlyNotice ? <AccessModeNotice>{readOnlyNotice}</AccessModeNotice> : null}

      <section
        className="@container/filters rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
        aria-label={viewingReceipts ? "Payment filters" : "Fee filters"}
      >
        {viewingReceipts ? (
          <>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Payment filters</h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  {payments.some((p) => p.campusId !== (studentCampusId || selectedCampus.id))
                    ? "Previous campus receipts are shown for reference. Excel reports include only payments collected here."
                    : "Choose one or more classes, methods, or statuses, then apply your choices."}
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
              className={`grid grid-cols-1 items-end gap-3 @min-[26rem]/filters:grid-cols-2 ${mode === "collections" ? "@min-[62rem]/filters:grid-cols-6" : "@min-[62rem]/filters:grid-cols-5"}`}
            >
              {mode === "collections" ? (
                <MultiSelectFilter
                  label="Class"
                  ariaLabel="Filter payment classes"
                  allLabel="All classes"
                  options={classes.map((item) => ({
                    value: item.id,
                    label: academicClassOptionLabel(item),
                  }))}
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
              <label className="min-w-0 space-y-1.5 @min-[62rem]/filters:col-span-2">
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
                className={`mt-3 grid grid-cols-1 gap-3 @min-[26rem]/filters:grid-cols-2 ${mode === "collections" ? "@min-[62rem]/filters:grid-cols-6" : "@min-[62rem]/filters:grid-cols-5"}`}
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
          </>
        ) : (
          <>
            <div className="mb-3">
              <h3 className="text-sm font-bold text-slate-900">Fee filters</h3>
              <p className="mt-0.5 text-xs text-slate-500">
                Filter by class, fee type or status, or check pending fees across academic years.
              </p>
            </div>
            <div className="grid grid-cols-1 gap-3 @min-[26rem]/filters:grid-cols-2 @min-[52rem]/filters:grid-cols-4 items-end">
              <label className="min-w-0 space-y-1.5">
                <span className="block text-[11px] font-semibold text-slate-600">Class</span>
                <ModernSelect
                  aria-label="Filter class"
                  value={classId}
                  onValueChange={(value) => {
                    setPage(1);
                    setClassId(value);
                  }}
                  className="h-10 min-w-0 rounded-lg text-sm"
                  options={[
                    { value: "", label: "All classes" },
                    ...classes.map((item) => ({
                      value: item.id,
                      label: academicClassOptionLabel(item),
                    })),
                  ]}
                />
              </label>
              <label className="min-w-0 space-y-1.5">
                <span className="block text-[11px] font-semibold text-slate-600">Fee type</span>
                <ModernSelect
                  aria-label="Filter fee type"
                  value={sourceType}
                  onValueChange={(value) => {
                    setPage(1);
                    setSourceType(value as FeeOrder["sourceType"] | "");
                  }}
                  className="h-10 min-w-0 rounded-lg text-sm"
                  options={[
                    { value: "", label: "All fee types" },
                    { value: "ANNUAL", label: "Annual fees" },
                    { value: "GENERAL", label: "Additional fees" },
                    { value: "TRANSFER_ADJUSTMENT", label: "Transfer adjustments" },
                  ]}
                />
              </label>
              <label className="min-w-0 space-y-1.5">
                <span className="block text-[11px] font-semibold text-slate-600">Fee status</span>
                <ModernSelect
                  disabled={allPending}
                  aria-label="Filter order status"
                  value={orderStatus}
                  onValueChange={(value) => {
                    setPage(1);
                    setOrderStatus(value as FeeOrder["status"] | "");
                  }}
                  className="h-10 min-w-0 rounded-lg text-sm"
                  options={[
                    {
                      value: "",
                      label: allPending
                        ? "Unpaid or partially paid"
                        : mode === "collections"
                          ? "All fee orders"
                          : "Outstanding",
                    },
                    { value: "OPEN", label: "Open" },
                    { value: "PARTIALLY_PAID", label: "Partially paid" },
                    ...(mode === "collections"
                      ? [
                          { value: "PAID", label: "Paid" },
                          { value: "CLOSED", label: "Closed" },
                          { value: "CANCELLED", label: "Cancelled" },
                        ]
                      : []),
                  ]}
                />
              </label>
              {!studentId && !sourceId && (
                <label className="flex min-h-10 cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-700 hover:border-slate-300 has-checked:border-blue-300 has-checked:bg-blue-50 has-checked:text-blue-800 focus-within:ring-2 focus-within:ring-brand-500">
                  <input
                    type="checkbox"
                    className="size-4 shrink-0 accent-brand-600"
                    checked={allPending}
                    onChange={(event) => {
                      setPage(1);
                      setOrderStatus("");
                      setPendingOnly(event.target.checked);
                    }}
                  />
                  Pending fees, all years
                </label>
              )}
            </div>
          </>
        )}
        <div className="mt-4 flex flex-col gap-3 border-t border-slate-100 pt-4 @min-[56rem]/filters:flex-row @min-[56rem]/filters:items-center">
          <form
            className="flex min-w-0 flex-1 items-center gap-2"
            role="search"
            onSubmit={(event) => {
              event.preventDefault();
              const next = searchInput.trim();
              if (next !== search) {
                setPage(1);
                setSearch(next);
              } else {
                void load();
              }
            }}
          >
            <div className="relative min-w-0 flex-1">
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
                aria-label={viewingReceipts ? "Search receipts" : "Search fee orders"}
                className="h-10 w-full min-w-0 rounded-lg pl-9"
              />
            </div>
            <Button
              type="submit"
              size="sm"
              className="h-10 shrink-0 rounded-lg px-4"
              disabled={loading}
            >
              {loading && <LoaderCircle className="size-4 animate-spin" />} Search
            </Button>
          </form>
          <div className="flex min-w-0 flex-wrap items-center gap-2 @max-[30rem]/filters:[&>button]:grow @min-[30rem]/filters:justify-end">
            {viewingReceipts ? (
              <>
                <Button
                  variant="outline"
                  className="h-10 rounded-lg"
                  size="sm"
                  aria-expanded={reportColumnsOpen}
                  onClick={() => setReportColumnsOpen((current) => !current)}
                >
                  <Columns3 size={15} /> Report columns ({selectedReportColumnIds.length})
                </Button>
                <Button
                  className="h-10 rounded-lg"
                  size="sm"
                  disabled={exporting}
                  onClick={() => void exportPaymentReport()}
                >
                  {exporting ? (
                    <LoaderCircle size={15} className="animate-spin" />
                  ) : (
                    <FileSpreadsheet size={15} />
                  )}
                  {exporting ? "Preparing report…" : "Excel report"}
                </Button>
              </>
            ) : null}
            {!viewingReceipts && (
              <>
                <ModernSelect
                  aria-label="Export selection"
                  value={exportScope}
                  onValueChange={(value) => setExportScope(value as "FILTERED" | "SELECTED")}
                  className="h-10 min-w-0 flex-1 basis-32 rounded-lg @min-[26rem]/filters:w-44 @min-[26rem]/filters:flex-none"
                  options={[
                    { value: "FILTERED", label: "Filtered results" },
                    {
                      value: "SELECTED",
                      label: "Selected (" + selectedOrders.size + ")",
                      disabled: !selectedOrders.size,
                    },
                  ]}
                />
                <Button
                  variant="outline"
                  size="icon-sm"
                  className="size-10 shrink-0 rounded-lg"
                  title="Download Excel"
                  aria-label="Download Excel"
                  disabled={
                    exporting ||
                    (visibleColumnIds.has("class") && classListState !== "ready") ||
                    (exportScope === "SELECTED" && !selectedOrders.size)
                  }
                  onClick={() => void exportFeeOrders("XLSX")}
                >
                  <FileSpreadsheet size={16} />
                </Button>
                <Button
                  variant="outline"
                  size="icon-sm"
                  className="size-10 shrink-0 rounded-lg"
                  title="Download PDF"
                  aria-label="Download PDF"
                  disabled={
                    exporting ||
                    (visibleColumnIds.has("class") && classListState !== "ready") ||
                    (exportScope === "SELECTED" && !selectedOrders.size)
                  }
                  onClick={() => void exportFeeOrders("PDF")}
                >
                  <FileText size={16} />
                </Button>
              </>
            )}
            <Button
              variant="outline"
              size="sm"
              className="h-10 rounded-lg"
              aria-expanded={columnsOpen}
              onClick={() => setColumnsOpen((current) => !current)}
            >
              <Columns3 size={15} /> Columns ({selectedColumnIds.length})
            </Button>
          </div>
        </div>
      </section>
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

      {classListState === "failed" && mode !== "receipts" && (
        <div
          role="status"
          className="flex flex-wrap items-center gap-3 rounded-xl bg-amber-50 px-4 py-2 text-sm text-amber-950"
        >
          Class names and filters could not be loaded.
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => retryClasses((value) => value + 1)}
          >
            Retry classes
          </Button>
        </div>
      )}
      {error ? (
        <ErrorState message={error} retry={() => void load()} />
      ) : loading ? (
        <LoadingState label={viewingReceipts ? "Loading receipts" : "Loading student fee orders"} />
      ) : viewingReceipts ? (
        <ReceiptTable
          campusId={studentCampusId || selectedCampus.id}
          payments={payments}
          visibleColumns={visibleColumnIds}
          {...(canReadReceipts ? { openReceipt } : {})}
          {...(canCorrectPayments ? { reviewPayment: beginReview } : {})}
          referencesOnly={viewingReferences}
        />
      ) : (
        <OrderTable
          labelForYear={labelForYear}
          allPending={allPending}
          orders={mode === "collections" ? orders : outstandingOrders}
          classes={classNameById}
          classesLoading={classListState === "loading"}
          selected={selectedOrders}
          toggleOrder={toggleOrder}
          setSelected={setSelectedOrders}
          visibleColumns={visibleColumnIds}
          {...(mode === "collections" && canCollectPayments ? { collect: beginCollection } : {})}
          {...(mode === "collections" && canReadPayments
            ? { viewHistory: openPaymentHistory }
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
              description: `${selected.studentName} · ${selected.registrationNumber} · ${labelForYear(selected.academicYearId)}`,
            }
          : {})}
        onClose={() => {
          if (!busy) {
            setSelected(null);
            setCollectionRequestId("");
            setAmountNotice(null);
            setCollectionError(null);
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
              <span className="block text-xs text-slate-500">
                {selected?.transferCreditMinor ? "Paid here" : "Total paid"}
              </span>
              <strong className="text-slate-900">{money(selected?.paidMinor ?? 0)}</strong>
              <TransferCredit
                minor={selected?.transferCreditMinor}
                residual={selected?.residualTransferCreditMinor}
              />
            </div>
            <div>
              <span className="block text-xs text-slate-500">Balance</span>
              <strong className="text-slate-900">{money(selected?.balanceMinor ?? 0)}</strong>
            </div>
          </div>
          {collectionError ? (
            <div
              role="alert"
              className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800"
            >
              {collectionError}
            </div>
          ) : null}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="col-amount">Amount (INR)</Label>
              <DecimalInput
                id="col-amount"
                required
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
                  setCollectionError(null);
                }}
                placeholder="0.00"
              />
              <p
                id="col-amount-help"
                className={`text-xs ${amountNotice || !collectionAmountAllowed ? "text-red-700" : "text-slate-500"}`}
              >
                {amountNotice ??
                  (method === "ONLINE"
                    ? onlineAmountMessage
                    : selected?.collectionPolicy === "FULL_ONLY"
                      ? `Full payment required: ${money(selected.balanceMinor)}`
                      : `Maximum: ${money(selected?.balanceMinor ?? 0)}`)}
              </p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="col-method">Payment method</Label>
              <select
                id="col-method"
                value={method}
                onChange={(event) => {
                  setMethod(event.target.value as PaymentMethod);
                  setAmountNotice(null);
                  setCollectionError(null);
                }}
                className="flex h-9 w-full rounded-md border border-slate-200 bg-white px-3 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-accent-600"
              >
                <option value="UPI">UPI</option>
                <option value="CASH">Cash</option>
                <option value="CARD">Card</option>
                <option value="BANK_TRANSFER">Bank transfer</option>
                <option value="CHEQUE">Cheque</option>
                {onlineEnabled && <option value="ONLINE">Online · Razorpay</option>}
              </select>
              {checkout === null && (
                <p role="status" className="text-xs text-slate-600">
                  Checking online payment availability…
                </p>
              )}
              {checkout === "failed" && (
                <p role="status" className="text-xs text-slate-700">
                  Could not check online payments.{" "}
                  <button
                    type="button"
                    className="font-semibold underline"
                    onClick={() => retryCheckoutCheck((value) => value + 1)}
                  >
                    Try again
                  </button>
                </p>
              )}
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
                      <TableCell>
                        {money(charge.paidMinor)}
                        <TransferCredit minor={charge.creditMinor} compact />
                      </TableCell>
                      <TableCell>{money(charge.balanceMinor)}</TableCell>
                      <TableCell>
                        {adjustAllocation ? (
                          <DecimalInput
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
        {historyStudent?.transferCreditMinor ? (
          <div className="mb-3 rounded-lg bg-blue-50 p-3 text-sm text-blue-950">
            <strong>{money(historyStudent.paidMinor)} paid here</strong> ·{" "}
            {money(historyStudent.transferCreditMinor)} applied from the previous campus
          </div>
        ) : null}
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
                  {payment.campusId !== historyStudent?.campusId && (
                    <p className="mt-1 text-xs font-medium text-blue-700">
                      Previous campus
                      {campuses.find((c) => c.id === payment.campusId)?.name
                        ? " · " + campuses.find((c) => c.id === payment.campusId)?.name
                        : ""}
                    </p>
                  )}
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
                  {canReadReceipts && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-7 px-2 text-[11px]"
                      disabled={!!loadingReceiptId}
                      onClick={() => void openReceipt(payment.id)}
                    >
                      <FileText size={13} />{" "}
                      {loadingReceiptId === payment.id ? "Loading receipt…" : "Generate receipt"}
                    </Button>
                  )}
                </div>
              </div>
            ))}
            {historyTotal > historyPayments.length ? (
              <p className="pt-1 text-center text-xs text-slate-500">
                Showing the {historyPayments.length} most recent of {historyTotal} payments.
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
              {canVoidPayments ? (
                <option value="VOID">Void incorrect payment in full</option>
              ) : null}
              {canRefundPayments ? (
                <option value="REFUND" disabled={refundableMinor <= 0}>
                  Refund eligible amount
                </option>
              ) : null}
            </select>
          </div>

          {adjustmentType === "REFUND" ? (
            <div className="space-y-1.5">
              <Label htmlFor="adj-amount">Refund amount (INR)</Label>
              <DecimalInput
                id="adj-amount"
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
    </section>
  );
}

function OrderTable({
  labelForYear,
  allPending,
  orders,
  classes,
  classesLoading,
  selected,
  toggleOrder,
  setSelected,
  visibleColumns,
  collect,
  viewHistory,
  emptyTitle = "No outstanding fee orders",
}: {
  labelForYear: (id: string) => string;
  allPending: boolean;
  orders: FeeOrder[];
  classes: Map<string, string>;
  classesLoading: boolean;
  selected: Map<string, FeeOrder>;
  toggleOrder: (order: FeeOrder) => void;
  setSelected: (orders: Map<string, FeeOrder>) => void;
  visibleColumns: ReadonlySet<FinanceColumnId>;
  collect?: (order: FeeOrder) => void;
  viewHistory?: (order: FeeOrder) => void;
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
            <TableHead className="w-12 px-1 text-center">
              <label className="inline-grid size-10 cursor-pointer place-items-center rounded-lg align-middle hover:bg-slate-100 focus-within:ring-2 focus-within:ring-brand-600">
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
                  className="size-5 cursor-pointer accent-brand-600"
                />
              </label>
            </TableHead>
            {allPending && <TableHead>Academic year</TableHead>}
            {visibleColumns.has("student") && <TableHead>Student</TableHead>}
            {visibleColumns.has("class") && <TableHead>Class</TableHead>}
            {visibleColumns.has("feeItem") && <TableHead>Fee item</TableHead>}
            {visibleColumns.has("total") && <TableHead>Total</TableHead>}
            {visibleColumns.has("paid") && <TableHead>Paid</TableHead>}
            {(allPending || visibleColumns.has("balance")) && <TableHead>Balance</TableHead>}
            {visibleColumns.has("status") && <TableHead>Status</TableHead>}
            {collect || viewHistory ? <TableHead>Actions</TableHead> : null}
          </TableRow>
        </TableHeader>
        <TableBody>
          {orders.map((order) => {
            const credit = (
              <TransferCredit
                minor={order.transferCreditMinor}
                residual={order.residualTransferCreditMinor}
              />
            );
            const showCreditByFee =
              !visibleColumns.has("paid") && !visibleColumns.has("balance") && !allPending;
            const canCollect =
              Boolean(collect) &&
              order.balanceMinor > 0 &&
              order.status !== "CANCELLED" &&
              order.status !== "CLOSED";
            return (
              <TableRow
                key={order.id}
                className={canCollect ? "cursor-pointer" : undefined}
                onClick={canCollect ? () => collect?.(order) : undefined}
              >
                <TableCell
                  className="px-1 py-1 text-center"
                  onClick={(event) => event.stopPropagation()}
                >
                  <label className="inline-grid size-10 cursor-pointer place-items-center rounded-lg align-middle hover:bg-slate-100 focus-within:ring-2 focus-within:ring-brand-600">
                    <input
                      type="checkbox"
                      aria-label={`Select fee record for ${order.studentName}`}
                      checked={selected.has(order.id)}
                      onChange={() => toggleOrder(order)}
                      className="size-5 cursor-pointer accent-brand-600"
                    />
                  </label>
                </TableCell>
                {allPending && <TableCell>{labelForYear(order.academicYearId)}</TableCell>}
                {visibleColumns.has("student") && (
                  <TableCell>
                    <Link
                      className="inline-flex min-h-8 items-center font-semibold text-slate-900 underline-offset-4 transition-colors hover:text-accent-600 hover:underline"
                      to={studentDetailPath(location.pathname, order.studentId)}
                      onClick={(event) => event.stopPropagation()}
                    >
                      {order.studentName}
                    </Link>
                    {showCreditByFee && !visibleColumns.has("feeItem") && credit}
                  </TableCell>
                )}
                {visibleColumns.has("class") && (
                  <TableCell className="text-slate-650 text-sm">
                    {classesLoading ? (
                      <span
                        className="inline-block h-3 w-16 rounded bg-slate-200 motion-safe:animate-pulse"
                        aria-busy="true"
                      >
                        <span className="sr-only">Loading class</span>
                      </span>
                    ) : (
                      (classes.get(order.classId) ?? "—")
                    )}
                  </TableCell>
                )}
                {visibleColumns.has("feeItem") && (
                  <TableCell className="max-w-64 whitespace-normal break-words text-sm text-slate-700">
                    {order.structureName || order.note || "Additional fee"}
                    {showCreditByFee && credit}
                  </TableCell>
                )}
                {visibleColumns.has("total") && (
                  <TableCell className="text-slate-650 text-sm">
                    {money(order.totalMinor)}
                  </TableCell>
                )}
                {visibleColumns.has("paid") && (
                  <TableCell className="text-slate-650 text-sm">
                    {money(order.paidMinor)}
                    {credit}
                  </TableCell>
                )}
                {(allPending || visibleColumns.has("balance")) && (
                  <TableCell>
                    <strong className="text-slate-900">{money(order.balanceMinor)}</strong>
                    {!visibleColumns.has("paid") && credit}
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
                {collect || viewHistory ? (
                  <TableCell onClick={(event) => event.stopPropagation()}>
                    <div className="flex items-center gap-1">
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
  campusId,
  payments,
  openReceipt,
  reviewPayment,
  visibleColumns,
  referencesOnly = false,
}: {
  campusId: string;
  payments: FinancePayment[];
  openReceipt?: (id: string) => void;
  reviewPayment?: (payment: FinancePayment) => void;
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
      <Table
        className={
          openReceipt || reviewPayment
            ? "mobile-records sm:[&_tr>*:last-child]:sticky sm:[&_tr>*:last-child]:right-0 sm:[&_tr>*:last-child]:bg-white sm:[&_tr>*:last-child]:border-l"
            : "mobile-records"
        }
      >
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
            {openReceipt || reviewPayment ? <TableHead>Actions</TableHead> : null}
          </TableRow>
        </TableHeader>
        <TableBody>
          {payments.map((payment) => (
            <TableRow key={payment.id}>
              {visibleColumns.has("receipt") && (
                <TableCell data-label="Receipt" className="font-semibold text-slate-900">
                  {payment.receiptNumber}
                  {payment.campusId !== campusId && (
                    <span className="block text-xs font-medium text-blue-700">Previous campus</span>
                  )}
                </TableCell>
              )}
              {visibleColumns.has("student") && (
                <TableCell data-label="Student" className="text-slate-750">
                  {payment.studentName}
                </TableCell>
              )}
              {visibleColumns.has("paid") && (
                <TableCell data-label="Paid" className="text-slate-650 text-sm">
                  {money(payment.amountMinor)}
                </TableCell>
              )}
              {visibleColumns.has("reversed") && (
                <TableCell data-label="Reversed" className="text-slate-650 text-sm">
                  {money(payment.reversedMinor)}
                </TableCell>
              )}
              {visibleColumns.has("method") && (
                <TableCell data-label="Method" className="text-slate-650 text-sm">
                  {payment.method.replaceAll("_", " ")}
                </TableCell>
              )}
              {visibleColumns.has("status") && (
                <TableCell data-label="Status">
                  <Badge variant={payment.status === "SUCCESS" ? "success" : "secondary"}>
                    {payment.status.replaceAll("_", " ")}
                  </Badge>
                </TableCell>
              )}
              {visibleColumns.has("date") && (
                <TableCell data-label="Date" className="text-slate-500 text-xs">
                  {date(payment.paidAt)}
                </TableCell>
              )}
              {visibleColumns.has("reference") && (
                <TableCell
                  data-label="Note / Reference"
                  className="max-w-[260px] whitespace-normal text-xs text-slate-650"
                >
                  {payment.reference && payment.note
                    ? `${payment.reference} · ${payment.note}`
                    : payment.reference || payment.note || "—"}
                </TableCell>
              )}
              {openReceipt || reviewPayment ? (
                <TableCell data-label="Actions">
                  <div className="flex items-center gap-1.5">
                    {openReceipt ? (
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        title="View receipt"
                        aria-label={`View receipt ${payment.receiptNumber}`}
                        onClick={() => openReceipt(payment.id)}
                      >
                        <FileText size={15} />
                      </Button>
                    ) : null}
                    {reviewPayment &&
                    payment.campusId === campusId &&
                    payment.status !== "VOIDED" &&
                    payment.status !== "REFUNDED" ? (
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        title="Review correction or refund"
                        aria-label={`Review ${payment.receiptNumber}`}
                        onClick={() => reviewPayment(payment)}
                      >
                        <MoreHorizontal size={15} />
                      </Button>
                    ) : null}
                  </div>
                </TableCell>
              ) : null}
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
        {receipt.student.admissionNumber ? (
          <div>
            <dt className="text-slate-400 font-medium text-xs">Admission number</dt>
            <dd className="font-semibold text-slate-800">{receipt.student.admissionNumber}</dd>
          </div>
        ) : null}
        <div>
          <dt className="text-slate-400 font-medium text-xs">Paid amount</dt>
          <dd className="font-semibold text-green-700">{money(receipt.amountMinor)}</dd>
        </div>
        <div>
          <dt className="text-slate-400 font-medium text-xs">Method</dt>
          <dd className="font-semibold text-slate-800">{receipt.method.replaceAll("_", " ")}</dd>
        </div>
        <div>
          <dt className="text-slate-400 font-medium text-xs">Paid on</dt>
          <dd className="font-semibold text-slate-800">{date(receipt.paidAt)}</dd>
        </div>
        {receipt.gatewayTransactionId ? (
          <div className="col-span-2">
            <dt className="text-slate-400 font-medium text-xs">Payment Gateway Transaction ID</dt>
            <dd className="font-semibold text-slate-850 bg-slate-50 border border-slate-150 rounded px-2.5 py-1 text-xs break-all">
              {receipt.gatewayTransactionId}
            </dd>
          </div>
        ) : receipt.reference ? (
          <div className="col-span-2">
            <dt className="text-slate-400 font-medium text-xs">Reference / UTR</dt>
            <dd className="font-semibold text-slate-850 bg-slate-50 border border-slate-150 rounded px-2.5 py-1 text-xs">
              {receipt.reference}
            </dd>
          </div>
        ) : null}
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
