import {
  Check,
  FileCheck2,
  FileText,
  Plus,
  RotateCcw,
  Search,
  Send,
  UserCheck,
  Users,
} from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import {
  listClassesWithProgramContext,
  listSections,
} from "../../academic-structure/api/academic-structure.api";
import type { Section } from "../../academic-structure/model/academic-structure.types";
import {
  academicClassLabelForId,
  academicClassOptionLabel,
  type AcademicClassOption,
} from "../../academic-structure/model/class-options";
import { listTenantTemplates } from "../../tenant-settings/api/settings.api";
import { useSelectedAcademicYear } from "../../tenant-settings/model/selected-academic-year-provider";
import { useSelectedCampus } from "../../tenant-settings/model/selected-campus-provider";
import type { TenantTemplate } from "../../tenant-settings/model/settings.types";
import { TemplateFields } from "../../tenant-settings/ui/template-fields";
import { Modal } from "../../../shared/ui/modal";
import { EmptyState, ErrorState, LoadingState } from "../../../shared/ui/page-state";
import { listEnquiryPage } from "../api/enquiries.api";
import type { Enquiry } from "../model/enquiry.types";
import {
  approveApplication,
  cancelApplication,
  checkApplicationDuplicates,
  confirmApplication,
  createApplication,
  listApplicationPage,
  rejectApplication,
  submitApplication,
} from "../api/applications.api";
import type {
  AdmissionApplication,
  ApplicationDuplicateCheck,
  ApplicationStatus,
} from "../model/application.types";
import { Button } from "../../../shared/ui/button";
import { Input } from "../../../shared/ui/input";
import { Label } from "../../../shared/ui/label";
import { DateInput } from "../../../shared/ui/date-input";
import { ModernSelect } from "../../../shared/ui/select";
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
import { getStudentByAdmissionApplicationId } from "../../students/api/students.api";
import { deleteFile, uploadFile } from "../../storage/api/files.api";
import { studentDocumentUploadName } from "../../students/lib/student-document-name";
import { readApplicationTemplateValue } from "../lib/application-template-values";
import { ApplicationDuplicateReview } from "./application-duplicate-review";

const statuses: ApplicationStatus[] = [
  "DRAFT",
  "SUBMITTED",
  "APPROVED",
  "REJECTED",
  "CONFIRMED",
  "CANCELLED",
];
const pageSizes = new Set([10, 25, 50, 100]);
const positiveInteger = (value: string | null, fallback: number) => {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
};
const startOfDate = (value: string) => `${value}T00:00:00.000Z`;
const endOfDate = (value: string) => `${value}T23:59:59.999Z`;

const SYSTEM_KEYS = [
  "studentName",
  "parentName",
  "phone",
  "campusId",
  "academicYearId",
  "academicTargetId",
  "sectionId",
];

const empty = {
  enquiryId: "",
  studentName: "",
  parentName: "",
  phone: "",
  academicTargetId: "",
  sectionId: "",
};

const label = (value: string) =>
  value
    .toLowerCase()
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());

const getStatusVariant = (status: ApplicationStatus) => {
  switch (status) {
    case "DRAFT":
      return "secondary";
    case "SUBMITTED":
      return "default";
    case "APPROVED":
      return "brand";
    case "CONFIRMED":
      return "blue";
    case "REJECTED":
    case "CANCELLED":
      return "destructive";
    default:
      return "secondary";
  }
};

export function ApplicationWorkspace({
  confirmedOnly = false,
  applicationBasePath = "/admin/admissions/applications",
  studentBasePath = "/admin/students",
}: {
  confirmedOnly?: boolean;
  applicationBasePath?: string;
  studentBasePath?: string | null;
}) {
  const location = useLocation();
  const navigate = useNavigate();
  const [query, setQuery] = useSearchParams();
  const { selectedCampus, loading: campusLoading } = useSelectedCampus();
  const { selectedAcademicYear, loading: academicYearLoading } = useSelectedAcademicYear();
  const loadSequence = useRef(0);
  const operatingContextRef = useRef(
    `${selectedCampus?.id ?? ""}:${selectedAcademicYear?.id ?? ""}`,
  );
  const [items, setItems] = useState<AdmissionApplication[]>([]);
  const [enquiries, setEnquiries] = useState<Enquiry[]>([]);
  const [enquirySearch, setEnquirySearch] = useState("");
  const [enquirySearchBusy, setEnquirySearchBusy] = useState(false);
  const selectedCampusId = selectedCampus?.id;
  const selectedAcademicYearId = selectedAcademicYear?.id;
  const [classes, setClasses] = useState<AcademicClassOption[]>([]);
  const [sections, setSections] = useState<Section[]>([]);
  const [template, setTemplate] = useState<TenantTemplate | null>(null);
  const [form, setForm] = useState(empty);
  const [customFields, setCustomFields] = useState<Record<string, unknown>>({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const search = query.get("search") ?? "";
  const [draftSearch, setDraftSearch] = useState(search);
  const rawStatus = query.get("status") ?? "";
  const status: ApplicationStatus | "" = confirmedOnly
    ? "CONFIRMED"
    : statuses.includes(rawStatus as ApplicationStatus)
      ? (rawStatus as ApplicationStatus)
      : "";
  const academicTargetId = query.get("classId") ?? "";
  const sectionId = query.get("sectionId") ?? "";
  const dateFrom = query.get("from") ?? "";
  const dateTo = query.get("to") ?? "";
  const page = positiveInteger(query.get("page"), 1);
  const requestedPageSize = positiveInteger(query.get("pageSize"), 25);
  const pageSize = pageSizes.has(requestedPageSize) ? requestedPageSize : 25;
  const [total, setTotal] = useState(0);
  const [confirmation, setConfirmation] = useState<AdmissionApplication | null>(null);
  const [duplicateCheck, setDuplicateCheck] = useState<ApplicationDuplicateCheck | null>(null);
  const [duplicateReviewAcknowledged, setDuplicateReviewAcknowledged] = useState(false);
  const [resolvingStudentId, setResolvingStudentId] = useState("");

  const updateTemplateValue = (key: string, value: unknown) => {
    if (key in form) {
      setForm((current) => ({ ...current, [key]: String(value ?? "") }));
      return;
    }
    setCustomFields((current) => ({ ...current, [key]: value }));
  };

  const openConfirmedStudent = async (application: AdmissionApplication) => {
    if (!studentBasePath) return;
    try {
      setResolvingStudentId(application.id);
      setError(null);
      let student: Awaited<ReturnType<typeof getStudentByAdmissionApplicationId>> | undefined;
      try {
        student = await getStudentByAdmissionApplicationId(application.id);
      } catch (value) {
        if (!(value instanceof Error) || !value.message.includes("student was not created"))
          throw value;
        await confirmApplication(application.id, true, true);
        let lastError: unknown = value;
        for (let attempt = 0; attempt < 10; attempt += 1) {
          await new Promise((resolve) => window.setTimeout(resolve, 1_000));
          try {
            student = await getStudentByAdmissionApplicationId(application.id);
            break;
          } catch (retryError) {
            lastError = retryError;
            if (
              !(retryError instanceof Error) ||
              !retryError.message.includes("student was not created")
            )
              throw retryError;
          }
        }
        if (!student)
          throw new Error(
            "Student creation was retried, but the profile is still unavailable. Check the admission's campus and class setup, then try View Student again.",
            { cause: lastError },
          );
      }
      navigate(`${studentBasePath}/${student.id}`, {
        state: { from: `${location.pathname}${location.search}` },
      });
    } catch (value) {
      setError(
        value instanceof Error ? value.message : "Unable to open the admitted student record",
      );
    } finally {
      setResolvingStudentId("");
    }
  };

  const load = async () => {
    const sequence = ++loadSequence.current;
    if (campusLoading || academicYearLoading) return;
    if (!selectedCampus || !selectedAcademicYear) {
      setItems([]);
      setClasses([]);
      setSections([]);
      setTotal(0);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    setLoadFailed(false);
    try {
      const [applications, classRows, sectionRows] = await Promise.all([
        listApplicationPage({
          ...(status ? { status } : {}),
          campusId: selectedCampus.id,
          academicYearId: selectedAcademicYear.id,
          ...(academicTargetId ? { academicTargetId } : {}),
          ...(sectionId ? { sectionId } : {}),
          ...(confirmedOnly
            ? {
                ...(dateFrom ? { confirmedFrom: startOfDate(dateFrom) } : {}),
                ...(dateTo ? { confirmedTo: endOfDate(dateTo) } : {}),
              }
            : {
                ...(dateFrom ? { createdFrom: startOfDate(dateFrom) } : {}),
                ...(dateTo ? { createdTo: endOfDate(dateTo) } : {}),
              }),
          ...(search.trim() ? { search: search.trim() } : {}),
          page,
          pageSize,
        }),
        listClassesWithProgramContext(selectedCampus.id),
        listSections(selectedCampus.id),
      ]);
      if (sequence !== loadSequence.current) return;
      setItems(applications.items);
      setTotal(applications.total);
      setClasses(classRows.filter((item) => item.status === "ACTIVE"));
      setSections(sectionRows.filter((item) => item.status === "ACTIVE"));
    } catch (value) {
      if (sequence !== loadSequence.current) return;
      setLoadFailed(true);
      setError(value instanceof Error ? value.message : "Unable to load applications");
    } finally {
      if (sequence === loadSequence.current) setLoading(false);
    }
  };

  const startCreate = async () => {
    if (!selectedCampus || !selectedAcademicYear) return;
    setBusy(true);
    setError(null);
    try {
      const templates = await listTenantTemplates();
      const published =
        templates
          .filter((item) => item.status === "PUBLISHED" && item.layout === "APPLICATION_FORM")
          .sort(
            (left, right) =>
              (right.publishedVersion ?? right.version) - (left.publishedVersion ?? left.version),
          )[0] ?? null;
      setEnquiries([]);
      setEnquirySearch("");
      setTemplate(published);
      if (!published) {
        setError("Publish an admission form template under Setup → Templates first.");
        return;
      }
      setOpen(true);
    } catch (value) {
      setError(value instanceof Error ? value.message : "Unable to prepare a new application");
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (!open || !selectedCampusId || !selectedAcademicYearId || !enquirySearch.trim()) {
      setEnquiries([]);
      return;
    }
    let current = true;
    const timer = window.setTimeout(async () => {
      setEnquirySearchBusy(true);
      try {
        const result = await listEnquiryPage({
          campusId: selectedCampusId,
          academicYearId: selectedAcademicYearId,
          ...(enquirySearch.trim() ? { search: enquirySearch.trim() } : {}),
          limit: 20,
          offset: 0,
        });
        if (current)
          setEnquiries(
            result.items.filter((item) => item.status !== "CLOSED" && item.status !== "CONVERTED"),
          );
      } catch {
        if (current) setEnquiries([]);
      } finally {
        if (current) setEnquirySearchBusy(false);
      }
    }, 250);
    return () => {
      current = false;
      window.clearTimeout(timer);
    };
  }, [open, enquirySearch, selectedCampusId, selectedAcademicYearId]);

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    academicTargetId,
    confirmedOnly,
    dateFrom,
    dateTo,
    status,
    sectionId,
    selectedCampus?.id,
    campusLoading,
    selectedAcademicYear?.id,
    academicYearLoading,
    search,
    page,
    pageSize,
  ]);

  useEffect(() => setDraftSearch(search), [search]);
  useEffect(() => {
    const currentContext = `${selectedCampus?.id ?? ""}:${selectedAcademicYear?.id ?? ""}`;
    if (operatingContextRef.current === currentContext) return;
    operatingContextRef.current = currentContext;
    const next = new URLSearchParams(query);
    next.set("page", "1");
    setQuery(next, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCampus?.id, selectedAcademicYear?.id]);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (draftSearch === search) return;
      const next = new URLSearchParams(query);
      if (draftSearch.trim()) next.set("search", draftSearch.trim());
      else next.delete("search");
      next.set("page", "1");
      setQuery(next, { replace: true });
    }, 300);
    return () => window.clearTimeout(timer);
  }, [draftSearch, query, search, setQuery]);

  const updateQuery = (updates: Record<string, string | number | undefined>, resetPage = true) => {
    const next = new URLSearchParams(query);
    Object.entries(updates).forEach(([key, value]) => {
      if (value === undefined || value === "") next.delete(key);
      else next.set(key, String(value));
    });
    if (resetPage && !("page" in updates)) next.set("page", "1");
    setQuery(next, { replace: true });
  };

  const availableSections = sections.filter(
    (item) => !academicTargetId || item.classId === academicTargetId,
  );

  const selectEnquiry = (enquiryId: string) => {
    const enquiry = enquiries.find((item) => item.id === enquiryId);
    setForm((current) => ({
      ...current,
      enquiryId,
      studentName: enquiry?.studentName ?? current.studentName,
      parentName: enquiry?.parentName ?? current.parentName,
      phone: enquiry?.phone ?? current.phone,
      academicTargetId: enquiry?.academicTargetId ?? current.academicTargetId,
    }));
    setCustomFields({
      ...(enquiry?.customFields ?? {}),
      ...(enquiry?.email ? { student_email: enquiry.email } : {}),
      ...(enquiry?.dateOfBirth ? { date_of_birth: enquiry.dateOfBirth.slice(0, 10) } : {}),
      ...(enquiry?.gender ? { gender: enquiry.gender } : {}),
    });
  };

  const create = async (event: FormEvent) => {
    event.preventDefault();
    const saveDraft =
      (event.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "draft";
    if (!template || !selectedCampus || !selectedAcademicYear) {
      setError("Publish an admission template and select a campus and academic year first.");
      return;
    }
    setBusy(true);
    setError(null);
    const uploadedFileIds: string[] = [];
    let createdApplication: AdmissionApplication | undefined;
    try {
      const templateFields = template.fields;
      const emailValue = readApplicationTemplateValue(
          templateFields,
          customFields,
          ["student_email", "email"],
          /\bemail\b/,
        ),
        dobValue = readApplicationTemplateValue(
          templateFields,
          customFields,
          ["date_of_birth", "dateOfBirth"],
          /\bdate of birth\b|\bdob\b/,
        ),
        genderValue = readApplicationTemplateValue(
          templateFields,
          customFields,
          ["gender", "student_gender"],
          /\bgender\b/,
        ),
        addressValue = readApplicationTemplateValue(
          templateFields,
          customFields,
          ["address", "residential_address", "permanent_address"],
          /\baddress\b/,
        ),
        parentPhoneValue = readApplicationTemplateValue(
          templateFields,
          customFields,
          ["parent_phone", "parentPhone", "guardian_phone", "guardianPhone"],
          /\b(primary contact|parent phone|guardian phone|mobile number)\b/,
        ),
        parentRelationValue = readApplicationTemplateValue(
          templateFields,
          customFields,
          ["parent_relation", "parentRelation", "guardian_relation", "guardianRelation"],
          /\b(relationship|relation)\b/,
        );
      const documents: { fileId: string; documentType: string; fileName: string }[] = [];
      const preparedCustomFields = { ...customFields };
      for (const [key, value] of Object.entries(customFields)) {
        if (!(value instanceof File)) continue;
        const fieldLabel = templateFields.find((field) => field.key === key)?.label?.trim() || key;
        const displayFileName = studentDocumentUploadName(
          form.studentName,
          fieldLabel,
          new Date(),
          value.name,
        );
        const namedFile = new File([value], displayFileName, {
          type: value.type,
          lastModified: value.lastModified,
        });
        const stored = await uploadFile({
          file: namedFile,
          scopeType: "CAMPUS",
          scopeId: selectedCampus.id,
          metadata: {
            category: "admission_application",
            fieldKey: key,
            documentLabel: fieldLabel,
          },
        });
        uploadedFileIds.push(stored.id);
        documents.push({
          fileId: stored.id,
          documentType: fieldLabel,
          fileName: stored.fileName,
        });
        preparedCustomFields[key] = { fileId: stored.id, fileName: stored.fileName };
      }
      const savedDraft = await createApplication({
        ...(form.enquiryId ? { enquiryId: form.enquiryId } : {}),
        campusId: selectedCampus.id,
        academicYearId: selectedAcademicYear.id,
        academicTargetId: form.academicTargetId,
        ...(form.sectionId ? { sectionId: form.sectionId } : {}),
        studentName: form.studentName,
        parentName: form.parentName,
        phone: form.phone,
        ...(typeof emailValue === "string" && emailValue.trim()
          ? { email: emailValue.trim() }
          : {}),
        ...(typeof dobValue === "string" && dobValue
          ? { dateOfBirth: new Date(`${dobValue.slice(0, 10)}T00:00:00.000Z`).toISOString() }
          : {}),
        ...(typeof genderValue === "string" &&
        ["MALE", "FEMALE", "OTHER"].includes(genderValue.toUpperCase())
          ? { gender: genderValue.toUpperCase() as "MALE" | "FEMALE" | "OTHER" }
          : {}),
        ...(typeof addressValue === "string" && addressValue.trim()
          ? { address: addressValue.trim() }
          : {}),
        ...(typeof (parentPhoneValue ?? form.phone) === "string" &&
        String(parentPhoneValue ?? form.phone).trim()
          ? { parentPhone: String(parentPhoneValue ?? form.phone).trim() }
          : {}),
        ...(typeof parentRelationValue === "string" && parentRelationValue.trim()
          ? { parentRelation: parentRelationValue.trim() }
          : {}),
        templateId: template.id,
        templateVersion: template.publishedVersion ?? template.version,
        customFields: preparedCustomFields,
        documents,
      });
      createdApplication = savedDraft;
      let saved: AdmissionApplication;
      try {
        saved = saveDraft ? savedDraft : await submitApplication(savedDraft.id);
      } catch (value) {
        setItems((current) => (page === 1 ? [savedDraft, ...current].slice(0, pageSize) : current));
        setTotal((current) => current + 1);
        setOpen(false);
        setForm(empty);
        setCustomFields({});
        setError(
          `Application saved as a draft, but could not be submitted: ${value instanceof Error ? value.message : "try again from the application list"}`,
        );
        return;
      }
      setItems((current) => (page === 1 ? [saved, ...current].slice(0, pageSize) : current));
      setTotal((current) => current + 1);
      updateQuery({ page: 1 }, false);
      setForm(empty);
      setCustomFields({});
      setOpen(false);
    } catch (value) {
      if (!createdApplication && uploadedFileIds.length) {
        await Promise.allSettled(uploadedFileIds.map((id) => deleteFile(id)));
      }
      setError(value instanceof Error ? value.message : "Unable to create application");
    } finally {
      setBusy(false);
    }
  };

  const replace = (saved: AdmissionApplication) =>
    setItems((current) => current.map((item) => (item.id === saved.id ? saved : item)));

  const act = async (
    item: AdmissionApplication,
    action: "submit" | "approve" | "reject" | "cancel",
  ) => {
    const reason =
      action === "reject"
        ? window.prompt("Reason for rejection")
        : action === "cancel"
          ? window.prompt("Reason for cancellation")
          : undefined;
    if ((action === "reject" || action === "cancel") && !reason?.trim()) return;
    setBusy(true);
    setError(null);
    try {
      replace(
        action === "submit"
          ? await submitApplication(item.id)
          : action === "approve"
            ? await approveApplication(item.id, "Application and submitted records verified")
            : action === "reject"
              ? await rejectApplication(item.id, reason!)
              : await cancelApplication(item.id, reason!),
      );
    } catch (value) {
      setError(value instanceof Error ? value.message : "Unable to update application");
    } finally {
      setBusy(false);
    }
  };

  const reviewForConfirmation = async (item: AdmissionApplication) => {
    setBusy(true);
    setError(null);
    try {
      setDuplicateCheck(await checkApplicationDuplicates(item.id));
      setDuplicateReviewAcknowledged(false);
      setConfirmation(item);
    } catch (value) {
      setError(value instanceof Error ? value.message : "Unable to complete duplicate review");
    } finally {
      setBusy(false);
    }
  };

  const confirm = async () => {
    if (!confirmation || !duplicateCheck) return;
    setBusy(true);
    setError(null);
    try {
      replace(await confirmApplication(confirmation.id, duplicateReviewAcknowledged));
      setConfirmation(null);
      setDuplicateCheck(null);
      setDuplicateReviewAcknowledged(false);
    } catch (value) {
      setError(value instanceof Error ? value.message : "Admission confirmation failed");
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <LoadingState label="Loading admission applications" />;
  if (error && !items.length && loadFailed)
    return <ErrorState message={error} retry={() => void load()} />;

  const draftCount = items.filter((i) => i.status === "DRAFT").length;
  const reviewCount = items.filter((i) => ["SUBMITTED", "APPROVED"].includes(i.status)).length;
  const confirmedCount = items.filter((i) => i.status === "CONFIRMED").length;

  return (
    <section className="space-y-6 font-sans text-slate-900 pb-12">
      {/* Top Header Title */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            {confirmedOnly ? "Admitted Students" : "Admission Applications"}
          </h1>
          <p className="mt-0.5 text-xs text-slate-500">
            {confirmedOnly
              ? `Review confirmed admissions and view student profile directory records for ${selectedCampus?.name ?? "Campus"}`
              : `Prepare, review, approve, and confirm student admissions for ${selectedCampus?.name ?? "Campus"}`}
          </p>
        </div>

        {!confirmedOnly && (
          <Button
            size="sm"
            disabled={busy || !selectedCampus || !selectedAcademicYear}
            onClick={() => void startCreate()}
            className="h-9 px-4 text-xs font-semibold bg-blue-600 text-white hover:bg-blue-700 shadow-xs"
          >
            <Plus className="h-4 w-4 mr-1.5" />
            New Application
          </Button>
        )}
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs font-medium text-rose-700 shadow-xs"
        >
          {error}
        </div>
      )}

      {/* 4 KPI Summary Cards Bar */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs flex flex-col justify-between h-[96px]">
          <div className="h-5 flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
              {confirmedOnly ? "Total Admitted" : "Total Applications"}
            </span>
            <div className="h-7 w-7 rounded-full bg-blue-50 flex items-center justify-center text-blue-600 shrink-0">
              <Users className="h-3.5 w-3.5" />
            </div>
          </div>
          <div className="text-2xl font-black text-slate-900 leading-none">{total}</div>
          <div className="text-[11px] text-slate-500 font-medium leading-none">
            {confirmedOnly ? "Confirmed student enrollments" : "All application records"}
          </div>
        </div>

        {!confirmedOnly && (
          <>
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs flex flex-col justify-between h-[96px]">
              <div className="h-5 flex items-center justify-between">
                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                  Drafts
                </span>
                <div className="h-7 w-7 rounded-full bg-slate-100 flex items-center justify-center text-slate-600 shrink-0">
                  <FileText className="h-3.5 w-3.5" />
                </div>
              </div>
              <div className="text-2xl font-black text-slate-800 leading-none">{draftCount}</div>
              <div className="text-[11px] text-slate-500 font-medium leading-none">
                Incomplete draft applications
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs flex flex-col justify-between h-[96px]">
              <div className="h-5 flex items-center justify-between">
                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                  Under Review
                </span>
                <div className="h-7 w-7 rounded-full bg-purple-50 flex items-center justify-center text-purple-600 shrink-0">
                  <FileCheck2 className="h-3.5 w-3.5" />
                </div>
              </div>
              <div className="text-2xl font-black text-purple-600 leading-none">{reviewCount}</div>
              <div className="text-[11px] text-slate-500 font-medium leading-none">
                Submitted / Verified applications
              </div>
            </div>
          </>
        )}

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs flex flex-col justify-between h-[96px]">
          <div className="h-5 flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
              Confirmed on this page
            </span>
            <div className="h-7 w-7 rounded-full bg-emerald-50 flex items-center justify-center text-emerald-600 shrink-0">
              <UserCheck className="h-3.5 w-3.5" />
            </div>
          </div>
          <div className="text-2xl font-black text-emerald-600 leading-none">{confirmedCount}</div>
          <div className="text-[11px] text-slate-500 font-medium leading-none">
            Within the current page of results
          </div>
        </div>
      </div>

      {/* Toolbar Filter Card */}
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,9rem),1fr))] items-center gap-2 rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs">
        <div className="relative min-w-0 sm:col-span-2">
          <Search
            size={15}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
          />
          <Input
            aria-label="Search applications"
            placeholder="Search applicant name, parent, phone or application #"
            value={draftSearch}
            onChange={(event) => setDraftSearch(event.target.value)}
            className="pl-9 h-9 text-xs"
          />
        </div>

        {!confirmedOnly && (
          <ModernSelect
            aria-label="Filter application status"
            value={status}
            onValueChange={(val) => updateQuery({ status: val })}
            placeholder="All Statuses"
            className="h-9 w-full min-w-0"
            options={[
              { label: "All Statuses", value: "" },
              ...statuses.map((value) => ({ label: label(value), value })),
            ]}
          />
        )}

        <ModernSelect
          aria-label="Filter application class"
          value={academicTargetId}
          onValueChange={(val) => updateQuery({ classId: val, sectionId: undefined })}
          placeholder="All Classes"
          className="h-9 w-full min-w-0"
          options={[
            { label: "All Classes", value: "" },
            ...classes.map((item) => ({ label: academicClassOptionLabel(item), value: item.id })),
          ]}
        />

        <ModernSelect
          aria-label="Filter application section"
          value={sectionId}
          onValueChange={(val) => updateQuery({ sectionId: val })}
          placeholder="All Sections"
          className="h-9 w-full min-w-0"
          options={[
            { label: "All Sections", value: "" },
            ...availableSections.map((item) => {
              const academicClass = classes.find((row) => row.id === item.classId);
              return {
                label: academicTargetId
                  ? item.name
                  : `${academicClass ? academicClassOptionLabel(academicClass) : "Class"} - ${item.name}`,
                value: item.id,
              };
            }),
          ]}
        />
        <DateInput
          aria-label={`${confirmedOnly ? "Admissions confirmed" : "Applications created"} from date`}
          title="From date"
          value={dateFrom}
          onChange={(value) => updateQuery({ from: value })}
          className="h-9 w-full min-w-0"
        />
        <DateInput
          aria-label={`${confirmedOnly ? "Admissions confirmed" : "Applications created"} to date`}
          title="To date"
          min={dateFrom || undefined}
          value={dateTo}
          onChange={(value) => updateQuery({ to: value })}
          className="h-9 w-full min-w-0"
        />
        <div className="flex flex-wrap items-center justify-end gap-2">
          {(search ||
            (!confirmedOnly && status) ||
            academicTargetId ||
            sectionId ||
            dateFrom ||
            dateTo) && (
            <Button
              variant="outline"
              size="sm"
              className="h-9 text-xs font-semibold"
              onClick={() => {
                setDraftSearch("");
                setQuery(new URLSearchParams({ page: "1", pageSize: String(pageSize) }), {
                  replace: true,
                });
              }}
            >
              <RotateCcw className="mr-1 h-3.5 w-3.5" /> Clear
            </Button>
          )}

          <span className="text-xs font-semibold text-slate-500 bg-slate-100 px-2.5 py-1.5 rounded-lg border border-slate-200 whitespace-nowrap">
            {total} Record{total === 1 ? "" : "s"}
          </span>
        </div>
      </div>

      {/* Data Table Container */}
      {items.length ? (
        <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
          <Table>
            <TableHeader className="bg-slate-50">
              <TableRow className="border-b border-slate-200">
                <TableHead className="font-bold text-slate-700 text-xs py-3">
                  Applicant Name
                </TableHead>
                <TableHead className="font-bold text-slate-700 text-xs py-3">
                  Target Class
                </TableHead>
                <TableHead className="font-bold text-slate-700 text-xs py-3">
                  Parent & Contact
                </TableHead>
                <TableHead className="font-bold text-slate-700 text-xs py-3">Status</TableHead>
                <TableHead className="font-bold text-slate-700 text-xs py-3 text-right">
                  Actions
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="divide-y divide-slate-100">
              {items.map((item) => (
                <TableRow key={item.id} className="hover:bg-slate-50/60 transition-colors">
                  <TableCell className="py-3">
                    <div className="flex items-center gap-3">
                      <div className="h-9 w-9 rounded-lg bg-blue-100 text-blue-700 font-bold flex items-center justify-center text-xs shrink-0">
                        {item.studentName.charAt(0)}
                      </div>
                      <div>
                        {confirmedOnly ? (
                          <button
                            type="button"
                            className="font-bold text-slate-900 text-xs hover:text-blue-600 transition-colors text-left"
                            onClick={() => void openConfirmedStudent(item)}
                          >
                            {item.studentName}
                          </button>
                        ) : (
                          <Link
                            className="font-bold text-slate-900 text-xs hover:text-blue-600 transition-colors"
                            to={`${applicationBasePath}/${item.id}`}
                          >
                            {item.studentName}
                          </Link>
                        )}
                        <p className="text-[11px] text-slate-400 font-mono mt-0.5">
                          {item.status === "CONFIRMED" && item.admissionNumber
                            ? `Adm: ${item.admissionNumber} • App: ${item.applicationNumber}`
                            : (item.applicationNumber ?? "Draft · App # assigned on submit")}
                        </p>
                      </div>
                    </div>
                  </TableCell>

                  <TableCell className="py-3 text-xs">
                    <Badge variant="secondary" className="font-semibold">
                      {academicClassLabelForId(classes, item.academicTargetId, "—")}
                    </Badge>
                    {item.sectionId && (
                      <p className="mt-1 text-[11px] text-slate-500">
                        {sections.find((row) => row.id === item.sectionId)?.name ?? "Section"}
                      </p>
                    )}
                  </TableCell>

                  <TableCell className="py-3 text-xs">
                    <p className="font-semibold text-slate-800">{item.phone}</p>
                    <p className="text-[11px] text-slate-400">
                      Parent: {item.parentName || "Not provided"}
                    </p>
                  </TableCell>

                  <TableCell className="py-3 text-xs">
                    <Badge variant={getStatusVariant(item.status)}>{label(item.status)}</Badge>
                  </TableCell>

                  <TableCell className="py-3 text-right">
                    <div className="flex items-center justify-end gap-1.5">
                      {confirmedOnly ? (
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-8 px-2.5 text-xs font-semibold text-blue-700 border-blue-200 bg-blue-50/50 hover:bg-blue-100"
                          disabled={resolvingStudentId === item.id}
                          onClick={() => void openConfirmedStudent(item)}
                        >
                          {resolvingStudentId === item.id ? "Opening..." : "View Student"}
                        </Button>
                      ) : (
                        <Button
                          asChild
                          variant="outline"
                          size="sm"
                          className="h-8 px-2.5 text-xs font-semibold"
                        >
                          <Link to={`${applicationBasePath}/${item.id}`}>View Details</Link>
                        </Button>
                      )}

                      {item.status === "DRAFT" && !confirmedOnly && (
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={busy}
                          onClick={() => void act(item, "submit")}
                          className="h-8 px-2.5 text-xs font-semibold text-blue-700 border-blue-200 bg-blue-50/50 hover:bg-blue-100"
                        >
                          <Send className="h-3.5 w-3.5 mr-1" /> Submit
                        </Button>
                      )}

                      {item.status === "SUBMITTED" && !confirmedOnly && (
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={busy}
                          onClick={() => void act(item, "approve")}
                          className="h-8 px-2.5 text-xs font-semibold text-purple-700 border-purple-200 bg-purple-50/50 hover:bg-purple-100"
                        >
                          <FileCheck2 className="h-3.5 w-3.5 mr-1" /> Approve
                        </Button>
                      )}

                      {item.status === "APPROVED" && !confirmedOnly && (
                        <Button
                          size="sm"
                          disabled={busy || !item.academicTargetId?.trim()}
                          title={
                            item.academicTargetId?.trim()
                              ? "Confirm admission"
                              : "Assign a class in the application before confirming admission"
                          }
                          onClick={() => void reviewForConfirmation(item)}
                          className="h-8 px-2.5 text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 shadow-xs"
                        >
                          <Check className="h-3.5 w-3.5 mr-1" /> Confirm Admission
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>

          <div className="border-t border-slate-200 p-3 bg-slate-50">
            <ServerPagination
              page={page}
              pageSize={pageSize}
              total={total}
              onPageChange={(value) => updateQuery({ page: value }, false)}
              onPageSizeChange={(value) => {
                updateQuery({ pageSize: value, page: 1 }, false);
              }}
            />
          </div>
        </div>
      ) : (
        <EmptyState
          title={confirmedOnly ? "No admitted students" : "No applications found"}
          description={
            confirmedOnly
              ? "Confirmed admission applications will automatically sync and display here."
              : "Create a new admission application or change selected search filters."
          }
        />
      )}

      {/* Modal for Creating Application */}
      <Modal
        open={open}
        title="New Admission Application"
        description={`${template?.name ?? "Application Form"} • ${selectedCampus?.name ?? "No Campus"} • ${selectedAcademicYear?.name ?? "No Academic Year"}`}
        className="sm:max-w-3xl"
        onClose={() => setOpen(false)}
      >
        <form onSubmit={(e) => void create(e)} className="space-y-4 font-sans text-xs">
          {
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-slate-700">
                Link to Enquiry (Optional)
              </Label>
              <Input
                aria-label="Search enquiries to link"
                placeholder="Search by student name or contact number"
                value={enquirySearch}
                onChange={(event) => setEnquirySearch(event.target.value)}
              />
              {!enquirySearch.trim() && (
                <p className="text-[11px] text-slate-500">
                  Enter a student name or contact number to find an enquiry.
                </p>
              )}
              {enquirySearchBusy ? <p className="text-[11px] text-slate-500">Searching…</p> : null}
              {enquiries.length > 0 && (
                <div className="max-h-36 overflow-y-auto rounded-lg border border-slate-200">
                  {enquiries.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => selectEnquiry(item.id)}
                      className={`block w-full border-b border-slate-100 px-3 py-2 text-left last:border-0 hover:bg-blue-50 ${form.enquiryId === item.id ? "bg-blue-50" : ""}`}
                    >
                      <span className="font-semibold">{item.studentName}</span>
                      <span className="ml-2 text-slate-500">{item.phone}</span>
                    </button>
                  ))}
                </div>
              )}
              {form.enquiryId && (
                <p className="text-[11px] text-emerald-700">Enquiry linked and details filled.</p>
              )}
            </div>
          }

          {template && (
            <div className="pt-1">
              <TemplateFields
                template={template}
                values={{
                  ...customFields,
                  ...form,
                  campusId: selectedCampus?.id ?? "",
                  academicYearId: selectedAcademicYear?.id ?? "",
                }}
                systemKeys={SYSTEM_KEYS}
                scope="APPLICATION"
                onChange={updateTemplateValue}
                renderField={(field) => {
                  if (field.label.toLowerCase().includes("last grade attended")) {
                    return (
                      <Input
                        aria-label={field.label}
                        required={field.required}
                        value={String(customFields[field.key] ?? "")}
                        placeholder="Enter previous class, grade, year or semester"
                        onChange={(event) => updateTemplateValue(field.key, event.target.value)}
                        className="h-9 text-xs"
                      />
                    );
                  }
                  if (field.key === "academicTargetId") {
                    return (
                      <select
                        aria-label={field.label}
                        required={field.required}
                        value={form.academicTargetId}
                        onChange={(event) =>
                          setForm((current) => ({
                            ...current,
                            academicTargetId: event.target.value,
                            sectionId: "",
                          }))
                        }
                        className="flex h-9 w-full rounded-lg border border-slate-200 bg-white px-3 py-1 text-xs outline-none focus:ring-2 focus:ring-blue-500/20"
                      >
                        <option value="">Select target class</option>
                        {classes.map((item) => (
                          <option key={item.id} value={item.id}>
                            {academicClassOptionLabel(item)}
                          </option>
                        ))}
                      </select>
                    );
                  }
                  if (field.key === "sectionId") {
                    return (
                      <select
                        aria-label={field.label}
                        value={form.sectionId}
                        onChange={(event) =>
                          setForm((current) => ({ ...current, sectionId: event.target.value }))
                        }
                        className="flex h-9 w-full rounded-lg border border-slate-200 bg-white px-3 py-1 text-xs outline-none focus:ring-2 focus:ring-blue-500/20"
                      >
                        <option value="">Select section</option>
                        {sections
                          .filter(
                            (item) =>
                              !form.academicTargetId || item.classId === form.academicTargetId,
                          )
                          .map((item) => (
                            <option key={item.id} value={item.id}>
                              {item.name}
                            </option>
                          ))}
                      </select>
                    );
                  }
                  if (field.key === "campusId" || field.key === "academicYearId") {
                    return (
                      <Input
                        aria-label={field.label}
                        value={
                          field.key === "campusId"
                            ? (selectedCampus?.name ?? "")
                            : (selectedAcademicYear?.name ?? "")
                        }
                        disabled
                      />
                    );
                  }
                  if (field.label.toLowerCase() === "academic year") {
                    return (
                      <Input
                        aria-label={field.label}
                        value={selectedAcademicYear?.name ?? ""}
                        disabled
                        className="h-9 text-xs"
                      />
                    );
                  }
                  return null;
                }}
              />
            </div>
          )}

          <Separator />

          <div className="flex justify-end gap-2 pt-1">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setOpen(false)}
              className="h-9 text-xs font-semibold"
            >
              Cancel
            </Button>
            <Button type="submit" value="draft" variant="outline" size="sm" disabled={busy}>
              Save draft
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={busy}
              className="h-9 text-xs font-semibold bg-blue-600 text-white hover:bg-blue-700"
            >
              Create & Submit Application
            </Button>
          </div>
        </form>
      </Modal>

      {/* Duplicate Check Review Modal for Confirmation */}
      {confirmation && duplicateCheck && (
        <Modal
          open={!!confirmation}
          title="Confirm Admission"
          description={`Applicant: ${confirmation.studentName} • ${confirmation.applicationNumber}`}
          onClose={() => {
            setConfirmation(null);
            setDuplicateCheck(null);
            setDuplicateReviewAcknowledged(false);
          }}
        >
          <div className="space-y-4 text-xs font-sans">
            <ApplicationDuplicateReview
              check={duplicateCheck}
              acknowledged={duplicateReviewAcknowledged}
              onAcknowledgedChange={setDuplicateReviewAcknowledged}
            />

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setConfirmation(null);
                  setDuplicateCheck(null);
                  setDuplicateReviewAcknowledged(false);
                }}
                className="h-9 text-xs font-semibold"
              >
                Cancel
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={
                  busy ||
                  !confirmation.academicTargetId?.trim() ||
                  (duplicateCheck.hasPotentialDuplicates && !duplicateReviewAcknowledged)
                }
                onClick={() => void confirm()}
                className="h-9 text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700"
              >
                Confirm Admission
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </section>
  );
}
