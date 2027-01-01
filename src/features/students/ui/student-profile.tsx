import { TransferCredit } from "../../finance/ui/transfer-credit";
import { ModernSelect } from "../../../shared/ui/select";
import { getEnrollmentHistory, type PlacementHistory } from "../api/students.api";
import {
  history as loadDegreeHistory,
  type Enrollment,
} from "../../academic-structure/api/degree.api";
import { useSelectedAcademicYear } from "../../tenant-settings/model/selected-academic-year-provider";
import {
  ArrowLeft,
  Banknote,
  BookOpen,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  Eye,
  FileText,
  GraduationCap,
  KeyRound,
  LoaderCircle,
  MoreHorizontal,
  NotebookPen,
  Pencil,
  Trash2,
  Upload,
  UserRound,
  UserPlus,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { LucideIcon } from "lucide-react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import {
  listClasses,
  listPrograms,
  listSections,
} from "../../academic-structure/api/academic-structure.api";
import { getFinanceReceipt, listFinancePayments } from "../../finance/api/finance-operations.api";
import type {
  FeeOrder,
  FinancePayment,
  FinanceReceipt,
} from "../../finance/model/finance-operations.types";
import {
  changeStudentEnrollment,
  createCampusTransfer,
  createStudentNote,
  getStudentAcademicProgress,
  getStudent,
  listCampusTransfers,
  listStudentNotes,
  provisionPortalAccount,
  resetPortalPassword,
  updateStudent,
  updateStudentNote,
  type CampusTransfer,
  type StudentAcademicProgress,
  type StudentNote,
  type StudentPortalAccess,
  type UpdateStudentInput,
} from "../api/students.api";
import type { Student } from "../model/student.types";
import {
  admissionPhotoFileId,
  hasOpaqueAdmissionFileField,
  legacyAdmissionPhotoFileId,
} from "../lib/admission-photo";
import { ErrorState, LoadingState } from "../../../shared/ui/page-state";
import {
  deleteFile,
  getFileDownloadUrl,
  listFiles,
  uploadFile,
  type StoredFile,
} from "../../storage/api/files.api";
import type {
  AcademicClass,
  Section,
  Program,
} from "../../academic-structure/model/academic-structure.types";
import {
  academicClassOptionLabel,
  withProgramContext,
} from "../../academic-structure/model/class-options";
import { Modal } from "../../../shared/ui/modal";
import { Button } from "../../../shared/ui/button";
import { Input } from "../../../shared/ui/input";
import { Label } from "../../../shared/ui/label";
import { DateInput } from "../../../shared/ui/date-input";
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
import { cn } from "../../../shared/ui/utils";
import {
  downloadReceiptPdf,
  printReceiptPdf,
  type ReceiptDownloadStage,
} from "../../finance/lib/receipt-document";
import { studentDirectoryPath } from "../model/student-routes";
import {
  studentDocumentDisplayName,
  studentDocumentUploadName,
} from "../lib/student-document-name";
import {
  downloadStudentDocument,
  listStudentDocuments,
} from "../../student-documents/api/student-documents.api";
import type { StudentDocument } from "../../student-documents/model/student-document.types";
import { listTenantTemplates } from "../../tenant-settings/api/settings.api";
import type { Campus } from "../../tenant-settings/model/settings.types";
import { hasSessionPermission } from "../../session/api/session.api";
import { DegreeStatement } from "../../examinations/ui/degree-statement";
import { friendlyApiMessage } from "../../../shared/api/api-error";
import { yearLabel } from "../../academic-promotions/promotion";
import { useSession } from "../../session/model/session-provider";
import { loadStudentProfileData } from "../lib/student-profile-data";
import { StudentPaymentHistoryPanel } from "./student-payment-history-panel";

type Tab =
  | "summary"
  | "academic"
  | "grading"
  | "attendance"
  | "finance"
  | "documents"
  | "timeline"
  | "notes";

const tabLabels: Record<Tab, { label: string; icon: LucideIcon }> = {
  summary: { label: "Summary", icon: UserRound },
  academic: { label: "Academic", icon: GraduationCap },
  grading: { label: "Grading", icon: BookOpen },
  attendance: { label: "Attendance", icon: Calendar },
  finance: { label: "Fee Payments", icon: CreditCard },
  documents: { label: "Documents", icon: FileText },
  timeline: { label: "Timeline", icon: Clock },
  notes: { label: "Notes", icon: Pencil },
};

const studentDocumentTypes = [
  ["IDENTITY", "Identity proof"],
  ["BIRTH_CERTIFICATE", "Birth certificate"],
  ["TRANSFER_CERTIFICATE", "Transfer certificate"],
  ["PREVIOUS_MARKS_CARD", "Previous marks card"],
  ["CASTE_CERTIFICATE", "Caste certificate"],
  ["INCOME_CERTIFICATE", "Income certificate"],
  ["MEDICAL_RECORD", "Medical record"],
  ["PHOTOGRAPH", "Student photograph"],
  ["OTHER", "Other document"],
] as const;

const money = (minor: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(minor / 100);

const dateStr = (value?: string) =>
  value
    ? new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", year: "numeric" }).format(
        new Date(value),
      )
    : "—";

function openPrintableReceipt(receipt: FinanceReceipt) {
  printReceiptPdf(receipt);
}

export function StudentProfile() {
  const { selectedAcademicYearId } = useSelectedAcademicYear();
  const { studentId } = useParams();
  return <YearProfile key={studentId + "-" + selectedAcademicYearId} />;
}
function YearProfile() {
  const [historical, setHistorical] = useState(false);
  const { studentId = "" } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { session } = useSession();
  const canUpdateStudent = !historical && hasSessionPermission(session, "academics.student.update");
  const canTransfer =
    !historical && hasSessionPermission(session, "academics.campus-transfer.create");
  const canReadTransfers = hasSessionPermission(session, "academics.campus-transfer.read");
  const [placements, setPlacements] = useState<PlacementHistory[] | null>(null);
  const [pastLabels, setPastLabels] = useState(new Map<string, string>());
  const [previousDues, setPreviousDues] = useState<FeeOrder[]>([]);
  const campusVersion = useRef(0);
  const canEnroll = hasSessionPermission(session, "academics.enrollment.create");
  const canReadStudentAccess = hasSessionPermission(session, "identity.student-access.read");
  const canReadStudentFiles = hasSessionPermission(session, "storage.files.read");
  const canReadPrograms = hasSessionPermission(session, "academics.programs.read");
  const canReadClasses = hasSessionPermission(session, "academics.classes.read");
  const canReadSections = hasSessionPermission(session, "academics.sections.read");
  const canReadFeeOrders = hasSessionPermission(session, "finance.fee-order.read");
  const canReadStudentNotes = hasSessionPermission(session, "academics.student-note.read");
  const canReadCampuses = hasSessionPermission(session, "settings.campuses.read");
  const canReadAdmissionApplication = hasSessionPermission(session, "admissions.application.read");
  const canReadAcademicProgress =
    hasSessionPermission(session, "academics.student.read") &&
    hasSessionPermission(session, "academics.attendance.read") &&
    hasSessionPermission(session, "academics.assessment.read");
  const canCreateStudentFiles = hasSessionPermission(session, "storage.files.create");
  const canDeleteStudentFiles = hasSessionPermission(session, "storage.files.delete");
  const canManageStudentAccess = hasSessionPermission(session, "identity.student-access.manage");
  const canResetStudentAccess = hasSessionPermission(
    session,
    "identity.student-access.reset-password",
  );
  const { academicYears, selectedAcademicYearId } = useSelectedAcademicYear();
  const [semesterHistory, setSemesterHistory] = useState<Enrollment[] | null>(null);
  const [tab, setTab] = useState<Tab>("summary");
  const [academicSubTab, setAcademicSubTab] = useState<"SUBJECTS" | "HISTORY" | "DOCS">("SUBJECTS");
  const [student, setStudent] = useState<Student | null>(null);
  const canChangeEnrollment =
    !historical &&
    canEnroll &&
    student?.status === "ACTIVE" &&
    student.enrollment.status === "ACTIVE";
  const canCollectFees = hasSessionPermission(session, "finance.payment.collect");
  const [withdrawing, setWithdrawing] = useState(false);
  const [exitReason, setExitReason] = useState("");
  const [exitError, setExitError] = useState("");
  const [exitBusy, setExitBusy] = useState(false);
  const yearName = (id: string) => {
    const y = academicYears.find((year) => year.id === id);
    return y ? yearLabel(y) : undefined;
  };
  const [profilePhotoUrl, setProfilePhotoUrl] = useState("");
  const [portalAccess, setPortalAccess] = useState<StudentPortalAccess | null>(null);
  const [portalAction, setPortalAction] = useState<"STUDENT" | "PARENT" | null>(null);
  const [portalEmail, setPortalEmail] = useState("");
  const [provisioningPortal, setProvisioningPortal] = useState(false);
  const [issuedCredentials, setIssuedCredentials] = useState<{
    loginId: string;
    temporaryPassword: string;
    label: string;
  } | null>(null);
  const [orders, setOrders] = useState<FeeOrder[]>([]);
  const [payments, setPayments] = useState<FinancePayment[]>([]);
  const [paymentsLoading, setPaymentsLoading] = useState(false);
  const [paymentHistoryError, setPaymentHistoryError] = useState<string | null>(null);
  const [tabDataRetry, setTabDataRetry] = useState(0);
  const [academicProgress, setAcademicProgress] = useState<StudentAcademicProgress | null>(null);
  const [academicProgressLoading, setAcademicProgressLoading] = useState(false);
  const [programs, setPrograms] = useState<Program[]>([]);
  const [labels, setLabels] = useState({
    program: "—",
    academicClass: "—",
    section: "—",
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [downloadingReceiptId, setDownloadingReceiptId] = useState<string | null>(null);
  const [receiptDownloadStage, setReceiptDownloadStage] = useState<ReceiptDownloadStage | null>(
    null,
  );
  const [documents, setDocuments] = useState<StoredFile[]>([]);
  const [issuedDocuments, setIssuedDocuments] = useState<StudentDocument[]>([]);
  const [notes, setNotes] = useState<StudentNote[]>([]);
  const [campusTransfers, setCampusTransfers] = useState<CampusTransfer[]>([]);
  const loadedResources = useRef(new Set<string>());
  const [noteBody, setNoteBody] = useState("");
  const [editingNoteId, setEditingNoteId] = useState("");
  const [savingNote, setSavingNote] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [deletingDocumentId, setDeletingDocumentId] = useState("");
  const [pendingDocument, setPendingDocument] = useState<File | null>(null);
  const [documentType, setDocumentType] = useState("IDENTITY");
  const [classes, setClasses] = useState<AcademicClass[]>([]);
  const [sections, setSections] = useState<Section[]>([]);
  const [campuses, setCampuses] = useState<Campus[]>([]);
  const [targetCampusId, setTargetCampusId] = useState("");
  const [targetPrograms, setTargetPrograms] = useState<Program[]>([]);
  const [targetClasses, setTargetClasses] = useState<AcademicClass[]>([]);
  const [targetSections, setTargetSections] = useState<Section[]>([]);
  const [editingEnrollment, setEditingEnrollment] = useState(false);
  const [classId, setClassId] = useState("");
  const [sectionId, setSectionId] = useState("");
  const [changeReason, setChangeReason] = useState("");
  const [savingEnrollment, setSavingEnrollment] = useState(false);
  const [editingStudent, setEditingStudent] = useState(false);
  const [savingStudent, setSavingStudent] = useState(false);
  const [profileDetailsLoading, setProfileDetailsLoading] = useState(true);
  const [profileDetailIssues, setProfileDetailIssues] = useState<string[]>([]);
  const [studentDraft, setStudentDraft] = useState<UpdateStudentInput>({
    name: "",
    dateOfBirth: null,
    gender: null,
    phone: "",
    email: null,
    address: null,
    guardianName: "",
    guardianPhone: null,
    guardianRelation: null,
  });

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      setProfileDetailsLoading(true);
      setProfileDetailIssues([]);
      let record = await getStudent(studentId);
      const useHistory =
        !!selectedAcademicYearId && selectedAcademicYearId !== record.enrollment.academicYearId;
      if (useHistory) {
        const campusId = record.enrollment.campusId;
        const match = (await getEnrollmentHistory(studentId))
          .filter(
            (item) =>
              item.campusId === campusId &&
              item.academicYearId === selectedAcademicYearId &&
              item.status !== "CANCELLED",
          )
          .sort((x, y) => Date.parse(y.enrolledAt) - Date.parse(x.enrolledAt))[0];
        if (!match)
          throw new Error(
            "No placement in this campus for the selected academic year. Choose a different year.",
          );
        record = { ...record, enrollment: { ...match, isClassRepresentative: false } };
      }
      setHistorical(useHistory);
      loadedResources.current.clear();
      setSemesterHistory(null);
      setPlacements(null);
      setPastLabels(new Map());
      setPreviousDues([]);
      setAcademicProgress(null);
      setAcademicProgressLoading(false);
      setStudent(record);
      setLoading(false);
      setLabels({ program: "Loading…", academicClass: "Loading…", section: "Loading…" });
      setOrders([]);
      setPayments([]);
      setPaymentsLoading(false);
      setPaymentHistoryError(null);
      setDocuments([]);
      setIssuedDocuments([]);
      setPortalAccess(null);
      const profileData = await loadStudentProfileData(record, {
        readPrograms: canReadPrograms,
        readClasses: canReadClasses,
        readSections: canReadSections,
        readFeeOrders: canReadFeeOrders,
        readCampuses: canReadCampuses,
        readStudentAccess: canReadStudentAccess,
        readAdmissionApplication: canReadAdmissionApplication,
        readStudentFiles: canReadStudentFiles,
      });
      if (canReadStudentFiles && !profileData.issues.includes("student documents"))
        loadedResources.current.add("files");
      setProfilePhotoUrl("");
      const studentPhoto = profileData.files.find(
        (file) =>
          /photo|photograph|portrait/i.test(
            `${file.metadata?.documentType ?? ""} ${file.metadata?.documentLabel ?? ""}`,
          ) && file.contentType.startsWith("image/"),
      );
      let photoFileId =
        studentPhoto?.id ??
        admissionPhotoFileId(
          profileData.application?.documents,
          profileData.application?.customFields,
        );
      if (
        !photoFileId &&
        profileData.application?.templateId &&
        hasOpaqueAdmissionFileField(
          profileData.application.documents,
          profileData.application.customFields,
        )
      ) {
        const templates = await listTenantTemplates().catch(() => []);
        const templateFields = templates.find(
          (item) => item.id === profileData.application?.templateId,
        )?.fields;
        photoFileId = legacyAdmissionPhotoFileId(
          profileData.application.documents,
          profileData.application.customFields,
          templateFields,
        );
      }
      if (photoFileId) {
        try {
          setProfilePhotoUrl(await getFileDownloadUrl(photoFileId));
        } catch {
          setProfilePhotoUrl("");
        }
      }
      setOrders(
        profileData.feeOrders.filter(
          (row) =>
            row.campusId === record.enrollment.campusId &&
            row.academicYearId === record.enrollment.academicYearId &&
            !["CLOSED", "CANCELLED"].includes(row.status),
        ),
      );
      setPreviousDues(
        profileData.feeOrders.filter(
          (row) =>
            (row.campusId !== record.enrollment.campusId ||
              row.academicYearId !== record.enrollment.academicYearId) &&
            (academicYears.find((y) => y.id === row.academicYearId)?.startDate ?? "") <=
              (academicYears.find((y) => y.id === record.enrollment.academicYearId)?.startDate ??
                "9999") &&
            row.balanceMinor > 0 &&
            ["OPEN", "PARTIALLY_PAID"].includes(row.status),
        ),
      );
      setPayments([]);
      setDocuments(profileData.files);
      setIssuedDocuments([]);
      setClasses(profileData.classes);
      setSections(profileData.sections);
      setPrograms(profileData.programs);
      setCampuses(profileData.campuses);
      setNotes([]);
      setCampusTransfers([]);
      setPortalAccess(profileData.portalAccess);
      setProfileDetailIssues(profileData.issues);
      setLabels({
        program: profileData.issues.includes("academic programs")
          ? "Unavailable"
          : (profileData.programs.find((item) => item.id === record.enrollment.programId)?.name ??
            "—"),
        academicClass: profileData.issues.includes("classes")
          ? "Unavailable"
          : (profileData.classes.find((item) => item.id === record.enrollment.classId)?.name ??
            "—"),
        section: profileData.issues.includes("sections")
          ? "Unavailable"
          : (profileData.sections.find((item) => item.id === record.enrollment.sectionId)?.name ??
            "Not assigned"),
      });
    } catch (value) {
      setError(value instanceof Error ? value.message : "Unable to load student profile");
    } finally {
      setLoading(false);
      setProfileDetailsLoading(false);
    }
  }, [
    canReadAdmissionApplication,
    canReadCampuses,
    canReadClasses,
    canReadFeeOrders,
    canReadPrograms,
    canReadSections,
    canReadStudentAccess,
    canReadStudentFiles,
    studentId,
    academicYears,
    selectedAcademicYearId,
  ]);

  async function saveNote() {
    if (!noteBody.trim()) return;
    setSavingNote(true);
    setError(null);
    try {
      if (editingNoteId) {
        const saved = await updateStudentNote(editingNoteId, noteBody);
        setNotes((current) => current.map((item) => (item.id === saved.id ? saved : item)));
      } else {
        const saved = await createStudentNote(studentId, noteBody);
        setNotes((current) => [saved, ...current]);
      }
      setNoteBody("");
      setEditingNoteId("");
    } catch (value) {
      setError(value instanceof Error ? value.message : "Unable to save student note");
    } finally {
      setSavingNote(false);
    }
  }

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!student || tab === "summary") return;
    let active = true;
    const required = new Set<string>();
    if (tab === "finance" || tab === "timeline") required.add("payments");
    if (canReadAcademicProgress && (tab === "grading" || tab === "attendance"))
      required.add("academicProgress");
    if (canReadStudentFiles && (tab === "documents" || tab === "timeline")) {
      required.add("files");
    }
    if (
      tab === "documents" ||
      tab === "timeline" ||
      (tab === "academic" && academicSubTab === "DOCS")
    ) {
      required.add("issuedDocuments");
    }
    if (tab === "notes" || tab === "timeline") required.add("notes");
    if (canReadTransfers && (tab === "academic" || tab === "timeline")) required.add("transfers");
    if (
      ((tab === "academic" && academicSubTab === "HISTORY") ||
        (tab === "finance" && previousDues.length > 0)) &&
      !student.enrollment.degree
    )
      required.add("placements");
    if (tab === "academic" && academicSubTab === "HISTORY" && student.enrollment.degree)
      required.add("degreeHistory");
    const missing = [...required].filter((key) => !loadedResources.current.has(key));
    if (!missing.length) return;
    if (missing.includes("academicProgress")) setAcademicProgressLoading(true);
    if (missing.includes("payments")) {
      setPaymentsLoading(true);
      setPaymentHistoryError(null);
    }

    const requests = missing.map(async (key) => {
      if (key === "payments") {
        try {
          const rows = await listFinancePayments({
            includeTransferReceipts: true,
            limit: 200,
            studentId: student.id,
            campusId: student.enrollment.campusId,
            academicYearId: student.enrollment.academicYearId,
          });
          if (active) setPayments(rows);
        } catch (value) {
          if (active)
            setPaymentHistoryError(
              value instanceof Error ? value.message : "Unable to load payment history",
            );
          throw value;
        }
      } else if (key === "academicProgress") {
        const progress = await getStudentAcademicProgress(
          student.id,
          student.enrollment.academicYearId,
        );
        if (active) setAcademicProgress(progress);
      } else if (key === "files") {
        const rows = await listFiles({
          scopeType: "STUDENT",
          scopeId: student.id,
          status: "AVAILABLE",
        });
        if (active) setDocuments(rows);
      } else if (key === "issuedDocuments") {
        const rows = await listStudentDocuments({ studentId: student.id });
        if (active) setIssuedDocuments(rows);
      } else if (key === "notes") {
        const rows = await listStudentNotes(student.id);
        if (active) setNotes(rows);
      } else if (key === "placements") {
        const history = await getEnrollmentHistory(student.id).catch((error) => {
          if (active) setPlacements([]);
          throw error;
        });
        const previous = [
          ...new Set(
            history.map((row) => row.campusId).filter((id) => id !== student.enrollment.campusId),
          ),
        ];
        const groups = await Promise.all(
          previous.map(async (id) => [
            ...(canReadClasses ? await listClasses(id).catch(() => []) : []),
            ...(canReadSections ? await listSections(id).catch(() => []) : []),
          ]),
        );
        if (active) {
          setPastLabels(new Map(groups.flat().map((row) => [row.id, row.name])));
          setPlacements(history.reverse());
        }
      } else if (key === "degreeHistory") {
        const rows = await loadDegreeHistory(student.id);
        if (active) setSemesterHistory(rows);
      } else if (key === "transfers") {
        const rows = await listCampusTransfers(student.id);
        if (active) setCampusTransfers(rows);
      }
      if (active) loadedResources.current.add(key);
    });

    void Promise.all(requests)
      .catch((value) => {
        if (active)
          setError(value instanceof Error ? value.message : "Unable to load student tab details");
      })
      .finally(() => {
        if (active) {
          setAcademicProgressLoading(false);
          if (missing.includes("payments")) setPaymentsLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [
    academicSubTab,
    canReadAcademicProgress,
    canReadStudentFiles,
    canReadTransfers,
    canReadClasses,
    canReadSections,
    student,
    tab,
    tabDataRetry,
    previousDues.length,
  ]);

  function priorSection(order: FeeOrder) {
    const history = placements?.find(
      (e) =>
        e.academicYearId === order.academicYearId &&
        e.campusId === order.campusId &&
        e.classId === order.classId,
    );
    // The annual order can predate section assignment. Show the last placement for that class and year.
    const id = history ? history.sectionId : order.sectionId;
    if (!id) return history ? "Section unassigned" : undefined;
    return (sections.find((s) => s.id === id)?.name ?? pastLabels.get(id))?.replace(
      /^(?!section\b)/i,
      "Section ",
    );
  }
  const totals = useMemo(
    () =>
      orders.reduce(
        (result, order) => ({
          total: result.total + order.totalMinor,
          paid: result.paid + order.paidMinor,
          credit: result.credit + (order.transferCreditMinor ?? 0),
          residual: result.residual + (order.residualTransferCreditMinor ?? 0),
          balance: result.balance + order.balanceMinor,
        }),
        { total: 0, paid: 0, credit: 0, residual: 0, balance: 0 },
      ),
    [orders],
  );

  async function receiptAction(paymentId: string, action: "print" | "download") {
    if (action === "download") {
      setError(null);
      setDownloadingReceiptId(paymentId);
      try {
        await downloadReceiptPdf(paymentId, "student", setReceiptDownloadStage);
      } catch (value) {
        setError(value instanceof Error ? value.message : "Unable to download receipt");
      } finally {
        setDownloadingReceiptId(null);
        setReceiptDownloadStage(null);
      }
      return;
    }

    try {
      const receipt = await getFinanceReceipt(paymentId);
      openPrintableReceipt(receipt);
    } catch (value) {
      setError(value instanceof Error ? value.message : "Unable to create receipt");
    }
  }

  function beginCollection(order: FeeOrder) {
    const collectionPath = location.pathname.startsWith("/accountant/")
      ? "/accountant/collections"
      : "/admin/finance/collections";
    navigate(
      `${collectionPath}?studentId=${encodeURIComponent(order.studentId)}&campusId=${encodeURIComponent(order.campusId)}&academicYearId=${encodeURIComponent(order.academicYearId)}&orderId=${encodeURIComponent(order.id)}`,
    );
  }

  function beginEnrollmentChange() {
    if (!student) return;
    campusVersion.current++;
    setTargetCampusId(student.enrollment.campusId);
    setTargetPrograms(programs);
    setTargetClasses(classes);
    setTargetSections(sections);
    setClassId(student.enrollment.classId);
    setSectionId(student.enrollment.sectionId ?? "");
    setChangeReason("");
    setError(null);
    setEditingEnrollment(true);
  }

  function beginStudentEdit() {
    if (!student) return;
    setStudentDraft({
      name: student.name,
      dateOfBirth: student.dateOfBirth?.slice(0, 10) ?? null,
      gender: student.gender ?? null,
      phone: student.phone,
      email: student.email ?? null,
      address: student.address ?? null,
      guardianName: student.guardian.name ?? "",
      guardianPhone: student.guardian.phone ?? null,
      guardianRelation: student.guardian.relation ?? null,
    });
    setError(null);
    setEditingStudent(true);
  }

  async function saveStudentDetails() {
    if (!student) return;
    try {
      setSavingStudent(true);
      setError(null);
      const updated = await updateStudent(student.id, studentDraft);
      setStudent(updated);
      setEditingStudent(false);
    } catch (value) {
      setError(value instanceof Error ? value.message : "Unable to update student details");
    } finally {
      setSavingStudent(false);
    }
  }

  async function createPortalLogin() {
    if (!student || !portalAction) return;
    try {
      setProvisioningPortal(true);
      setError(null);
      const result = await provisionPortalAccount({
        studentId: student.id,
        accountType: portalAction,
        ...(portalAction === "PARENT" && portalEmail.trim() ? { email: portalEmail.trim() } : {}),
        ...(portalAction === "PARENT" && student.guardian.name
          ? { displayName: student.guardian.name }
          : {}),
      });
      setPortalAccess((current) => ({
        ...current,
        ...(portalAction === "STUDENT"
          ? { studentAccount: result.account }
          : { parentAccount: result.account }),
      }));
      setPortalAction(null);
      setPortalEmail("");
      if (result.temporaryPassword) {
        setIssuedCredentials({
          loginId: result.account.loginId,
          temporaryPassword: result.temporaryPassword,
          label: result.account.displayName,
        });
      }
    } catch (value) {
      setError(value instanceof Error ? value.message : "Unable to create portal login");
    } finally {
      setProvisioningPortal(false);
    }
  }

  async function resetLoginPassword(accountId: string) {
    try {
      setProvisioningPortal(true);
      setError(null);
      const result = await resetPortalPassword(accountId);
      setPortalAccess((current) => ({
        ...current,
        ...(result.account.accountType === "STUDENT"
          ? { studentAccount: result.account }
          : { parentAccount: result.account }),
      }));
      setIssuedCredentials({
        loginId: result.account.loginId,
        temporaryPassword: result.temporaryPassword,
        label: result.account.displayName,
      });
    } catch (value) {
      setError(value instanceof Error ? value.message : "Unable to reset portal password");
    } finally {
      setProvisioningPortal(false);
    }
  }

  async function selectTargetCampus(cId: string) {
    const version = ++campusVersion.current;
    setTargetPrograms([]);
    setTargetClasses([]);
    setTargetSections([]);
    setTargetCampusId(cId);
    setClassId("");
    setSectionId("");
    if (!cId) {
      setTargetPrograms([]);
      setTargetClasses([]);
      setTargetSections([]);
      return;
    }
    try {
      const [programRows, classRows, sectionRows] = await Promise.all([
        listPrograms(cId),
        listClasses(cId),
        listSections(cId),
      ]);
      if (version !== campusVersion.current) return;
      setTargetPrograms(programRows);
      setTargetClasses(classRows);
      setTargetSections(sectionRows);
    } catch (value) {
      setError(value instanceof Error ? value.message : "Unable to load campus structure");
    }
  }

  async function saveEnrollmentChange() {
    if (!student) return;
    try {
      setSavingEnrollment(true);
      setError(null);
      if (targetCampusId !== student.enrollment.campusId) {
        const transfer = await createCampusTransfer({
          studentId: student.id,
          targetCampusId,
          academicYearId: student.enrollment.academicYearId,
          targetClassId: classId,
          ...(sectionId ? { targetSectionId: sectionId } : {}),
          effectiveAt: new Date().toISOString(),
          reason: changeReason.trim(),
          clientRequestId: crypto.randomUUID(),
        });
        setCampusTransfers((current) => [transfer, ...current]);
        setEditingEnrollment(false);
        if (location.pathname.startsWith("/admin/") && canReadTransfers)
          navigate("/admin/campus-transfers");
        else setTab("timeline");
        return;
      }
      const record = await changeStudentEnrollment(student.id, {
        expectedEnrollmentId: student.enrollment.id,
        campusId: targetCampusId,
        academicYearId: student.enrollment.academicYearId,
        classId,
        ...(sectionId ? { sectionId } : {}),
        reason: changeReason.trim(),
      });
      loadedResources.current.delete("placements");
      setPlacements(null);
      setStudent(record);
      setPrograms(targetPrograms);
      setClasses(targetClasses);
      setSections(targetSections);
      setLabels({
        program:
          targetPrograms.find((item) => item.id === record.enrollment.programId)?.name ?? "—",
        academicClass:
          targetClasses.find((item) => item.id === record.enrollment.classId)?.name ?? "—",
        section:
          targetSections.find((item) => item.id === record.enrollment.sectionId)?.name ??
          "Not assigned",
      });
      setEditingEnrollment(false);
    } catch (value) {
      setError(value instanceof Error ? value.message : "Unable to change enrollment");
    } finally {
      setSavingEnrollment(false);
    }
  }

  async function addDocument() {
    if (!student || !pendingDocument) return;
    try {
      setUploading(true);
      setError(null);
      const displayLabel =
        studentDocumentTypes.find(([value]) => value === documentType)?.[1] ?? "Student document";
      const uploadName = studentDocumentUploadName(
        student.name,
        displayLabel,
        new Date(),
        pendingDocument.name,
      );
      const stored = await uploadFile({
        file: new File([pendingDocument], uploadName, { type: pendingDocument.type }),
        scopeType: "STUDENT",
        scopeId: student.id,
        metadata: {
          documentType,
          documentLabel: displayLabel,
        },
      });
      if (documentType === "PHOTOGRAPH" && stored.contentType.startsWith("image/"))
        setProfilePhotoUrl(await getFileDownloadUrl(stored.id));
      setDocuments(
        await listFiles({
          scopeType: "STUDENT",
          scopeId: student.id,
          status: "AVAILABLE",
        }),
      );
      setPendingDocument(null);
    } catch (value) {
      setError(value instanceof Error ? value.message : "Unable to upload document");
    } finally {
      setUploading(false);
    }
  }

  async function removeDocument(file: StoredFile) {
    if (!student) return;
    try {
      setDeletingDocumentId(file.id);
      setError(null);
      await deleteFile(file.id);
      setDocuments((current) => current.filter((item) => item.id !== file.id));
      if (file.metadata?.documentType === "PHOTOGRAPH") setProfilePhotoUrl("");
    } catch (value) {
      setError(value instanceof Error ? value.message : "Unable to delete document");
    } finally {
      setDeletingDocumentId("");
    }
  }

  async function openDocument(file: StoredFile) {
    try {
      const url = await getFileDownloadUrl(file.id);
      window.open(url, "_blank", "noopener,noreferrer");
    } catch (value) {
      setError(value instanceof Error ? value.message : "Unable to retrieve document link");
    }
  }

  if (loading) return <LoadingState label="Loading student details profile" />;
  if (error && !student) return <ErrorState message={error} retry={() => void load()} />;
  if (!student) return null;

  const currentCampusName = profileDetailsLoading
    ? "Loading…"
    : profileDetailIssues.includes("campus list")
      ? "Unavailable"
      : (campuses.find((c) => c.id === student.enrollment.campusId)?.name ?? "—");
  const feeOrdersUnavailable = profileDetailIssues.includes("fee orders");
  const feeSummaryValue = (minor: number) =>
    profileDetailsLoading ? "Loading…" : feeOrdersUnavailable ? "Unavailable" : money(minor);
  const openOrders = orders.filter(
    (o) => o.balanceMinor > 0 && !["PAID", "CLOSED", "CANCELLED"].includes(o.status),
  );
  const profileActions: Array<{
    label: string;
    icon: LucideIcon;
    action: () => void;
  }> = [
    ...(canChangeEnrollment && canUpdateStudent
      ? [
          {
            label: "Withdraw student",
            icon: GraduationCap,
            action: () => {
              setExitReason("");
              setExitError("");
              setWithdrawing(true);
            },
          },
        ]
      : []),
    ...(canChangeEnrollment
      ? [{ label: "Change class or campus", icon: GraduationCap, action: beginEnrollmentChange }]
      : []),
    ...(canReadFeeOrders
      ? [{ label: "Open fee payments", icon: CreditCard, action: () => setTab("finance") }]
      : []),
    ...(canReadStudentFiles
      ? [{ label: "Open documents", icon: FileText, action: () => setTab("documents") }]
      : []),
    ...(canReadStudentNotes
      ? [{ label: "Open internal notes", icon: NotebookPen, action: () => setTab("notes") }]
      : []),
  ];
  const directoryPath = studentDirectoryPath(location.pathname);
  const returnTo = (location.state as { from?: string } | null)?.from ?? directoryPath;

  return (
    <section className="@container/profile space-y-5 pb-12">
      <div className="flex flex-wrap items-center gap-3 text-xs">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => navigate(returnTo)}
          className="h-8 shrink-0 gap-1.5 border-slate-300 font-bold"
        >
          <ArrowLeft size={14} /> Back
        </Button>
        <div className="flex min-w-0 items-center gap-2 text-slate-500 font-medium">
          <Link to={directoryPath} className="hover:text-slate-900 transition-colors">
            Students
          </Link>
          <span>›</span>
          <span className="hover:text-slate-900">Student Management</span>
          <span>›</span>
          <span className="text-slate-900 font-bold">Student Details</span>
        </div>
      </div>

      {!canUpdateStudent ? (
        <div className="rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-600">
          {historical
            ? "Showing the placement and fees for the selected academic year. Switch to the latest placement to edit student details."
            : "View-only access. You can review this profile but cannot change it."}
        </div>
      ) : null}

      {profileDetailsLoading || profileDetailIssues.length > 0 ? (
        <div
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950"
          role="status"
          aria-live="polite"
        >
          <p className="min-w-0">
            {profileDetailsLoading
              ? "Loading academic, fee and account details…"
              : `Some related details could not be loaded: ${profileDetailIssues.join(", ")}.`}
          </p>
          {!profileDetailsLoading ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={loading}
              onClick={() => void load()}
              className="shrink-0 border-amber-300 bg-white"
            >
              Retry details
            </Button>
          ) : null}
        </div>
      ) : null}

      <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-2xs">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex min-w-0 items-center gap-4">
            <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-slate-900 text-lg font-extrabold text-white">
              {profilePhotoUrl ? (
                <img
                  src={profilePhotoUrl}
                  alt={`${student.name} profile`}
                  className="h-full w-full object-cover"
                />
              ) : (
                student.name.substring(0, 2).toUpperCase()
              )}
            </div>
            <div className="min-w-0 space-y-2">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="truncate text-2xl font-extrabold text-slate-950">{student.name}</h1>
                <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-[10px] font-extrabold uppercase text-emerald-800">
                  {student.status}
                </span>
              </div>
              <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-slate-600">
                <span>
                  Roll No.{" "}
                  <strong className="text-slate-900">
                    {student.enrollment.rollNumber || "Not assigned"}
                  </strong>
                </span>
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 lg:justify-end">
            {canUpdateStudent ? (
              <Button
                variant="outline"
                size="sm"
                onClick={beginStudentEdit}
                className="h-9 text-xs font-bold border-slate-300"
              >
                <Pencil size={13} /> Edit Student
              </Button>
            ) : null}
            <details className="relative">
              <summary className="flex h-9 cursor-pointer list-none items-center gap-2 rounded-md border border-slate-300 bg-white px-3 text-xs font-bold text-slate-800 hover:bg-slate-50 [&::-webkit-details-marker]:hidden">
                <MoreHorizontal size={15} /> More Actions
              </summary>
              <div className="absolute left-0 top-full z-50 mt-2 w-64 max-w-[calc(100vw-2rem)] overflow-hidden rounded-md border border-slate-200 bg-white py-1 shadow-xl lg:left-auto lg:right-0">
                {profileActions.map(({ label, icon: Icon, action }) => (
                  <button
                    key={label}
                    type="button"
                    aria-label={label}
                    onClick={(event) => {
                      action();
                      event.currentTarget.closest("details")?.removeAttribute("open");
                    }}
                    className="flex w-full items-center gap-3 px-3 py-2.5 text-left text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Icon size={15} className="text-brand-700" /> {label}
                  </button>
                ))}
              </div>
            </details>
          </div>
        </div>
        <dl className="mt-5 grid gap-3 border-t border-slate-200 pt-4 sm:grid-cols-2 xl:grid-cols-4">
          {[
            ["Campus", currentCampusName],
            ["Program", labels.program],
            [
              "Class and section",
              `${labels.academicClass}${labels.section !== "Not assigned" ? ` - ${labels.section}` : ""}`,
            ],
            ["Registration No.", student.registrationNumber || "Not assigned"],
            ...(student.enrollment.degree
              ? [
                  ["Admission batch", student.enrollment.degree.batchName],
                  ["Year of study", String(student.enrollment.degree.studyYear)],
                  ["Semester", String(student.enrollment.degree.semesterNumber)],
                ]
              : []),
          ].map(([label, value]) => (
            <div key={label} className="min-w-0">
              <dt className="text-[10px] font-bold uppercase text-slate-400">{label}</dt>
              <dd className="mt-1 truncate text-sm font-bold text-slate-900">{value}</dd>
            </div>
          ))}
        </dl>
      </div>

      {/* 8 Tab Navigation Bar */}
      <div
        role="group"
        aria-label="Student profile sections"
        className={cn(
          "flex flex-wrap items-stretch gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-2xs",
          canReadStudentFiles &&
            canReadFeeOrders &&
            canReadStudentNotes &&
            canReadAcademicProgress &&
            "grid grid-cols-2 @min-[540px]/profile:grid-cols-4 @min-[1030px]/profile:grid-cols-8",
        )}
      >
        {(Object.keys(tabLabels) as Tab[])
          .filter(
            (tabKey) =>
              (tabKey !== "documents" || canReadStudentFiles) &&
              (tabKey !== "finance" || canReadFeeOrders) &&
              (tabKey !== "notes" || canReadStudentNotes) &&
              ((tabKey !== "grading" && tabKey !== "attendance") || canReadAcademicProgress),
          )
          .map((tabKey) => {
            const isActive = tab === tabKey;
            const Icon = tabLabels[tabKey].icon;
            return (
              <button
                key={tabKey}
                type="button"
                aria-pressed={isActive}
                onClick={() => setTab(tabKey)}
                className={cn(
                  "flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-lg px-1.5 py-2 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap focus-visible:ring-2 focus-visible:ring-brand-500",
                  isActive
                    ? "bg-brand-50 text-brand-700 ring-1 ring-inset ring-brand-100"
                    : "text-slate-600 hover:text-slate-900 hover:bg-slate-50",
                )}
              >
                <Icon size={15} />
                <span>{tabLabels[tabKey].label}</span>
              </button>
            );
          })}
      </div>

      {/* TAB 1: SUMMARY VIEW */}
      {tab === "summary" && (
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_300px] gap-5">
          {/* Main Left Content Column */}
          <div className="space-y-5">
            {/* Top 4 Overview Cards Row */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 2xl:grid-cols-4">
              <div className="bg-white rounded-xl border border-slate-200 p-3.5 flex items-center gap-3 shadow-2xs">
                <div className="h-10 w-10 rounded-lg bg-brand-50 text-brand-600 flex items-center justify-center shrink-0">
                  <Calendar size={18} />
                </div>
                <div className="min-w-0 flex-1">
                  <span className="text-[10.5px] font-bold text-slate-400 block uppercase">
                    Admission Date
                  </span>
                  <strong className="block break-words text-xs font-extrabold text-slate-900">
                    {dateStr(student.createdAt)}
                  </strong>
                </div>
              </div>

              <div className="bg-white rounded-xl border border-slate-200 p-3.5 flex items-center gap-3 shadow-2xs">
                <div className="h-10 w-10 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                  <BookOpen size={18} />
                </div>
                <div className="min-w-0 flex-1">
                  <span className="text-[10.5px] font-bold text-slate-400 block uppercase">
                    Current Class
                  </span>
                  <strong className="block break-words text-xs font-extrabold text-slate-900">
                    {labels.academicClass}
                  </strong>
                </div>
              </div>

              <div className="bg-white rounded-xl border border-slate-200 p-3.5 flex items-center gap-3 shadow-2xs">
                <div className="h-10 w-10 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center shrink-0">
                  <Building2 size={18} />
                </div>
                <div className="min-w-0 flex-1">
                  <span className="text-[10.5px] font-bold text-slate-400 block uppercase">
                    Campus
                  </span>
                  <strong className="block break-words text-xs font-extrabold text-slate-900">
                    {currentCampusName}
                  </strong>
                </div>
              </div>

              <div className="bg-white rounded-xl border border-slate-200 p-3.5 flex items-center gap-3 shadow-2xs">
                <div className="h-10 w-10 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                  <CheckCircle2 size={18} />
                </div>
                <div className="min-w-0 flex-1">
                  <span className="text-[10.5px] font-bold text-slate-400 block uppercase">
                    Status
                  </span>
                  <strong className="block break-words text-xs font-extrabold text-slate-900">
                    {student.status}
                  </strong>
                </div>
              </div>
            </div>

            {/* Personal Information & Academic Information Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Personal Information */}
              <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3 shadow-2xs">
                <h3 className="text-xs font-extrabold text-slate-900 border-b border-slate-100 pb-2">
                  Personal Information
                </h3>
                <div className="space-y-2 text-xs font-medium text-slate-800">
                  <div className="grid grid-cols-[100px_1fr]">
                    <span className="text-slate-400 font-bold">Full Name</span>
                    <span className="font-extrabold text-slate-900">: {student.name}</span>
                  </div>
                  <div className="grid grid-cols-[100px_1fr]">
                    <span className="text-slate-400 font-bold">Gender</span>
                    <span>: {student.gender || "—"}</span>
                  </div>
                  <div className="grid grid-cols-[100px_1fr]">
                    <span className="text-slate-400 font-bold">Date of Birth</span>
                    <span>: {dateStr(student.dateOfBirth)}</span>
                  </div>
                  <div className="grid grid-cols-[100px_1fr]">
                    <span className="text-slate-400 font-bold">Mobile</span>
                    <span>: {student.phone || "—"}</span>
                  </div>
                  <div className="grid grid-cols-[100px_1fr]">
                    <span className="text-slate-400 font-bold">Email</span>
                    <span>: {student.email || "—"}</span>
                  </div>
                  <div className="grid grid-cols-[100px_1fr]">
                    <span className="text-slate-400 font-bold">Address</span>
                    <span>: {student.address || "—"}</span>
                  </div>
                </div>
              </div>

              {/* Academic Information */}
              <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3 shadow-2xs">
                <h3 className="text-xs font-extrabold text-slate-900 border-b border-slate-100 pb-2">
                  Academic Information
                </h3>
                <div className="space-y-2 text-xs font-medium text-slate-800">
                  <div className="grid grid-cols-[110px_1fr]">
                    <span className="text-slate-400 font-bold">Class - Section</span>
                    <span className="font-bold text-slate-900">
                      : {labels.academicClass}{" "}
                      {labels.section !== "Not assigned" ? `- ${labels.section}` : ""}
                    </span>
                  </div>
                  <div className="grid grid-cols-[110px_1fr]">
                    <span className="text-slate-400 font-bold">Roll No</span>
                    <span className="font-mono">: {student.enrollment.rollNumber || "—"}</span>
                  </div>
                  <div className="grid grid-cols-[110px_1fr]">
                    <span className="text-slate-400 font-bold">Program</span>
                    <span>: {labels.program}</span>
                  </div>
                  <div className="grid grid-cols-[110px_1fr]">
                    <span className="text-slate-400 font-bold">Admission Type</span>
                    <span>: Regular</span>
                  </div>
                  <div className="grid grid-cols-[110px_1fr]">
                    <span className="text-slate-400 font-bold">Enrollment Date</span>
                    <span>: {dateStr(student.enrollment.enrolledAt)}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Parent / Guardian Info & Fee Summary */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Parent Details */}
              <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3 shadow-2xs">
                <h3 className="text-xs font-extrabold text-slate-900 border-b border-slate-100 pb-2">
                  Parent / Guardian Information
                </h3>
                <div className="p-3 rounded-lg border border-slate-200 bg-slate-50/50 space-y-1 text-xs">
                  <span className="text-[10px] font-extrabold text-brand-700 uppercase block">
                    {student.guardian?.relation || "Guardian"}
                  </span>
                  <strong className="block text-slate-900 font-bold">
                    {student.guardian?.name || "—"}
                  </strong>
                  <span className="text-[11px] text-slate-500 block">
                    {student.guardian?.phone || student.phone || "—"}
                  </span>
                </div>
              </div>

              {/* Fee Summary */}
              <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3 shadow-2xs">
                <h3 className="text-xs font-extrabold text-slate-900 border-b border-slate-100 pb-2">
                  Fee Summary
                </h3>
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="p-2.5 rounded-lg bg-emerald-50 text-emerald-900">
                    <span className="text-[10px] font-bold block text-emerald-700">
                      Total Payable
                    </span>
                    <strong className="text-xs font-black">{feeSummaryValue(totals.total)}</strong>
                  </div>
                  <div className="p-2.5 rounded-lg bg-brand-50 text-brand-900">
                    <span className="text-[10px] font-bold block text-brand-700">
                      Total applied
                    </span>
                    <strong className="text-xs font-black">
                      {feeSummaryValue(totals.paid + totals.credit)}
                    </strong>
                    {totals.credit > 0 && (
                      <span className="block">Paid here {feeSummaryValue(totals.paid)}</span>
                    )}
                    <TransferCredit included minor={totals.credit} residual={totals.residual} />
                  </div>
                  <div className="p-2.5 rounded-lg bg-amber-50 text-amber-900">
                    <span className="text-[10px] font-bold block text-amber-700">Balance Due</span>
                    <strong className="text-xs font-black">
                      {feeSummaryValue(totals.balance)}
                    </strong>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setTab("finance")}
                  className="text-xs font-bold text-brand-700 hover:underline block text-right pt-1 cursor-pointer"
                >
                  View Full Payment History →
                </button>
              </div>
            </div>
          </div>

          {/* Right Sidebar Column */}
          <div className="space-y-4">
            {/* Quick Actions Box */}
            <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3 shadow-2xs">
              <h3 className="text-xs font-extrabold text-slate-900 uppercase tracking-wide">
                Quick Actions
              </h3>
              <div className="space-y-1.5 text-xs font-bold">
                {canUpdateStudent ? (
                  <button
                    type="button"
                    onClick={beginStudentEdit}
                    className="w-full text-left p-2 rounded-lg hover:bg-slate-100 text-slate-700 flex items-center gap-2"
                  >
                    <Pencil size={14} className="text-brand-600" /> Edit Student
                  </button>
                ) : null}
                {canChangeEnrollment ? (
                  <button
                    type="button"
                    onClick={beginEnrollmentChange}
                    className="w-full text-left p-2 rounded-lg hover:bg-slate-100 text-slate-700 flex items-center gap-2"
                  >
                    <GraduationCap size={14} className="text-brand-600" /> Change Class or Campus
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => setTab("finance")}
                  className="w-full text-left p-2 rounded-lg hover:bg-slate-100 text-slate-700 flex items-center gap-2"
                >
                  <CreditCard size={14} className="text-brand-600" /> Open Fee Payments
                </button>
                {canReadStudentFiles ? (
                  <button
                    type="button"
                    onClick={() => setTab("documents")}
                    className="w-full text-left p-2 rounded-lg hover:bg-slate-100 text-slate-700 flex items-center gap-2"
                  >
                    <FileText size={14} className="text-brand-600" /> Open Documents
                  </button>
                ) : null}
              </div>
            </div>

            {canReadStudentAccess ? (
              <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
                <div>
                  <h3 className="text-xs font-extrabold uppercase tracking-wide text-slate-900">
                    Portal access
                  </h3>
                  <p className="mt-1 text-[11px] leading-4 text-slate-500">
                    Login creation is available only after class and section are confirmed.
                  </p>
                </div>
                {(["STUDENT", "PARENT"] as const).map((accountType) => {
                  const account =
                    accountType === "STUDENT"
                      ? portalAccess?.studentAccount
                      : portalAccess?.parentAccount;
                  return (
                    <div
                      key={accountType}
                      className="rounded-lg border border-slate-200 p-3 text-xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <span className="block text-[10px] font-extrabold uppercase text-slate-400">
                            {accountType === "STUDENT" ? "Student login" : "Parent login"}
                          </span>
                          <strong className="mt-1 block truncate font-mono text-slate-900">
                            {profileDetailIssues.includes("portal access")
                              ? "Status unavailable"
                              : profileDetailsLoading
                                ? "Checking status…"
                                : (account?.loginId ?? "Not created")}
                          </strong>
                          {account?.email && (
                            <span className="mt-0.5 block truncate text-[11px] text-slate-500">
                              {account.email}
                            </span>
                          )}
                        </div>
                        {account && !profileDetailIssues.includes("portal access") ? (
                          <Badge variant="secondary">{account.status}</Badge>
                        ) : null}
                      </div>
                      {(account &&
                        canResetStudentAccess &&
                        !profileDetailIssues.includes("portal access")) ||
                      (!account &&
                        canManageStudentAccess &&
                        !profileDetailsLoading &&
                        !profileDetailIssues.includes("portal access")) ? (
                        <div className="mt-3 flex gap-2">
                          {account ? (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={provisioningPortal}
                              onClick={() => void resetLoginPassword(account.id)}
                              className="h-8 w-full text-[11px] font-bold"
                            >
                              <KeyRound size={13} /> Reset password
                            </Button>
                          ) : (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={
                                !student.enrollment.classId || !student.enrollment.sectionId
                              }
                              onClick={() => {
                                setPortalEmail(
                                  accountType === "STUDENT" ? (student.email ?? "") : "",
                                );
                                setPortalAction(accountType);
                              }}
                              className="h-8 w-full text-[11px] font-bold"
                            >
                              <UserPlus size={13} /> Create login
                            </Button>
                          )}
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            ) : null}

            {/* Important Dates Box */}
            <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3 shadow-2xs text-xs">
              <h3 className="font-extrabold text-slate-900 uppercase tracking-wide">
                Important Dates
              </h3>
              <div className="space-y-2 text-slate-700 font-medium">
                <div className="flex justify-between">
                  <span className="text-slate-400">Admission Date</span>
                  <strong className="font-bold">{dateStr(student.createdAt)}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Enrollment Date</span>
                  <strong className="font-bold">{dateStr(student.enrollment.enrolledAt)}</strong>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: ACADEMIC VIEW (STRICTLY REAL DATA) */}
      {tab === "academic" && (
        <div className="space-y-5">
          {campusTransfers.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900">Campus transfer history</h3>
                  <p className="mt-1 text-xs text-slate-500">
                    Cross-campus changes are coordinated with Finance before the enrollment is
                    switched.
                  </p>
                </div>
                <Badge
                  variant={
                    campusTransfers[0]?.status === "COMPLETED"
                      ? "success"
                      : campusTransfers[0]?.status === "FAILED"
                        ? "destructive"
                        : "warning"
                  }
                >
                  {campusTransfers[0]?.status.replaceAll("_", " ")}
                </Badge>
              </div>
              <div className="mt-4 divide-y divide-slate-100 border-y border-slate-100">
                {campusTransfers.map((item) => (
                  <div key={item.id} className="grid gap-2 py-3 text-xs sm:grid-cols-[1fr_auto]">
                    <div>
                      <strong className="text-slate-800">
                        {campuses.find((c) => c.id === item.source.campusId)?.name ??
                          "Previous campus"}{" "}
                        to{" "}
                        {campuses.find((c) => c.id === item.target.campusId)?.name ??
                          "Target campus"}
                      </strong>
                      <p className="mt-1 text-slate-500">{item.reason}</p>
                      {item.warning && (
                        <p className="mt-1 font-semibold text-amber-700">{item.warning}</p>
                      )}
                      {item.failureReason && (
                        <p className="mt-1 font-semibold text-rose-700">{item.failureReason}</p>
                      )}
                    </div>
                    <div className="text-right text-slate-500">
                      <div>{dateStr(item.effectiveAt)}</div>
                      <div className="mt-1 font-semibold">
                        Registration: {item.registrationAction.toLowerCase()}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
          {/* Top Stat Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
            <div className="bg-white p-3.5 rounded-xl border border-slate-200 text-xs shadow-2xs">
              <span className="text-[10px] font-bold text-slate-400 uppercase block">
                Current Class - Section
              </span>
              <strong className="text-xs font-black text-slate-900 block mt-0.5">
                {labels.academicClass}{" "}
                {labels.section !== "Not assigned" ? `- ${labels.section}` : ""}
              </strong>
            </div>
            <div className="bg-white p-3.5 rounded-xl border border-slate-200 text-xs shadow-2xs">
              <span className="text-[10px] font-bold text-slate-400 uppercase block">Roll No.</span>
              <strong className="text-xs font-black text-slate-900 font-mono block mt-0.5">
                {student.enrollment.rollNumber || "—"}
              </strong>
            </div>
            <div className="bg-white p-3.5 rounded-xl border border-slate-200 text-xs shadow-2xs">
              <span className="text-[10px] font-bold text-slate-400 uppercase block">
                Admission Date
              </span>
              <strong className="text-xs font-black text-slate-900 block mt-0.5">
                {dateStr(student.createdAt)}
              </strong>
            </div>
            <div className="bg-white p-3.5 rounded-xl border border-slate-200 text-xs shadow-2xs">
              <span className="text-[10px] font-bold text-slate-400 uppercase block">
                {student.enrollment.degree ? "Batch and semester" : "Admission Type"}
              </span>
              <strong className="text-xs font-black text-slate-900 block mt-0.5">
                {student.enrollment.degree
                  ? student.enrollment.degree.batchName +
                    " / Semester " +
                    student.enrollment.degree.semesterNumber
                  : "Regular"}
              </strong>
            </div>
          </div>

          {/* Academic Sub-Tabs Selector */}
          <div className="flex items-center justify-between border-b border-slate-200 bg-white p-1.5 rounded-xl border shadow-2xs">
            <div className="flex items-center gap-2">
              {(
                [
                  { id: "SUBJECTS", label: "Subjects" },
                  {
                    id: "HISTORY",
                    label: student.enrollment.degree
                      ? "Semester History"
                      : "Class & Section History",
                  },
                  { id: "DOCS", label: "Academic Documents" },
                ] as const
              ).map((sub) => (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => setAcademicSubTab(sub.id)}
                  className={cn(
                    "px-4 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer",
                    academicSubTab === sub.id
                      ? "bg-slate-900 text-white shadow-xs"
                      : "text-slate-600 hover:bg-slate-100",
                  )}
                >
                  {sub.label}
                </button>
              ))}
            </div>
            {canChangeEnrollment ? (
              <Button
                size="sm"
                variant="outline"
                onClick={beginEnrollmentChange}
                className="h-7 text-xs font-bold"
              >
                Change Assignment
              </Button>
            ) : null}
          </div>

          {/* Sub-Tab 1: Subjects */}
          {academicSubTab === "SUBJECTS" && (
            <div className="bg-white rounded-xl border border-slate-200 p-5 text-center space-y-2 shadow-2xs">
              <BookOpen size={28} className="mx-auto text-slate-300" />
              <h3 className="text-xs font-extrabold text-slate-800">Class Subjects</h3>
              <p className="text-xs text-slate-400 max-w-sm mx-auto">
                Subjects are automatically assigned based on the active class curriculum. No custom
                subject overrides logged for {labels.academicClass}.
              </p>
            </div>
          )}

          {/* Sub-Tab 2: Class & Section History Table */}
          {academicSubTab === "HISTORY" && student.enrollment.degree && (
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold">Semester history</h3>
                {semesterHistory && (
                  <DegreeStatement
                    key={student.id}
                    name={student.name}
                    registration={student.registrationNumber}
                    origin={{ campus: currentCampusName, programName: labels.program }}
                    source={{
                      studentId: student.id,
                      history: semesterHistory,
                      years: academicYears,
                      manage: hasSessionPermission(session, "academics.examination.manage"),
                    }}
                  />
                )}
              </div>
              {semesterHistory === null ? (
                <p role="status">{error ? "History unavailable" : "Loading history…"}</p>
              ) : !semesterHistory.length ? (
                <p>No semester history recorded.</p>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        {[
                          "Batch",
                          "Academic year",
                          "Year of study",
                          "Semester",
                          "Class and section",
                          "Roll No.",
                          "Status",
                        ].map((label) => (
                          <TableHead key={label}>{label}</TableHead>
                        ))}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {semesterHistory.map((row) => {
                        const year = academicYears.find((y) => y.id === row.academicYearId);
                        const section = sections.find((s) => s.id === row.sectionId);
                        const cls = classes.find((c) => c.id === row.classId);
                        return (
                          <TableRow key={row.id}>
                            <TableCell>{row.degree?.batchName}</TableCell>
                            <TableCell>
                              {year
                                ? year.startDate.slice(0, 4) + "–" + year.endDate.slice(0, 4)
                                : "Unavailable"}
                            </TableCell>
                            <TableCell>{row.degree?.studyYear}</TableCell>
                            <TableCell>{row.degree?.semesterNumber}</TableCell>
                            <TableCell>
                              {[cls?.name, section?.name].filter(Boolean).join(" / ") || "—"}
                            </TableCell>
                            <TableCell>{row.rollNumber || "—"}</TableCell>
                            <TableCell>
                              {row.status === "ACTIVE" ? (
                                <Badge variant="success">Current</Badge>
                              ) : row.status === "COMPLETED" ? (
                                "Completed"
                              ) : row.status === "ON_BREAK" ? (
                                "On break"
                              ) : row.status === "INTERRUPTED" ? (
                                "Interrupted"
                              ) : row.status === "FINISHED" ? (
                                "Graduated"
                              ) : (
                                "Cancelled"
                              )}
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              )}
            </div>
          )}
          {academicSubTab === "HISTORY" && !student.enrollment.degree && (
            <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3 shadow-2xs">
              <h3 className="text-xs font-extrabold text-slate-900">
                Class & Section Enrollment History
              </h3>
              {placements === null ? (
                <p>Loading placements...</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Academic year</TableHead>
                      <TableHead>Campus</TableHead>
                      <TableHead>Class</TableHead>
                      <TableHead>Section</TableHead>
                      <TableHead>Roll no.</TableHead>
                      <TableHead>Enrolled</TableHead>
                      <TableHead>Decision</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {placements.map((row) => (
                      <TableRow key={row.id}>
                        <TableCell>{yearName(row.academicYearId) ?? "Unavailable"}</TableCell>
                        <TableCell>
                          {campuses.find((c) => c.id === row.campusId)?.name ?? "Unavailable"}
                        </TableCell>
                        <TableCell>
                          {classes.find((c) => c.id === row.classId)?.name ??
                            pastLabels.get(row.classId) ??
                            "Unavailable"}
                        </TableCell>
                        <TableCell>
                          {row.sectionId
                            ? (sections.find((s) => s.id === row.sectionId)?.name ??
                              pastLabels.get(row.sectionId) ??
                              "Unavailable")
                            : "Unassigned"}
                        </TableCell>
                        <TableCell>{row.rollNumber || "—"}</TableCell>
                        <TableCell>{dateStr(row.enrolledAt)}</TableCell>
                        <TableCell>
                          {row.promotionOutcome
                            ? {
                                PROMOTE: "Promoted",
                                REPEAT: "Repeated",
                                CUSTOM: "Custom placement",
                              }[row.promotionOutcome]
                            : "—"}
                        </TableCell>
                        <TableCell>
                          <Badge variant={row.status === "ACTIVE" ? "success" : "secondary"}>
                            {row.status === "ACTIVE" ? "Current" : row.status.toLowerCase()}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </div>
          )}

          {/* Sub-Tab 3: Academic Documents */}
          {academicSubTab === "DOCS" && (
            <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3 shadow-2xs">
              <h3 className="text-xs font-extrabold text-slate-900">
                Issued Academic Certificates
              </h3>
              {issuedDocuments.length === 0 ? (
                <div className="p-8 text-center space-y-1">
                  <FileText size={28} className="mx-auto text-slate-300" />
                  <p className="text-xs font-bold text-slate-700">
                    No academic certificates issued yet.
                  </p>
                  <p className="text-[11px] text-slate-400">
                    Certificates issued from Certificates & ID Cards will appear here.
                  </p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow className="bg-slate-50 text-xs font-bold text-slate-600">
                      <TableHead>Document No.</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Issued Date</TableHead>
                      <TableHead className="text-right">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody className="text-xs">
                    {issuedDocuments.map((doc) => (
                      <TableRow key={doc.id}>
                        <TableCell className="font-mono font-bold text-slate-900">
                          {doc.documentNumber}
                        </TableCell>
                        <TableCell className="font-bold text-slate-800">
                          {doc.documentType}
                        </TableCell>
                        <TableCell className="text-slate-600">{dateStr(doc.issuedAt)}</TableCell>
                        <TableCell className="text-right">
                          <Button
                            size="icon-sm"
                            variant="ghost"
                            title="Download PDF"
                            onClick={() => void downloadStudentDocument(doc)}
                          >
                            <Download size={14} />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </div>
          )}
        </div>
      )}

      {tab === "grading" && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              ["Assessment records", String(academicProgress?.grades.length ?? 0)],
              [
                "Recorded",
                String(
                  academicProgress?.grades.filter((item) => item.status === "RECORDED").length ?? 0,
                ),
              ],
              [
                "Result state",
                academicProgress?.grades.some((item) => item.sheetStatus === "LOCKED")
                  ? "Locked"
                  : academicProgress?.grades.some((item) => item.sheetStatus === "APPROVED")
                    ? "Reviewed"
                    : academicProgress?.grades.length
                      ? "Submitted"
                      : "No results",
              ],
            ].map(([label, value]) => (
              <div key={label} className="rounded-xl border border-slate-200 bg-white p-4">
                <div className="text-[10px] font-bold uppercase text-slate-400">{label}</div>
                <div className="mt-1 truncate text-sm font-extrabold text-slate-900">{value}</div>
              </div>
            ))}
          </div>
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-4 py-3">
              <h2 className="text-sm font-extrabold text-slate-900">
                Grading and assessment record
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Submitted and reviewed marks for this student. Draft marks are not shown.
              </p>
            </div>
            {academicProgressLoading ? (
              <div className="p-10 text-center text-sm text-slate-500">
                Loading grading records…
              </div>
            ) : academicProgress?.grades.length ? (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Assessment</TableHead>
                      <TableHead>Subject</TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead>Marks</TableHead>
                      <TableHead>Grade</TableHead>
                      <TableHead>State</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {academicProgress.grades.map((item) => (
                      <TableRow key={item.marksSheetId}>
                        <TableCell className="font-semibold">{item.assessmentName}</TableCell>
                        <TableCell>{item.subjectName}</TableCell>
                        <TableCell>{dateStr(item.assessmentDate)}</TableCell>
                        <TableCell>
                          {item.status === "ABSENT"
                            ? "Absent"
                            : item.marks == null
                              ? "Not recorded"
                              : `${item.marks} / ${item.maximumMarks}`}
                        </TableCell>
                        <TableCell>
                          {item.gradeLabel ??
                            item.gradeCode ??
                            (item.percentage == null ? "—" : `${item.percentage}%`)}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant={
                              item.sheetStatus === "LOCKED"
                                ? "success"
                                : item.sheetStatus === "APPROVED"
                                  ? "success"
                                  : "warning"
                            }
                          >
                            {item.sheetStatus.replaceAll("_", " ")}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            ) : (
              <div className="p-10 text-center text-sm text-slate-500">
                No submitted assessment marks are available for this academic year.
              </div>
            )}
          </div>
        </div>
      )}

      {tab === "attendance" && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              [
                "Attendance",
                academicProgress?.attendance.percentage == null
                  ? "—"
                  : `${academicProgress.attendance.percentage}%`,
              ],
              ["Classes held", String(academicProgress?.attendance.held ?? 0)],
              ["Attended", String(academicProgress?.attendance.attended ?? 0)],
              ["Absent", String(academicProgress?.attendance.absent ?? 0)],
            ].map(([label, value]) => (
              <div key={label} className="rounded-xl border border-slate-200 bg-white p-4">
                <div className="text-[10px] font-bold uppercase text-slate-400">{label}</div>
                <div className="mt-1 text-sm font-extrabold text-slate-900">{value}</div>
              </div>
            ))}
          </div>
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-4 py-3">
              <h2 className="text-sm font-extrabold text-slate-900">Attendance by subject</h2>
            </div>
            {academicProgressLoading ? (
              <div className="p-8 text-center text-sm text-slate-500">Loading attendance…</div>
            ) : academicProgress?.attendance.bySubject.length ? (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Subject</TableHead>
                      <TableHead>Classes held</TableHead>
                      <TableHead>Attended</TableHead>
                      <TableHead>Attendance</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {academicProgress.attendance.bySubject.map((row) => (
                      <TableRow key={row.subjectName}>
                        <TableCell className="font-semibold">{row.subjectName}</TableCell>
                        <TableCell>{row.held}</TableCell>
                        <TableCell>{row.attended}</TableCell>
                        <TableCell>{row.percentage}%</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            ) : (
              <div className="p-8 text-center text-sm text-slate-500">
                No submitted attendance has been recorded for this academic year.
              </div>
            )}
          </div>
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-4 py-3">
              <h2 className="text-sm font-extrabold text-slate-900">Attendance history</h2>
            </div>
            {academicProgressLoading ? (
              <div className="p-8 text-center text-sm text-slate-500">
                Loading attendance history…
              </div>
            ) : academicProgress?.attendance.sessions.length ? (
              <div className="max-h-[32rem] overflow-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Subject</TableHead>
                      <TableHead>Class / section</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {academicProgress.attendance.sessions.map((row, index) => (
                      <TableRow key={`${row.date}:${row.subjectName}:${index}`}>
                        <TableCell>{dateStr(row.date)}</TableCell>
                        <TableCell>{row.subjectName}</TableCell>
                        <TableCell>
                          {[row.className, row.sectionName].filter(Boolean).join(" · ") || "—"}
                        </TableCell>
                        <TableCell>
                          <Badge variant={row.status === "PRESENT" ? "success" : "destructive"}>
                            {row.status}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            ) : (
              <div className="p-8 text-center text-sm text-slate-500">
                No attendance history is available.
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: FEE PAYMENTS VIEW */}
      {tab === "finance" && (
        <div className="grid min-w-0 grid-cols-1 gap-5 2xl:grid-cols-[minmax(0,1fr)_260px]">
          <div className="@container/fees min-w-0 space-y-6">
            {/* 5 KPI Summary Cards */}
            <div className="grid grid-cols-2 gap-3 @min-[500px]/fees:grid-cols-6 @min-[780px]/fees:grid-cols-5 [&>div]:min-w-0 [&>div]:[overflow-wrap:anywhere] @max-[500px]/fees:[&>div:last-child]:col-span-full @min-[500px]/fees:@max-[780px]/fees:[&>div:nth-child(-n+3)]:col-span-2 @min-[500px]/fees:@max-[780px]/fees:[&>div:nth-child(n+4)]:col-span-3">
              <div className="bg-white p-3.5 rounded-xl border border-slate-200 text-xs shadow-2xs">
                <span className="text-[10px] font-bold text-slate-400 uppercase block">
                  Total Payable
                </span>
                <strong className="text-sm font-black text-slate-900 block mt-0.5">
                  {feeSummaryValue(totals.total)}
                </strong>
              </div>
              <div className="bg-white p-3.5 rounded-xl border border-slate-200 text-xs shadow-2xs">
                <span className="text-[10px] font-bold text-slate-400 uppercase block">
                  Total applied
                </span>
                <strong className="text-sm font-black text-emerald-600 block mt-0.5">
                  {feeSummaryValue(totals.paid + totals.credit)}
                </strong>
                {totals.credit > 0 && (
                  <span className="block">Paid here {feeSummaryValue(totals.paid)}</span>
                )}
                <TransferCredit included minor={totals.credit} residual={totals.residual} />
              </div>
              <div className="bg-white p-3.5 rounded-xl border border-slate-200 text-xs shadow-2xs">
                <span className="text-[10px] font-bold text-slate-400 uppercase block">
                  Balance Due
                </span>
                <strong className="text-sm font-black text-amber-600 block mt-0.5">
                  {feeSummaryValue(totals.balance)}
                </strong>
              </div>
              <div className="bg-white p-3.5 rounded-xl border border-slate-200 text-xs shadow-2xs">
                <span className="text-[10px] font-bold text-slate-400 uppercase block">
                  Open Fee Orders
                </span>
                <strong className="text-sm font-black text-slate-900 block mt-0.5">
                  {profileDetailsLoading
                    ? "Loading…"
                    : feeOrdersUnavailable
                      ? "Unavailable"
                      : openOrders.length}
                </strong>
              </div>
              <div className="bg-white p-3.5 rounded-xl border border-slate-200 text-xs shadow-2xs">
                <span className="text-[10px] font-bold text-slate-400 uppercase block">
                  Last Payment
                </span>
                <strong className="text-xs font-bold text-slate-800 block mt-0.5">
                  {payments[0]?.amountMinor ? money(payments[0].amountMinor) : "—"}
                </strong>
              </div>
            </div>

            {previousDues.length > 0 && (
              <div className="mb-4 space-y-2 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-slate-900">
                <h3 className="font-semibold">Previous year dues</h3>
                {previousDues.map((order) => (
                  <div className="flex flex-wrap items-center justify-between gap-2" key={order.id}>
                    <span>
                      {[
                        yearName(order.academicYearId),
                        order.campusId !== student.enrollment.campusId
                          ? campuses.find((c) => c.id === order.campusId)?.name
                          : null,
                        classes.find((c) => c.id === order.classId)?.name ??
                          pastLabels.get(order.classId),
                        priorSection(order),
                        order.structureName,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                    <strong>{money(order.balanceMinor)}</strong>
                    {canCollectFees && (
                      <Button variant="outline" onClick={() => beginCollection(order)}>
                        Collect previous dues
                      </Button>
                    )}
                  </div>
                ))}
                <p className="text-xs">
                  These amounts remain in their original academic year and are excluded from the
                  totals above.
                </p>
              </div>
            )}
            {/* Fee Orders Table */}
            <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3 shadow-2xs">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <h3 className="text-xs font-extrabold text-slate-900">
                  Fee Orders ({feeOrdersUnavailable ? "unavailable" : orders.length})
                </h3>
              </div>
              {profileDetailsLoading ? (
                <p className="p-4 text-center text-xs text-slate-500">Loading fee orders…</p>
              ) : feeOrdersUnavailable ? (
                <p className="p-4 text-center text-xs text-amber-800">
                  Fee order details could not be loaded. Use Retry details above.
                </p>
              ) : orders.length === 0 ? (
                <p className="text-xs text-slate-400 p-4 text-center">
                  No fee orders generated for this student yet.
                </p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow className="bg-slate-50 text-xs font-bold text-slate-600">
                      <TableHead>Order No.</TableHead>
                      <TableHead>Fee Structure</TableHead>
                      <TableHead>Total Amount</TableHead>
                      <TableHead>{totals.credit ? "Paid here" : "Paid Amount"}</TableHead>
                      <TableHead>Balance</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody className="text-xs">
                    {orders.map((order) => (
                      <TableRow key={order.id}>
                        <TableCell className="font-mono font-bold text-slate-900">
                          {order.orderNumber}
                        </TableCell>
                        <TableCell className="font-medium text-slate-800">
                          {order.structureName}
                        </TableCell>
                        <TableCell className="font-semibold text-slate-800">
                          {money(order.totalMinor)}
                        </TableCell>
                        <TableCell className="font-semibold text-emerald-700">
                          {money(order.paidMinor)}
                          <TransferCredit
                            minor={order.transferCreditMinor}
                            residual={order.residualTransferCreditMinor}
                          />
                        </TableCell>
                        <TableCell className="font-semibold text-amber-700">
                          {money(order.balanceMinor)}
                        </TableCell>
                        <TableCell>
                          <Badge variant={order.status === "PAID" ? "success" : "brand"}>
                            {order.status}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          {canCollectFees && order.balanceMinor > 0 && (
                            <Button
                              size="sm"
                              variant="brand"
                              onClick={() => beginCollection(order)}
                              className="h-7 text-xs font-bold px-3"
                            >
                              Collect Fee
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </div>

            <StudentPaymentHistoryPanel
              currentCampusId={student.enrollment.campusId}
              payments={payments}
              loading={paymentsLoading}
              error={paymentHistoryError}
              downloadingReceiptId={downloadingReceiptId}
              receiptDownloadStage={receiptDownloadStage}
              formatDate={dateStr}
              formatMoney={money}
              onReceiptAction={(paymentId, action) => void receiptAction(paymentId, action)}
              onRetry={() => {
                loadedResources.current.delete("payments");
                setTabDataRetry((current) => current + 1);
              }}
            />
          </div>

          {/* Right Sidebar */}
          <div className="order-first min-w-0 2xl:order-none">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-3 shadow-2xs 2xl:block 2xl:space-y-3 2xl:p-4">
              <h3 className="text-xs font-extrabold text-slate-900 uppercase tracking-wide">
                Quick Actions
              </h3>
              <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold max-2xl:[&>button]:w-auto max-2xl:[&>button]:border max-2xl:[&>button]:border-slate-200">
                <button
                  type="button"
                  disabled={!canCollectFees || openOrders.length === 0 || feeOrdersUnavailable}
                  onClick={() => openOrders[0] && beginCollection(openOrders[0])}
                  title={
                    openOrders.length > 0
                      ? "Open fee collection for the outstanding balance"
                      : "There are no outstanding fee orders"
                  }
                  className="w-full text-left p-2 rounded-lg hover:bg-slate-100 text-slate-700 flex items-center gap-2 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-transparent"
                >
                  <Banknote size={14} className="text-brand-600" /> Collect Payment
                </button>
                <button
                  type="button"
                  disabled={Boolean(downloadingReceiptId) || payments.length === 0}
                  onClick={() => payments[0] && void receiptAction(payments[0].id, "download")}
                  title={
                    payments.length > 0
                      ? "Download the latest payment receipt"
                      : "No payment receipt is available yet"
                  }
                  className="w-full text-left p-2 rounded-lg hover:bg-slate-100 text-slate-700 flex items-center gap-2 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-transparent"
                >
                  {downloadingReceiptId === payments[0]?.id ? (
                    <LoaderCircle size={14} className="animate-spin text-brand-600" />
                  ) : (
                    <FileText size={14} className="text-brand-600" />
                  )}
                  {downloadingReceiptId === payments[0]?.id
                    ? receiptDownloadStage === "downloading"
                      ? "Starting download…"
                      : "Generating PDF…"
                    : payments.length > 0
                      ? "Download Last Receipt"
                      : "No receipt available"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: TIMELINE VIEW (STRICTLY REAL EVENTS) */}
      {tab === "timeline" && (
        <div className="grid min-w-0 grid-cols-1 gap-5 2xl:grid-cols-[minmax(0,1fr)_260px]">
          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4 shadow-2xs">
            <h3 className="text-xs font-extrabold text-slate-900 border-b border-slate-100 pb-2">
              Student Activity Timeline
            </h3>

            <div className="relative border-l-2 border-slate-200 ml-4 space-y-6 text-xs">
              <div className="relative pl-6">
                <span className="absolute -left-[9px] top-0 h-4 w-4 rounded-full bg-emerald-600 ring-4 ring-white"></span>
                <span className="text-[11px] font-bold text-slate-400 block">
                  {dateStr(student.createdAt)}
                </span>
                <strong className="text-slate-900 font-bold block mt-0.5">
                  Student Record Created
                </strong>
                <p className="text-slate-600 text-[11.5px] mt-0.5">
                  Enrolled into {labels.academicClass} at {currentCampusName}.
                </p>
              </div>

              {orders.map((o) => (
                <div key={o.id} className="relative pl-6">
                  <span className="absolute -left-[9px] top-0 h-4 w-4 rounded-full bg-amber-500 ring-4 ring-white"></span>
                  <span className="text-[11px] font-bold text-slate-400 block">
                    {dateStr(o.createdAt)}
                  </span>
                  <strong className="text-slate-900 font-bold block mt-0.5">
                    Fee Order Generated: {o.orderNumber}
                  </strong>
                  <p className="text-slate-600 text-[11.5px] mt-0.5">
                    {o.structureName} — Total: {money(o.totalMinor)}
                  </p>
                </div>
              ))}

              {payments.map((p) => (
                <div key={p.id} className="relative pl-6">
                  <span className="absolute -left-[9px] top-0 h-4 w-4 rounded-full bg-brand-600 ring-4 ring-white"></span>
                  <span className="text-[11px] font-bold text-slate-400 block">
                    {dateStr(p.paidAt)}
                  </span>
                  <strong className="text-slate-900 font-bold block mt-0.5">
                    Payment Received: {money(p.amountMinor)}
                  </strong>
                  <p className="text-slate-600 text-[11.5px] mt-0.5">
                    Receipt {p.receiptNumber} issued via {p.method}
                    {p.campusId !== student.enrollment.campusId ? " at the previous campus" : ""}.
                  </p>
                </div>
              ))}

              {issuedDocuments.map((document) => (
                <div key={document.id} className="relative pl-6">
                  <span className="absolute -left-[9px] top-0 h-4 w-4 rounded-full bg-indigo-500 ring-4 ring-white"></span>
                  <span className="text-[11px] font-bold text-slate-400 block">
                    {dateStr(document.issuedAt)}
                  </span>
                  <strong className="text-slate-900 font-bold block mt-0.5">
                    {document.status === "REVOKED" ? "Document Revoked" : "Document Issued"}:{" "}
                    {document.documentNumber}
                  </strong>
                  <p className="text-slate-600 text-[11.5px] mt-0.5">
                    {document.documentType.replaceAll("_", " ").toLowerCase()}
                    {document.revokeReason ? ` — ${document.revokeReason}` : ""}
                  </p>
                </div>
              ))}

              {documents.map((document) => (
                <div key={document.id} className="relative pl-6">
                  <span className="absolute -left-[9px] top-0 h-4 w-4 rounded-full bg-cyan-600 ring-4 ring-white"></span>
                  <span className="text-[11px] font-bold text-slate-400 block">
                    {document.createdAt ? dateStr(document.createdAt) : "Date unavailable"}
                  </span>
                  <strong className="text-slate-900 font-bold block mt-0.5">
                    Student File Added
                  </strong>
                  <p className="text-slate-600 text-[11.5px] mt-0.5">
                    {studentDocumentDisplayName(document, student.name)}
                  </p>
                </div>
              ))}

              {notes.map((note) => (
                <div key={note.id} className="relative pl-6">
                  <span className="absolute -left-[9px] top-0 h-4 w-4 rounded-full bg-slate-500 ring-4 ring-white"></span>
                  <span className="text-[11px] font-bold text-slate-400 block">
                    {dateStr(note.updatedAt)}
                  </span>
                  <strong className="text-slate-900 font-bold block mt-0.5">
                    Internal Note Updated
                  </strong>
                  <p className="text-slate-600 text-[11.5px] mt-0.5 line-clamp-2">{note.body}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-4">
            <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3 shadow-2xs text-xs">
              <h3 className="font-extrabold text-slate-900 uppercase tracking-wide">
                Timeline Summary
              </h3>
              <div className="space-y-2 text-slate-700 font-medium">
                <div className="flex justify-between">
                  <span className="text-slate-400">Total Events</span>
                  <strong className="font-bold">
                    {1 +
                      orders.length +
                      payments.length +
                      issuedDocuments.length +
                      documents.length +
                      notes.length}
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Academic Events</span>
                  <strong className="font-bold">1</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Finance Events</span>
                  <strong className="font-bold">{orders.length + payments.length}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Document Events</span>
                  <strong className="font-bold">{issuedDocuments.length + documents.length}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Internal Notes</span>
                  <strong className="font-bold">{notes.length}</strong>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: DOCUMENTS VIEW */}
      {tab === "documents" && (
        <div className="space-y-4">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">Student record files</h3>
                <p className="mt-1 text-xs text-slate-500">
                  Upload identity, admission, academic, and supporting records into the student’s
                  protected file scope.
                </p>
              </div>
              <Badge variant="secondary">{documents.length} uploaded</Badge>
            </div>

            {canCreateStudentFiles ? (
              <div className="mt-4 grid gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 md:grid-cols-[220px_1fr_auto] md:items-end">
                <div className="space-y-1.5">
                  <Label htmlFor="student-document-type" className="text-xs font-bold">
                    Document type
                  </Label>
                  <select
                    id="student-document-type"
                    value={documentType}
                    onChange={(event) => setDocumentType(event.target.value)}
                    className="flex h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-1 focus:ring-brand-600"
                  >
                    {studentDocumentTypes.map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="student-document-file" className="text-xs font-bold">
                    File
                  </Label>
                  <Input
                    id="student-document-file"
                    type="file"
                    onChange={(event) => setPendingDocument(event.target.files?.[0] ?? null)}
                    className="h-9 bg-white text-xs"
                  />
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="brand"
                  disabled={!pendingDocument || uploading}
                  onClick={() => void addDocument()}
                  className="h-9"
                >
                  <Upload size={14} />
                  {uploading ? "Uploading..." : "Upload"}
                </Button>
              </div>
            ) : null}
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>File</TableHead>
                  <TableHead>Document type</TableHead>
                  <TableHead>Uploaded</TableHead>
                  <TableHead className="w-[112px] text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {profileDetailsLoading ? (
                  <TableRow>
                    <TableCell colSpan={4} className="py-10 text-center text-xs text-slate-500">
                      Loading student documents…
                    </TableCell>
                  </TableRow>
                ) : profileDetailIssues.includes("student documents") ? (
                  <TableRow>
                    <TableCell colSpan={4} className="py-10 text-center text-xs text-amber-800">
                      Student documents could not be loaded. Use Retry details above.
                    </TableCell>
                  </TableRow>
                ) : documents.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} className="py-10 text-center text-xs text-slate-500">
                      No student record files uploaded.
                    </TableCell>
                  </TableRow>
                ) : (
                  documents.map((file) => (
                    <TableRow key={file.id}>
                      <TableCell className="font-semibold text-slate-900">
                        {studentDocumentDisplayName(file, student.name)}
                      </TableCell>
                      <TableCell className="text-slate-600">
                        {file.metadata?.documentLabel ??
                          file.metadata?.documentType ??
                          "Student document"}
                      </TableCell>
                      <TableCell className="text-slate-600">{dateStr(file.createdAt)}</TableCell>
                      <TableCell>
                        <div className="flex justify-end gap-1">
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            title="Open document"
                            onClick={() => void openDocument(file)}
                          >
                            <Eye size={15} />
                          </Button>
                          {canDeleteStudentFiles ? (
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              title="Delete document"
                              disabled={deletingDocumentId === file.id}
                              onClick={() => void removeDocument(file)}
                            >
                              <Trash2 size={15} />
                            </Button>
                          ) : null}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">Issued documents</h3>
                <p className="mt-1 text-xs text-slate-500">
                  Certificates and official documents generated by the ERP.
                </p>
              </div>
              <Badge variant="secondary">{issuedDocuments.length} issued</Badge>
            </div>
            {issuedDocuments.length === 0 ? (
              <p className="mt-4 rounded-lg bg-slate-50 px-4 py-8 text-center text-xs text-slate-500">
                No official documents have been issued.
              </p>
            ) : (
              <div className="mt-4 divide-y divide-slate-100">
                {issuedDocuments.map((document) => (
                  <div
                    key={document.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3"
                  >
                    <div>
                      <p className="text-xs font-bold text-slate-900">
                        {document.documentType.replaceAll("_", " ")}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        Issued {dateStr(document.issuedAt)}
                      </p>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => void downloadStudentDocument(document)}
                    >
                      <Download size={14} />
                      Download
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 6: NOTES VIEW */}
      {tab === "notes" && (
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4 shadow-2xs text-xs">
          <h3 className="font-extrabold text-slate-900">Student Internal Notes</h3>
          <div className="space-y-2">
            <Label htmlFor="student-note">
              {editingNoteId ? "Update note" : "Add internal note"}
            </Label>
            <textarea
              id="student-note"
              rows={4}
              maxLength={2000}
              value={noteBody}
              onChange={(event) => setNoteBody(event.target.value)}
              className="w-full resize-y rounded-md border border-slate-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-accent-600"
              placeholder="Record information relevant to authorized staff."
            />
            <div className="flex justify-end gap-2">
              {editingNoteId ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setEditingNoteId("");
                    setNoteBody("");
                  }}
                >
                  Cancel
                </Button>
              ) : null}
              <Button
                type="button"
                size="sm"
                disabled={savingNote || !noteBody.trim()}
                onClick={() => void saveNote()}
              >
                {editingNoteId ? "Update note" : "Add note"}
              </Button>
            </div>
          </div>
          <Separator />
          {notes.length ? (
            <div className="space-y-2">
              {notes.map((note) => (
                <article key={note.id} className="rounded-lg border border-slate-200 p-3">
                  <p className="whitespace-pre-wrap text-sm text-slate-800">{note.body}</p>
                  <div className="mt-2 flex items-center justify-between gap-3 text-[11px] text-slate-500">
                    <span>{new Date(note.updatedAt).toLocaleString()}</span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setEditingNoteId(note.id);
                        setNoteBody(note.body);
                      }}
                    >
                      <Pencil size={13} /> Edit
                    </Button>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <p className="text-slate-500">
              No internal staff notes recorded for this student profile yet.
            </p>
          )}
        </div>
      )}

      <Modal
        open={editingStudent}
        title="Edit Student"
        description="Update the student and guardian profile. Admission and registration numbers are controlled by numbering rules."
        onClose={() => {
          if (!savingStudent) setEditingStudent(false);
        }}
      >
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void saveStudentDetails();
          }}
          className="space-y-5"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="student-edit-name">Full name</Label>
              <Input
                id="student-edit-name"
                required
                value={studentDraft.name}
                onChange={(event) =>
                  setStudentDraft((current) => ({ ...current, name: event.target.value }))
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="student-edit-dob">Date of birth</Label>
              <DateInput
                id="student-edit-dob"
                value={studentDraft.dateOfBirth ?? ""}
                onChange={(value) =>
                  setStudentDraft((current) => ({
                    ...current,
                    dateOfBirth: value || null,
                  }))
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="student-edit-gender">Gender</Label>
              <select
                id="student-edit-gender"
                value={studentDraft.gender ?? ""}
                onChange={(event) =>
                  setStudentDraft((current) => ({
                    ...current,
                    gender: (event.target.value || null) as UpdateStudentInput["gender"],
                  }))
                }
                className="flex h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-600"
              >
                <option value="">Not specified</option>
                <option value="MALE">Male</option>
                <option value="FEMALE">Female</option>
                <option value="OTHER">Other</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="student-edit-phone">Student phone</Label>
              <Input
                id="student-edit-phone"
                required
                inputMode="tel"
                value={studentDraft.phone}
                onChange={(event) =>
                  setStudentDraft((current) => ({ ...current, phone: event.target.value }))
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="student-edit-email">Student email</Label>
              <Input
                id="student-edit-email"
                type="email"
                value={studentDraft.email ?? ""}
                onChange={(event) =>
                  setStudentDraft((current) => ({
                    ...current,
                    email: event.target.value || null,
                  }))
                }
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="student-edit-address">Address</Label>
              <textarea
                id="student-edit-address"
                rows={3}
                value={studentDraft.address ?? ""}
                onChange={(event) =>
                  setStudentDraft((current) => ({
                    ...current,
                    address: event.target.value || null,
                  }))
                }
                className="w-full resize-y rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-600"
              />
            </div>
          </div>

          <Separator />

          <fieldset className="grid gap-4 sm:grid-cols-2">
            <legend className="mb-3 text-sm font-extrabold text-slate-900">Guardian details</legend>
            <div className="space-y-1.5">
              <Label htmlFor="student-edit-guardian">Guardian name</Label>
              <Input
                id="student-edit-guardian"
                value={studentDraft.guardianName}
                onChange={(event) =>
                  setStudentDraft((current) => ({
                    ...current,
                    guardianName: event.target.value,
                  }))
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="student-edit-guardian-phone">Guardian phone</Label>
              <Input
                id="student-edit-guardian-phone"
                inputMode="tel"
                value={studentDraft.guardianPhone ?? ""}
                onChange={(event) =>
                  setStudentDraft((current) => ({
                    ...current,
                    guardianPhone: event.target.value || null,
                  }))
                }
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="student-edit-relation">Relationship</Label>
              <Input
                id="student-edit-relation"
                value={studentDraft.guardianRelation ?? ""}
                onChange={(event) =>
                  setStudentDraft((current) => ({
                    ...current,
                    guardianRelation: event.target.value || null,
                  }))
                }
                placeholder="Parent, guardian, or other relationship"
              />
            </div>
          </fieldset>

          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => setEditingStudent(false)}
              disabled={savingStudent}
            >
              Cancel
            </Button>
            <Button type="submit" variant="brand" disabled={savingStudent}>
              {savingStudent ? "Saving..." : "Save changes"}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(portalAction)}
        title={`Create ${portalAction === "PARENT" ? "parent" : "student"} login`}
        description="A short institution login ID and one-time password will be generated. The user must set a new password at first sign-in."
        onClose={() => {
          if (!provisioningPortal) setPortalAction(null);
        }}
      >
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void createPortalLogin();
          }}
          className="space-y-4"
        >
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
            <strong className="block text-slate-900">
              {portalAction === "PARENT"
                ? student.guardian.name || "Parent/Guardian"
                : student.name}
            </strong>
            <span>
              {labels.academicClass} · {labels.section}
            </span>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="portal-email">Contact email (optional)</Label>
            <Input
              id="portal-email"
              type="email"
              value={portalEmail}
              onChange={(event) => setPortalEmail(event.target.value)}
              placeholder="student@example.com"
            />
            <p className="text-[11px] leading-4 text-slate-500">
              Login uses the generated short ID. Keep this empty for students or guardians who do
              not have an email address.
            </p>
          </div>
          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => setPortalAction(null)}
              disabled={provisioningPortal}
            >
              Cancel
            </Button>
            <Button type="submit" variant="brand" disabled={provisioningPortal}>
              {provisioningPortal ? "Creating..." : "Create login"}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(issuedCredentials)}
        title="Temporary login credentials"
        description="Copy these credentials now. The temporary password is not stored and cannot be shown again."
        onClose={() => setIssuedCredentials(null)}
      >
        {issuedCredentials && (
          <div className="space-y-4 text-sm">
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs font-semibold text-amber-900">
              Give these credentials only to {issuedCredentials.label}. A password change is
              required at first sign-in.
            </div>
            <dl className="space-y-3 rounded-lg border border-slate-200 p-4">
              <div>
                <dt className="text-[10px] font-bold uppercase text-slate-400">Login ID</dt>
                <dd className="mt-1 select-all font-mono font-bold text-slate-950">
                  {issuedCredentials.loginId}
                </dd>
              </div>
              <div>
                <dt className="text-[10px] font-bold uppercase text-slate-400">
                  Temporary password
                </dt>
                <dd className="mt-1 select-all font-mono font-bold text-slate-950">
                  {issuedCredentials.temporaryPassword}
                </dd>
              </div>
            </dl>
            <Button
              type="button"
              variant="brand"
              className="w-full"
              onClick={() =>
                void navigator.clipboard.writeText(
                  `Login ID: ${issuedCredentials.loginId}\nTemporary password: ${issuedCredentials.temporaryPassword}`,
                )
              }
            >
              Copy credentials
            </Button>
          </div>
        )}
      </Modal>

      <Modal
        open={withdrawing}
        onClose={() => {
          if (!exitBusy) setWithdrawing(false);
        }}
        title="Withdraw student"
        description={student.name}
      >
        <div className="space-y-4 text-sm text-slate-700">
          <p>
            This ends the active enrolment and marks the student inactive. Academic history, fees
            and receipts are retained. Outstanding fees remain payable.
          </p>
          <label className="grid gap-2 font-semibold">
            Reason for leaving
            <textarea
              className="min-h-24 rounded-lg border border-slate-300 p-3 font-normal focus:border-blue-600"
              value={exitReason}
              onChange={(e) => setExitReason(e.target.value)}
              disabled={exitBusy}
              maxLength={250}
              placeholder="Enter at least 5 characters"
            />
          </label>
          {exitError && (
            <p role="alert" className="text-red-700">
              {exitError}
            </p>
          )}
          <div className="flex justify-end gap-3">
            <Button variant="outline" disabled={exitBusy} onClick={() => setWithdrawing(false)}>
              Cancel
            </Button>
            <Button
              className="bg-red-700 text-white hover:bg-red-800"
              disabled={
                exitBusy ||
                exitReason.trim().length < 5 ||
                !canChangeEnrollment ||
                !canUpdateStudent
              }
              onClick={async () => {
                if (exitBusy) return;
                setExitBusy(true);
                setExitError("");
                try {
                  const e = student.enrollment;
                  const updated = await changeStudentEnrollment(student.id, {
                    campusId: e.campusId,
                    academicYearId: e.academicYearId,
                    classId: e.classId,
                    ...(e.sectionId ? { sectionId: e.sectionId } : {}),
                    expectedEnrollmentId: e.id,
                    withdraw: true,
                    reason: exitReason.trim(),
                  });
                  loadedResources.current.delete("placements");
                  setPlacements(null);
                  setStudent(updated);
                  setWithdrawing(false);
                  await load();
                } catch (e) {
                  setExitError(friendlyApiMessage(e));
                } finally {
                  setExitBusy(false);
                }
              }}
            >
              {exitBusy ? "Withdrawing..." : "Confirm withdrawal"}
            </Button>
          </div>
        </div>
      </Modal>
      {/* Change Enrollment Assignment Modal */}
      <Modal
        open={editingEnrollment}
        title="Change Academic Placement"
        description="Same-campus changes update placement. A campus change starts the audited transfer workflow with Finance review."
        onClose={() => setEditingEnrollment(false)}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void saveEnrollmentChange();
          }}
          className="space-y-4 text-xs"
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="change-campus" className="font-bold text-slate-800">
                Campus
              </Label>
              <ModernSelect
                aria-label="Campus"
                value={targetCampusId}
                disabled={!canTransfer || !!student.enrollment.degree || savingEnrollment}
                onValueChange={(v) => void selectTargetCampus(v)}
                options={campuses
                  .filter((c) => c.status === "ACTIVE")
                  .map((c) => ({ value: c.id, label: c.name }))}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Class</Label>
              <ModernSelect
                aria-label="Class"
                placeholder="Select class"
                value={classId}
                disabled={savingEnrollment}
                onValueChange={(v) => {
                  setClassId(v);
                  setSectionId("");
                }}
                options={withProgramContext(targetClasses, targetPrograms)
                  .filter((c) => c.status === "ACTIVE")
                  .map((c) => ({ value: c.id, label: academicClassOptionLabel(c) }))}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Section</Label>
              <ModernSelect
                aria-label="Section"
                value={sectionId}
                disabled={savingEnrollment || !classId}
                onValueChange={setSectionId}
                options={[
                  { value: "", label: "Assign later" },
                  ...targetSections
                    .filter((s) => s.status === "ACTIVE" && s.classId === classId)
                    .map((s) => ({ value: s.id, label: s.name })),
                ]}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="change-reason" className="font-bold text-slate-800">
              Reason
            </Label>
            <textarea
              id="change-reason"
              minLength={5}
              value={changeReason}
              onChange={(e) => setChangeReason(e.target.value)}
              required
              placeholder="Reason for change (at least 5 characters)"
              rows={2}
              className="flex w-full rounded-lg border border-slate-200 bg-white p-2.5 text-xs font-medium resize-none font-sans"
            />
          </div>

          {targetCampusId !== student.enrollment.campusId && (
            <p className="rounded-lg bg-blue-50 p-3 text-sm text-blue-900">
              The academic year stays the same. Paid annual fees go to Finance for credit review.
              Open additional charges must be settled before the move.
            </p>
          )}
          {error && (
            <p role="alert" className="text-red-700">
              {error}
            </p>
          )}
          <Separator />
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setEditingEnrollment(false)}
              className="h-8 text-xs font-bold"
            >
              Cancel
            </Button>
            <Button
              size="sm"
              variant="brand"
              disabled={
                savingEnrollment || !targetCampusId || !classId || changeReason.trim().length < 5
              }
              className="h-8 text-xs font-bold"
            >
              {savingEnrollment
                ? "Saving..."
                : targetCampusId !== student.enrollment.campusId
                  ? "Start Campus Transfer"
                  : "Confirm Assignment"}
            </Button>
          </div>
        </form>
      </Modal>
    </section>
  );
}
