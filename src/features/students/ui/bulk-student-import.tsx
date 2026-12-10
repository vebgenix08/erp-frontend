import { useMemo, useRef, useState } from "react";
import { Download, FileSpreadsheet, Upload, X } from "lucide-react";
import {
  createApplication,
  listApplicationPage,
  submitApplication,
  approveApplication,
  confirmApplication,
} from "../../admissions/api/applications.api";
import type { AdmissionApplication } from "../../admissions/model/application.types";
import { listTenantTemplates } from "../../tenant-settings/api/settings.api";
import type {
  AcademicClass,
  Section,
} from "../../academic-structure/model/academic-structure.types";
import type { Student } from "../model/student.types";
import { getStudentByAdmissionApplicationId, listStudentPage } from "../api/students.api";
import type { Campus } from "../../tenant-settings/model/settings.types";
import {
  importableStudentRows,
  parseStudentImportWorkbook,
  studentImportDuplicateKeys,
  studentImportValidationErrorCount,
} from "../lib/student-import-workbook";
import type { ImportRow, ImportState } from "../lib/student-import-workbook";
import { Button } from "../../../shared/ui/button";
import { Modal } from "../../../shared/ui/modal";

async function ensureStudentProfile(applicationId: string) {
  try {
    return await getStudentByAdmissionApplicationId(applicationId);
  } catch (value) {
    if (!(value instanceof Error) || !value.message.includes("student was not created"))
      throw value;
    await confirmApplication(applicationId, true, true);
    let lastError: unknown = value;
    for (let attempt = 0; attempt < 10; attempt += 1) {
      await new Promise((resolve) => window.setTimeout(resolve, 1_000));
      try {
        return await getStudentByAdmissionApplicationId(applicationId);
      } catch (retryError) {
        lastError = retryError;
        if (
          !(retryError instanceof Error) ||
          !retryError.message.includes("student was not created")
        )
          throw retryError;
      }
    }
    throw new Error(
      "Admission is confirmed, but the student profile is still unavailable. Retry this row after checking its campus and class setup.",
      { cause: lastError },
    );
  }
}

export function BulkStudentImport({
  open,
  campus,
  academicYearId,
  classes,
  sections,
  onClose,
  onComplete,
}: {
  open: boolean;
  campus: Campus;
  academicYearId: string;
  classes: AcademicClass[];
  sections: Section[];
  onClose: () => void;
  onComplete: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [rows, setRows] = useState<ImportRow[]>([]);
  const [fileName, setFileName] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const activeClasses = useMemo(
    () => classes.filter((item) => item.status === "ACTIVE"),
    [classes],
  );
  const activeSections = useMemo(
    () => sections.filter((item) => item.status === "ACTIVE"),
    [sections],
  );
  const rowErrors = studentImportValidationErrorCount(rows);
  const readyRows = importableStudentRows(rows);
  const importedCount = rows.filter((row) => row.state === "IMPORTED").length;
  const failedCount = rows.filter((row) => row.state === "FAILED").length;
  const duplicateCount = rows.filter((row) => row.state === "DUPLICATE").length;

  function downloadTemplate() {
    const anchor = document.createElement("a");
    anchor.style.display = "none";
    anchor.href = "/templates/student-import-template.xlsx";
    anchor.download = `student-import-template-${campus.code.toLowerCase()}.xlsx`;
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
  }

  async function readWorkbook(file: File) {
    setBusy(true);
    setMessage("");
    setRows([]);
    setFileName(file.name);
    try {
      const parsed = await parseStudentImportWorkbook(await file.arrayBuffer(), classes, sections);
      setRows(parsed);
      setMessage(
        `${parsed.length} student rows loaded. Invalid and duplicate rows will be skipped; eligible rows can be imported now.`,
      );
    } catch (value) {
      setMessage(value instanceof Error ? value.message : "Unable to read this Excel workbook.");
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  async function importStudents() {
    const candidates = importableStudentRows(rows);
    if (!candidates.length || busy) return;
    setBusy(true);
    setMessage("Checking existing records before import…");
    try {
      const [existingStudents, existingApplications] = await Promise.all([
        (async () => {
          const all: Student[] = [];
          let page = 1;
          let totalPages = 1;
          do {
            const result = await listStudentPage(
              {
                campusId: campus.id,
                academicYearId,
                page,
                pageSize: 100,
                sortBy: "name",
                sortDirection: "ASC",
              },
              { bypassCache: true },
            );
            all.push(...result.items);
            totalPages = result.totalPages;
            page += 1;
          } while (page <= totalPages);
          return all;
        })(),
        (async () => {
          const all: AdmissionApplication[] = [];
          let page = 1;
          let totalPages = 1;
          do {
            const result = await listApplicationPage(
              {
                campusId: campus.id,
                academicYearId,
                page,
                pageSize: 100,
              },
              { bypassCache: true },
            );
            all.push(...result.items);
            totalPages = result.totalPages;
            page += 1;
          } while (page <= totalPages);
          return all;
        })(),
      ]);
      const template = (await listTenantTemplates()).find(
        (item) =>
          item.templateType === "FORM" &&
          item.status === "PUBLISHED" &&
          item.fields.some((field) => field.scope === "APPLICATION" || field.scope === "BOTH"),
      );
      if (!template)
        throw new Error(
          "Publish a student application form under Settings → Templates before importing.",
        );
      const alreadyImported = new Map<string, AdmissionApplication>();
      for (const item of existingApplications) {
        const key = item.customFields?.bulkImportRowKey;
        if (typeof key === "string" && key) alreadyImported.set(key, item);
      }
      const existingIdentityKeys = new Set([
        ...existingStudents.flatMap((item) =>
          studentImportDuplicateKeys({
            name: item.name,
            ...(item.dateOfBirth ? { dateOfBirth: item.dateOfBirth } : {}),
            phone: item.phone,
            ...(item.email ? { email: item.email } : {}),
          }),
        ),
        ...existingApplications.flatMap((item) =>
          studentImportDuplicateKeys({
            name: item.studentName,
            phone: item.phone,
            ...(item.email ? { email: item.email } : {}),
            ...(item.dateOfBirth ? { dateOfBirth: item.dateOfBirth } : {}),
          }),
        ),
      ]);
      const results = new Map<
        string,
        { state: ImportState; error?: string; applicationId?: string }
      >();
      for (const row of candidates) {
        const existing = alreadyImported.get(row.rowKey);
        if (!existing) {
          const keys = studentImportDuplicateKeys({
            name: row.studentName,
            ...(row.dateOfBirth ? { dateOfBirth: row.dateOfBirth } : {}),
            phone: row.phone,
            ...(row.email ? { email: row.email } : {}),
          });
          if (keys.some((key) => existingIdentityKeys.has(key))) {
            results.set(row.rowKey, {
              state: "DUPLICATE",
              error:
                "A similar student or application already exists in this campus and academic year.",
            });
          }
        }
      }
      setRows((current) =>
        current.map((row) => {
          const result = results.get(row.rowKey);
          return result ? { ...row, ...result } : row;
        }),
      );
      const work = candidates.filter((row) => !results.has(row.rowKey));
      if (work.length) {
        setMessage(
          `Importing ${work.length} rows one at a time through the admission workflow. No email or invite is sent.`,
        );
      }
      for (const [workIndex, row] of work.entries()) {
        setRows((current) =>
          current.map((item) => {
            if (item.rowKey !== row.rowKey) return item;
            const retrying = { ...item, state: "IMPORTING" as const };
            delete retrying.error;
            return retrying;
          }),
        );
        setMessage(`Processing student ${workIndex + 1} of ${work.length}: ${row.studentName}…`);
        let application = alreadyImported.get(row.rowKey);
        try {
          if (!application) {
            application = await createApplication({
              campusId: campus.id,
              academicYearId,
              academicTargetId: row.classId,
              ...(row.sectionId ? { sectionId: row.sectionId } : {}),
              studentName: row.studentName,
              ...(row.dateOfBirth
                ? { dateOfBirth: new Date(`${row.dateOfBirth}T00:00:00.000Z`).toISOString() }
                : {}),
              ...(row.gender ? { gender: row.gender } : {}),
              phone: row.phone,
              ...(row.email ? { email: row.email } : {}),
              ...(row.address ? { address: row.address } : {}),
              ...(row.guardianName ? { parentName: row.guardianName } : {}),
              ...(row.guardianPhone ? { parentPhone: row.guardianPhone } : {}),
              ...(row.guardianRelation ? { parentRelation: row.guardianRelation } : {}),
              templateId: template.id,
              templateVersion: template.publishedVersion ?? template.version,
              customFields: {
                bulkImportRowKey: row.rowKey,
                importType: "EXISTING_ADMITTED_STUDENT",
                sourceFile: fileName,
              },
            });
          }
          if (!application) throw new Error("The admission application was not created.");
          if (application.status === "DRAFT") application = await submitApplication(application.id);
          if (application.status === "SUBMITTED")
            application = await approveApplication(
              application.id,
              "Existing admitted student imported through the student import workflow.",
            );
          if (application.status === "APPROVED")
            application = await confirmApplication(application.id, false);
          if (application.status !== "CONFIRMED")
            throw new Error(`Admission stopped at ${application.status}.`);
          const confirmedApplication = application;
          await ensureStudentProfile(confirmedApplication.id);
          results.set(row.rowKey, {
            state: "IMPORTED",
            applicationId: confirmedApplication.id,
          });
          setRows((current) =>
            current.map((item) =>
              item.rowKey === row.rowKey
                ? { ...item, state: "IMPORTED", applicationId: confirmedApplication.id }
                : item,
            ),
          );
        } catch (value) {
          const error = value instanceof Error ? value.message : "Import failed.";
          const state = error.toLowerCase().includes("duplicate") ? "DUPLICATE" : "FAILED";
          results.set(row.rowKey, {
            state,
            error,
            ...(application ? { applicationId: application.id } : {}),
          });
          setRows((current) =>
            current.map((item) =>
              item.rowKey === row.rowKey
                ? {
                    ...item,
                    state,
                    error,
                    ...(application ? { applicationId: application.id } : {}),
                  }
                : item,
            ),
          );
        }
      }
      const succeeded = [...results.values()].filter((item) => item.state === "IMPORTED").length;
      const failed = [...results.values()].filter((item) => item.state === "FAILED").length;
      const duplicates =
        rows.filter((row) => row.state === "DUPLICATE").length +
        [...results.values()].filter((item) => item.state === "DUPLICATE").length;
      setMessage(
        `${succeeded} imported · ${rowErrors} invalid skipped · ${duplicates} duplicates skipped · ${failed} failed. Failed rows can be retried here; correct invalid rows and upload the workbook again.`,
      );
      if (succeeded) onComplete();
    } catch (value) {
      setMessage(value instanceof Error ? value.message : "Unable to import the workbook.");
    } finally {
      setBusy(false);
    }
  }

  function close() {
    if (busy) return;
    setRows([]);
    setFileName("");
    setMessage("");
    onClose();
  }

  return (
    <Modal
      open={open}
      title="Import existing students"
      description={`${campus.name} · ${rows.length ? `${rows.length} workbook rows` : "Excel workbook"}`}
      onClose={close}
      className="max-h-[92vh] w-[min(1040px,calc(100vw-24px))] overflow-y-auto"
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3 rounded-lg border border-blue-100 bg-blue-50 p-3 text-xs text-blue-950">
          <div>
            <p className="font-bold">For students already admitted</p>
            <p className="mt-1 max-w-2xl text-blue-800">
              Each eligible row is submitted, approved, and confirmed through the admission
              workflow. Invalid rows and possible duplicates are skipped, so they do not block valid
              rows. Correct invalid rows and upload them again after this import.
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={downloadTemplate}
            disabled={busy}
            className="shrink-0 bg-white"
          >
            <Download size={14} /> Download Excel template
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <input
            ref={inputRef}
            type="file"
            accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            aria-label="Student import workbook"
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void readWorkbook(file);
            }}
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={busy}
            onClick={() => inputRef.current?.click()}
          >
            <Upload size={14} /> Choose Excel file
          </Button>
          {fileName ? (
            <span className="inline-flex items-center gap-1.5 text-xs text-slate-600">
              <FileSpreadsheet size={14} />
              {fileName}
            </span>
          ) : null}
          <span className="text-[11px] text-slate-500">
            Up to 1,000 rows per workbook · processed one at a time · student and guardian contact
            details are optional
          </span>
        </div>

        {message ? (
          <p role="status" className="rounded-md bg-slate-50 px-3 py-2 text-xs text-slate-700">
            {message}
          </p>
        ) : null}
        {rows.length ? (
          <div className="overflow-auto rounded-lg border border-slate-200">
            <table className="w-full min-w-[760px] text-xs">
              <thead className="bg-slate-50 text-left text-[10px] font-bold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-3 py-2">Row</th>
                  <th className="px-3 py-2">Student</th>
                  <th className="px-3 py-2">Class / Section</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2">Details</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const className =
                    activeClasses.find((item) => item.id === row.classId)?.name ?? "—";
                  const sectionName = activeSections.find(
                    (item) => item.id === row.sectionId,
                  )?.name;
                  const status = row.validationError
                    ? "Needs correction"
                    : row.state === "IMPORTED"
                      ? "Imported"
                      : row.state === "IMPORTING"
                        ? "Importing"
                        : row.state === "DUPLICATE"
                          ? "Review duplicate"
                          : row.state === "FAILED"
                            ? "Failed"
                            : "Ready";
                  return (
                    <tr
                      key={`${row.rowNumber}-${row.rowKey}`}
                      className="border-t border-slate-100"
                    >
                      <td className="px-3 py-2 font-mono">{row.rowNumber}</td>
                      <td className="px-3 py-2 font-semibold">
                        {row.studentName || "Missing name"}
                      </td>
                      <td className="px-3 py-2">
                        {className}
                        {sectionName ? ` · ${sectionName}` : ""}
                      </td>
                      <td className="px-3 py-2">{status}</td>
                      <td className="max-w-[360px] px-3 py-2 text-rose-700">
                        {row.validationError || row.error || "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : null}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
          <p className="text-[11px] text-slate-500">
            {importedCount} imported · {rowErrors} invalid · {duplicateCount} duplicates ·{" "}
            {failedCount} failed
          </p>
          <div className="flex items-center gap-2">
            <Button type="button" variant="outline" size="sm" onClick={close} disabled={busy}>
              <X size={14} /> Close
            </Button>
            <Button
              type="button"
              variant="brand"
              size="sm"
              onClick={() => void importStudents()}
              disabled={busy || !readyRows.length}
            >
              {busy
                ? "Processing…"
                : `Import ${readyRows.length} eligible student${readyRows.length === 1 ? "" : "s"}`}
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
