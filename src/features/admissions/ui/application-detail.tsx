import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Download,
  FileText,
  GraduationCap,
  Printer,
  UserCheck,
  UserRound,
  XCircle,
} from "lucide-react";
import {
  approveApplication,
  checkApplicationDuplicates,
  confirmApplication,
  getApplication,
  rejectApplication,
  updateApplication,
} from "../api/applications.api";
import type {
  AdmissionApplication,
  ApplicationDuplicateCheck,
  ApplicationStatus,
} from "../model/application.types";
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
import { applicationDocumentDisplayName } from "../../students/lib/student-document-name";
import { getStudentByAdmissionApplicationId } from "../../students/api/students.api";
import { getFileDownloadUrl } from "../../storage/api/files.api";
import { listTenantTemplates } from "../../tenant-settings/api/settings.api";
import type { TenantTemplate } from "../../tenant-settings/model/settings.types";
import { readApplicationTemplateValue } from "../lib/application-template-values";
import { Badge } from "../../../shared/ui/badge";
import { Button } from "../../../shared/ui/button";
import { ErrorState, LoadingState } from "../../../shared/ui/page-state";
import { Modal } from "../../../shared/ui/modal";
import { Input } from "../../../shared/ui/input";
import { useSession } from "../../session/model/session-provider";
import { ApplicationDuplicateReview } from "./application-duplicate-review";

const displayDate = (value?: string) =>
  value
    ? new Intl.DateTimeFormat("en-IN", {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "Asia/Kolkata",
      }).format(new Date(value))
    : "Not recorded";

const label = (value: string) =>
  value
    .toLowerCase()
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());

function displayDateOfBirth(value: unknown) {
  if (typeof value !== "string" || !value.trim()) return "Not recorded";
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(value)) return value;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime())
    ? "Not recorded"
    : new Intl.DateTimeFormat("en-IN", { dateStyle: "short", timeZone: "UTC" }).format(parsed);
}

export function ApplicationDetail({
  backPath = "/admin/admissions/applications",
  studentBasePath = "/admin/students",
}: {
  backPath?: string;
  studentBasePath?: string | null;
}) {
  const { applicationId = "" } = useParams();
  const navigate = useNavigate();
  const { session } = useSession();
  const canUpdate =
    session?.user.role === "TENANT_ADMIN" ||
    session?.user.permissions.includes("admissions.application.update");
  const [draftOpen, setDraftOpen] = useState(false);
  const [draftError, setDraftError] = useState("");
  const [record, setRecord] = useState<AdmissionApplication | null>(null);
  const [academicLabels, setAcademicLabels] = useState({
    academicClass: "Not assigned",
    section: "Not assigned",
  });
  const [classes, setClasses] = useState<AcademicClassOption[]>([]);
  const [sections, setSections] = useState<Section[]>([]);
  const [applicationTemplate, setApplicationTemplate] = useState<TenantTemplate | null>(null);
  const [placementClassId, setPlacementClassId] = useState("");
  const [placementSectionId, setPlacementSectionId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [openingStudent, setOpeningStudent] = useState(false);
  const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
  const [rejectionReason, setRejectionReason] = useState("");
  const [openingDocumentId, setOpeningDocumentId] = useState("");
  const [documentError, setDocumentError] = useState<string | null>(null);
  const [duplicateCheck, setDuplicateCheck] = useState<ApplicationDuplicateCheck | null>(null);
  const [duplicateReviewAcknowledged, setDuplicateReviewAcknowledged] = useState(false);

  const load = useCallback(async () => {
    if (!applicationId) return;
    setError(null);
    try {
      const data = await getApplication(applicationId);
      const admittedStudent =
        data.status === "CONFIRMED"
          ? await getStudentByAdmissionApplicationId(data.id).catch(() => null)
          : null;
      const effectiveCampusId = admittedStudent?.enrollment.campusId ?? data.campusId;
      const effectiveClassId = admittedStudent?.enrollment.classId ?? data.academicTargetId;
      const effectiveSectionId = admittedStudent
        ? admittedStudent.enrollment.sectionId
        : data.sectionId;
      const [classRows, sectionRows, templates] = await Promise.all([
        listClassesWithProgramContext(effectiveCampusId),
        listSections(effectiveCampusId),
        listTenantTemplates().catch(() => []),
      ]);
      setClasses(classRows);
      setSections(sectionRows);
      setApplicationTemplate(templates.find((item) => item.id === data.templateId) ?? null);
      setPlacementClassId(effectiveClassId);
      setPlacementSectionId(effectiveSectionId ?? "");
      setRecord(data);
      setAcademicLabels({
        academicClass: academicClassLabelForId(classRows, effectiveClassId, "Not assigned"),
        section: sectionRows.find((item) => item.id === effectiveSectionId)?.name ?? "Not assigned",
      });
    } catch (value) {
      setError(value instanceof Error ? value.message : "Unable to load application details");
    }
  }, [applicationId]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleApprove = async () => {
    if (!record) return;
    setBusy(true);
    try {
      await approveApplication(record.id, "Approved by administrator");
      await load();
    } catch (val) {
      setError(val instanceof Error ? val.message : "Failed to approve application");
    } finally {
      setBusy(false);
    }
  };

  const handleConfirm = async () => {
    if (!record) return;
    setBusy(true);
    setError(null);
    try {
      setDuplicateCheck(await checkApplicationDuplicates(record.id));
      setDuplicateReviewAcknowledged(false);
    } catch (val) {
      setError(val instanceof Error ? val.message : "Unable to check for possible duplicates");
    } finally {
      setBusy(false);
    }
  };

  const confirmAfterDuplicateReview = async () => {
    if (!record || !duplicateCheck) return;
    setBusy(true);
    setError(null);
    try {
      await confirmApplication(record.id, duplicateReviewAcknowledged);
      setDuplicateCheck(null);
      setDuplicateReviewAcknowledged(false);
      await load();
    } catch (val) {
      setError(val instanceof Error ? val.message : "Failed to confirm admission");
    } finally {
      setBusy(false);
    }
  };

  const handlePlacementChange = async (classId: string, sectionId: string) => {
    if (!record || !classId) return;
    setPlacementClassId(classId);
    setPlacementSectionId(sectionId);
    setBusy(true);
    setError(null);
    try {
      await updateApplication(record.id, {
        academicTargetId: classId,
        sectionId,
      });
      await load();
    } catch (value) {
      await load();
      setError(value instanceof Error ? value.message : "Failed to update class placement");
    } finally {
      setBusy(false);
    }
  };

  const handleReject = async () => {
    if (!record) return;
    const reason = rejectionReason.trim();
    if (!reason) return;
    setBusy(true);
    try {
      await rejectApplication(record.id, reason);
      setRejectDialogOpen(false);
      setRejectionReason("");
      await load();
    } catch (val) {
      setError(val instanceof Error ? val.message : "Failed to reject application");
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadDocument = async (fileId: string) => {
    setOpeningDocumentId(fileId);
    setDocumentError(null);
    try {
      const downloadUrl = await getFileDownloadUrl(fileId);
      window.open(downloadUrl, "_blank", "noopener,noreferrer");
    } catch (value) {
      setDocumentError(
        value instanceof Error ? value.message : "Unable to open the application document",
      );
    } finally {
      setOpeningDocumentId("");
    }
  };

  const handleOpenStudent = async () => {
    if (!record || !studentBasePath) return;
    setOpeningStudent(true);
    setError(null);
    try {
      let student: Awaited<ReturnType<typeof getStudentByAdmissionApplicationId>> | undefined;
      try {
        student = await getStudentByAdmissionApplicationId(record.id);
      } catch (value) {
        if (!(value instanceof Error) || !value.message.includes("student was not created"))
          throw value;
        await confirmApplication(record.id, true, true);
        let lastError: unknown = value;
        for (let attempt = 0; attempt < 10; attempt += 1) {
          await new Promise((resolve) => window.setTimeout(resolve, 1_000));
          try {
            student = await getStudentByAdmissionApplicationId(record.id);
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
      navigate(`${studentBasePath}/${student.id}`);
    } catch (value) {
      setError(value instanceof Error ? value.message : "Unable to open the student profile");
    } finally {
      setOpeningStudent(false);
    }
  };

  if (error) return <ErrorState message={error} retry={load} />;
  if (!record) return <LoadingState label="Loading admission application details..." />;

  const canEditPlacement =
    canUpdate && !["CONFIRMED", "REJECTED", "CANCELLED"].includes(record.status);
  const documents = record.documents.map((doc) => ({
    ...doc,
    fileName: applicationDocumentDisplayName(doc.fileName, record.studentName, doc.documentType),
  }));
  const availableSections = sections.filter(
    (section) => section.classId === placementClassId && section.status === "ACTIVE",
  );
  const mappedFieldLabels =
    /^(full name of student|student name|date of birth|dob|gender|primary contact number|primary contact|email address|student email|residential address|address|parent guardian name|parent name|guardian name|applying for class grade|applying for class|academic year)$/;
  const additionalFields = (applicationTemplate?.fields ?? [])
    .filter((field) => field.visible && field.type !== "document")
    .filter(
      (field) =>
        !mappedFieldLabels.test(
          field.label
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, " ")
            .trim(),
        ),
    )
    .flatMap((field) => {
      const value = record.customFields?.[field.key];
      if (value === undefined || value === null || value === "" || typeof value === "object")
        return [];
      return [
        [field.label, typeof value === "boolean" ? (value ? "Yes" : "No") : String(value)] as const,
      ];
    });
  const templateValue = (keys: string[], pattern: RegExp) =>
    readApplicationTemplateValue(
      applicationTemplate?.fields ?? [],
      record.customFields ?? {},
      keys,
      pattern,
    );
  const genderValue = record.gender ?? templateValue(["gender"], /\bgender\b/);
  const dateOfBirthValue =
    record.dateOfBirth ??
    templateValue(["date_of_birth", "dateOfBirth"], /\bdate of birth\b|\bdob\b/);
  const contactValue =
    record.parentPhone ??
    templateValue(
      ["parent_phone", "parentPhone", "guardian_phone", "guardianPhone"],
      /\b(primary contact|parent phone|guardian phone|mobile number)\b/,
    ) ??
    record.phone;
  const emailValue = record.email ?? templateValue(["student_email", "email"], /\bemail\b/);
  const relationValue =
    record.parentRelation ??
    templateValue(
      ["parent_relation", "parentRelation", "guardian_relation", "guardianRelation"],
      /\b(relationship|relation)\b/,
    );
  const addressValue =
    record.address ??
    templateValue(["address", "residential_address", "permanent_address"], /\baddress\b/);
  const getStatusBadge = (status: ApplicationStatus) => {
    switch (status) {
      case "DRAFT":
        return <Badge variant="secondary">Draft</Badge>;
      case "SUBMITTED":
        return <Badge variant="blue">Submitted</Badge>;
      case "APPROVED":
        return <Badge variant="brand">Approved</Badge>;
      case "CONFIRMED":
        return <Badge variant="blue">Admission Confirmed</Badge>;
      case "REJECTED":
      case "CANCELLED":
        return <Badge variant="destructive">Rejected</Badge>;
      default:
        return <Badge variant="secondary">{status}</Badge>;
    }
  };

  return (
    <section className="space-y-6 pb-12 font-sans text-slate-900 leading-normal">
      {/* Top Header & Actions */}
      <Modal open={draftOpen} title="Edit applicant details" onClose={() => setDraftOpen(false)}>
        <form
          className="space-y-4"
          onSubmit={async (event) => {
            event.preventDefault();
            if (!canUpdate || record.status !== "DRAFT" || busy) return;
            const form = new FormData(event.currentTarget);
            setBusy(true);
            setDraftError("");
            try {
              const phone = String(form.get("phone")).trim();
              const updated = await updateApplication(record.id, {
                studentName: String(form.get("studentName")).trim(),
                phone,
                ...(record.parentPhone === record.phone ? { parentPhone: phone } : {}),
              });
              setRecord(updated);
              setDraftOpen(false);
            } catch (value) {
              setDraftError(
                value instanceof Error ? value.message : "Unable to save applicant details.",
              );
            } finally {
              setBusy(false);
            }
          }}
        >
          <label className="block">
            Student name
            <Input name="studentName" defaultValue={record.studentName} required />
          </label>
          <label className="block">
            Contact number
            <Input type="tel" name="phone" defaultValue={record.phone} />
          </label>
          {draftError && (
            <p role="alert" className="text-red-700">
              {draftError}
            </p>
          )}
          <Button type="submit" disabled={busy}>
            Save changes
          </Button>
        </form>
      </Modal>
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div className="flex items-center gap-3 min-w-0">
          <Button asChild variant="outline" size="sm" className="h-8 text-xs font-semibold">
            <Link to={backPath}>
              <ArrowLeft className="h-3.5 w-3.5 mr-1" /> Back to Applications
            </Link>
          </Button>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-extrabold text-slate-900 truncate">
                {record.studentName}
              </h1>
              {getStatusBadge(record.status)}
            </div>
            <p className="text-xs text-slate-500 font-medium mt-0.5">
              Application No: {record.applicationNumber ?? "Not assigned"}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {record.status === "DRAFT" && canUpdate && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setDraftError("");
                setDraftOpen(true);
              }}
            >
              Edit applicant details
            </Button>
          )}
          {record.status === "CONFIRMED" && studentBasePath && (
            <Button
              size="sm"
              variant="outline"
              disabled={openingStudent}
              onClick={() => void handleOpenStudent()}
              className="h-8 text-xs font-semibold text-blue-700 border-blue-200 hover:bg-blue-50"
            >
              {openingStudent ? "Opening student…" : "View Student"}
            </Button>
          )}
          <Button
            size="sm"
            variant="outline"
            onClick={() => window.print()}
            className="h-8 text-xs font-semibold"
          >
            <Printer className="h-3.5 w-3.5 mr-1.5" /> Print Form PDF
          </Button>

          {record.status === "SUBMITTED" && (
            <Button
              size="sm"
              disabled={busy}
              onClick={handleApprove}
              className="h-8 text-xs font-semibold bg-blue-600 text-white hover:bg-blue-700"
            >
              <UserCheck className="h-3.5 w-3.5 mr-1.5" /> Approve Application
            </Button>
          )}

          {record.status === "APPROVED" && (
            <Button
              size="sm"
              disabled={busy || !record.academicTargetId.trim()}
              onClick={handleConfirm}
              className="h-8 text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700"
            >
              <CheckCircle2 className="h-3.5 w-3.5 mr-1.5" /> Confirm Admission
            </Button>
          )}

          {record.status !== "REJECTED" && record.status !== "CONFIRMED" && (
            <Button
              size="sm"
              variant="outline"
              disabled={busy}
              onClick={() => {
                setRejectionReason("");
                setRejectDialogOpen(true);
              }}
              className="h-8 text-xs font-semibold text-rose-600 border-rose-200 hover:bg-rose-50"
            >
              <XCircle className="h-3.5 w-3.5 mr-1.5" /> Reject
            </Button>
          )}
        </div>
      </header>

      {/* Main Official Form Preview Document Layout */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left 8 Cols: Form Preview Content */}
        <div className="space-y-6 lg:col-span-8">
          {/* Applicant information */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
            <h2 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-3 flex items-center gap-2">
              <GraduationCap className="h-4 w-4 text-blue-600" />
              Applicant & Enrolment Information
            </h2>

            <dl className="grid gap-4 sm:grid-cols-2 text-xs">
              <div className="rounded-lg bg-slate-50 p-3 border border-slate-100">
                <dt className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  Student Full Name
                </dt>
                <dd className="mt-1 font-extrabold text-slate-900 text-sm">{record.studentName}</dd>
              </div>

              <div className="rounded-lg bg-slate-50 p-3 border border-slate-100">
                <dt className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  Target Academic Class
                </dt>
                {canEditPlacement ? (
                  <select
                    aria-label="Application class"
                    className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm font-bold text-slate-800"
                    value={placementClassId}
                    disabled={busy}
                    onChange={(event) => void handlePlacementChange(event.target.value, "")}
                  >
                    <option value="">Select class</option>
                    {classes
                      .filter((item) => item.status === "ACTIVE")
                      .map((item) => (
                        <option key={item.id} value={item.id}>
                          {academicClassOptionLabel(item)}
                        </option>
                      ))}
                  </select>
                ) : (
                  <dd className="mt-1 font-extrabold text-blue-700 text-sm">
                    {academicLabels.academicClass}
                  </dd>
                )}
              </div>

              <div className="rounded-lg bg-slate-50 p-3 border border-slate-100">
                <dt className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  Allocated Section
                </dt>
                {canEditPlacement ? (
                  <select
                    aria-label="Application section"
                    className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm font-bold text-slate-800 disabled:bg-slate-100"
                    value={placementSectionId}
                    disabled={!placementClassId || busy}
                    onChange={(event) =>
                      void handlePlacementChange(placementClassId, event.target.value)
                    }
                  >
                    <option value="">No section selected</option>
                    {availableSections.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name}
                      </option>
                    ))}
                  </select>
                ) : (
                  <dd className="mt-1 font-bold text-slate-800">{academicLabels.section}</dd>
                )}
                {canEditPlacement && (
                  <p className="mt-2 text-[11px] text-slate-500">
                    Class and section changes save automatically.
                  </p>
                )}
              </div>

              <div className="rounded-lg bg-slate-50 p-3 border border-slate-100">
                <dt className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  Gender
                </dt>
                <dd className="mt-1 font-bold text-slate-800">
                  {typeof genderValue === "string" ? label(genderValue) : "Not recorded"}
                </dd>
              </div>

              <div className="rounded-lg bg-slate-50 p-3 border border-slate-100">
                <dt className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  Date of Birth
                </dt>
                <dd className="mt-1 font-bold text-slate-800">
                  {displayDateOfBirth(dateOfBirthValue)}
                </dd>
              </div>

              <div className="rounded-lg bg-slate-50 p-3 border border-slate-100">
                <dt className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  Application Date
                </dt>
                <dd className="mt-1 font-bold text-slate-800">{displayDate(record.createdAt)}</dd>
              </div>
            </dl>
          </div>

          {/* Parent and guardian details */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
            <h2 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-3 flex items-center gap-2">
              <UserRound className="h-4 w-4 text-blue-600" />
              Parent & Guardian Details
            </h2>

            <dl className="grid gap-4 sm:grid-cols-2 text-xs">
              <div className="rounded-lg bg-slate-50 p-3 border border-slate-100">
                <dt className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  Parent / Guardian Name
                </dt>
                <dd className="mt-1 font-extrabold text-slate-900">
                  {record.parentName || "Not provided"}
                </dd>
              </div>

              <div className="rounded-lg bg-slate-50 p-3 border border-slate-100">
                <dt className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  Primary Contact Phone
                </dt>
                <dd className="mt-1 font-extrabold text-slate-800">
                  {typeof contactValue === "string" && contactValue ? contactValue : "Not provided"}
                  {record.phone &&
                    typeof contactValue === "string" &&
                    contactValue &&
                    record.phone !== contactValue && (
                      <div className="mt-1 font-normal">Student phone · {record.phone}</div>
                    )}
                </dd>
              </div>

              <div className="rounded-lg bg-slate-50 p-3 border border-slate-100">
                <dt className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  Email Address
                </dt>
                <dd className="mt-1 font-bold text-slate-800">
                  {typeof emailValue === "string" ? emailValue : "Not provided"}
                </dd>
              </div>

              <div className="rounded-lg bg-slate-50 p-3 border border-slate-100">
                <dt className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  Parent Relationship
                </dt>
                <dd className="mt-1 font-bold text-slate-800">
                  {typeof relationValue === "string" ? relationValue : "Not recorded"}
                </dd>
              </div>

              <div className="rounded-lg bg-slate-50 p-3 border border-slate-100 sm:col-span-2">
                <dt className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  Residential Address
                </dt>
                <dd className="mt-1 font-semibold text-slate-800">
                  {typeof addressValue === "string" ? addressValue : "Not provided"}
                </dd>
              </div>
            </dl>
          </div>

          {additionalFields.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
              <h2 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-3">
                Additional Application Details
              </h2>
              <dl className="grid gap-4 sm:grid-cols-2 text-xs">
                {additionalFields.map(([fieldLabel, value]) => (
                  <div
                    key={fieldLabel}
                    className="rounded-lg bg-slate-50 p-3 border border-slate-100"
                  >
                    <dt className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                      {fieldLabel}
                    </dt>
                    <dd className="mt-1 font-semibold text-slate-800">{value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
        </div>

        {/* Right 4 Cols: Attached Documents + Workflow History Timeline */}
        <div className="space-y-6 lg:col-span-4">
          {/* Documents Card */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs space-y-3">
            <h3 className="text-xs font-bold text-slate-900 border-b border-slate-100 pb-2 flex items-center justify-between">
              <span>Attached Documents</span>
              <Badge variant="secondary" className="text-[10px]">
                {record.documents.length}
              </Badge>
            </h3>

            {documentError && (
              <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {documentError}
              </p>
            )}

            {record.documents.length ? (
              <div className="space-y-2">
                {documents.map((doc) => (
                  <div
                    key={doc.fileId}
                    className="flex items-center justify-between p-2.5 rounded-lg border border-slate-200 bg-slate-50 text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <FileText className="h-4 w-4 text-slate-400 shrink-0" />
                      <div className="min-w-0">
                        <p className="font-bold text-slate-900 truncate">{doc.fileName}</p>
                        <p className="text-[10px] text-slate-400 capitalize">
                          {label(doc.documentType)}
                        </p>
                      </div>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      aria-label={`Open ${doc.fileName}`}
                      title={
                        openingDocumentId === doc.fileId ? "Opening document…" : "Open document"
                      }
                      disabled={openingDocumentId === doc.fileId}
                      onClick={() => void handleDownloadDocument(doc.fileId)}
                      className="h-7 px-2 text-[11px] font-semibold text-blue-600 border-blue-200"
                    >
                      {openingDocumentId === doc.fileId ? (
                        <span className="px-1">Opening…</span>
                      ) : (
                        <Download className="h-3 w-3" />
                      )}
                    </Button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-500 py-4 text-center">
                No documents uploaded with application.
              </p>
            )}
          </div>

          {/* Workflow History Timeline */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs space-y-3">
            <h3 className="text-xs font-bold text-slate-900 border-b border-slate-100 pb-2 flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 text-blue-600" /> Workflow Stage History
            </h3>

            <ol className="space-y-3">
              {record.stageHistory.map((entry, index) => (
                <li
                  key={`${entry.status}-${entry.at}-${index}`}
                  className="border-l-2 border-blue-200 pl-3 space-y-1"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-extrabold text-xs text-slate-900">
                      {label(entry.status)}
                    </span>
                    <span className="text-[10px] text-slate-400 font-medium">
                      {displayDate(entry.at)}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 leading-tight">
                    {entry.remarks ?? "Workflow transition logged"}
                  </p>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
      {rejectDialogOpen && (
        <Modal
          open
          title="Reject application"
          description={`Record the reason for rejecting ${record.studentName}'s application.`}
          onClose={() => {
            if (busy) return;
            setRejectDialogOpen(false);
            setRejectionReason("");
          }}
        >
          <div className="space-y-3">
            <label htmlFor="application-rejection-reason" className="text-xs font-semibold">
              Reason for rejection
            </label>
            <textarea
              id="application-rejection-reason"
              aria-label="Reason for rejection"
              autoFocus
              required
              rows={4}
              value={rejectionReason}
              onChange={(event) => setRejectionReason(event.target.value)}
              placeholder="Enter the reason to keep in the application history"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-brand-600/30"
            />
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={() => setRejectDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="destructive"
                disabled={busy || !rejectionReason.trim()}
                onClick={() => void handleReject()}
              >
                {busy ? "Rejecting…" : "Reject application"}
              </Button>
            </div>
          </div>
        </Modal>
      )}
      {duplicateCheck && (
        <Modal
          open
          title="Review Possible Duplicate Records"
          description={`Applicant: ${record.studentName} · ${record.applicationNumber ?? "Application number unavailable"}`}
          onClose={() => {
            setDuplicateCheck(null);
            setDuplicateReviewAcknowledged(false);
          }}
        >
          <div className="space-y-4">
            <ApplicationDuplicateReview
              check={duplicateCheck}
              acknowledged={duplicateReviewAcknowledged}
              onAcknowledgedChange={setDuplicateReviewAcknowledged}
            />
            <div className="flex justify-end gap-2">
              <Button
                variant="outline"
                disabled={busy}
                onClick={() => {
                  setDuplicateCheck(null);
                  setDuplicateReviewAcknowledged(false);
                }}
              >
                Cancel
              </Button>
              <Button
                disabled={
                  busy || (duplicateCheck.hasPotentialDuplicates && !duplicateReviewAcknowledged)
                }
                onClick={() => void confirmAfterDuplicateReview()}
                className="bg-emerald-600 text-white hover:bg-emerald-700"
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
