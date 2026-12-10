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
import { listStudentPage } from "../api/students.api";
import type { Campus } from "../../tenant-settings/model/settings.types";
import { Button } from "../../../shared/ui/button";
import { Modal } from "../../../shared/ui/modal";

type ImportState = "READY" | "IMPORTING" | "IMPORTED" | "FAILED" | "DUPLICATE";
interface ImportRow {
  rowNumber: number;
  rowKey: string;
  studentName: string;
  dateOfBirth?: string;
  gender?: "MALE" | "FEMALE" | "OTHER";
  phone: string;
  email?: string;
  address?: string;
  guardianName?: string;
  guardianPhone?: string;
  guardianRelation?: string;
  classId: string;
  sectionId?: string;
  error?: string;
  state: ImportState;
  applicationId?: string;
}

const normalized = (value: unknown) =>
  String(value ?? "")
    .trim()
    .toLowerCase();
const digits = (value: string) => value.replace(/\D/g, "");
const normalizedHeader = (value: unknown) =>
  String(value ?? "")
    .toLowerCase()
    .replace(/\(.*?\)/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

function stableRowKey(row: Omit<ImportRow, "rowNumber" | "rowKey" | "state">) {
  const source = [
    normalized(row.studentName),
    row.dateOfBirth ?? "",
    digits(row.phone),
    normalized(row.email),
    row.classId,
    row.sectionId ?? "",
  ].join("|");
  let hash = 2166136261;
  for (let index = 0; index < source.length; index += 1) {
    hash ^= source.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return `student-import-${(hash >>> 0).toString(16).padStart(8, "0")}`;
}

function excelDate(value: unknown, text: string): string | undefined {
  if (value instanceof Date && !Number.isNaN(value.getTime()))
    return value.toISOString().slice(0, 10);
  if (typeof value === "number" && Number.isFinite(value)) {
    const date = new Date(Date.UTC(1899, 11, 30) + value * 86_400_000);
    return Number.isNaN(date.getTime()) ? undefined : date.toISOString().slice(0, 10);
  }
  const raw = String(text || value || "").trim();
  if (!raw) return undefined;
  const iso = raw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  const dmy = raw.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/);
  const parts = iso
    ? [Number(iso[1]), Number(iso[2]), Number(iso[3])]
    : dmy
      ? [Number(dmy[3]), Number(dmy[2]), Number(dmy[1])]
      : null;
  if (!parts) return undefined;
  const year = parts[0];
  const month = parts[1];
  const day = parts[2];
  if (year === undefined || month === undefined || day === undefined) return undefined;
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
    ? date.toISOString().slice(0, 10)
    : undefined;
}

function duplicateKey(student: Pick<Student, "name" | "phone" | "email" | "dateOfBirth">) {
  return [
    normalized(student.name),
    student.dateOfBirth?.slice(0, 10) ?? "",
    digits(student.phone ?? ""),
    normalized(student.email),
  ].join("|");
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
  const rowErrors = rows.filter((row) => row.error).length;
  const readyRows = rows.filter((row) => !row.error && row.state !== "IMPORTED");
  const importedCount = rows.filter((row) => row.state === "IMPORTED").length;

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
      const { default: ExcelJS } = await import("exceljs");
      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(await file.arrayBuffer());
      const sheet = workbook.getWorksheet("Students") ?? workbook.worksheets[0];
      if (!sheet || sheet.rowCount < 2) throw new Error("The workbook has no student rows.");
      const headerMap = new Map<string, number>();
      sheet
        .getRow(1)
        .eachCell((cell, column) => headerMap.set(normalizedHeader(cell.text), column));
      const column = (...names: string[]) =>
        names
          .map(normalizedHeader)
          .map((name) => headerMap.get(name))
          .find(Boolean);
      const nameColumn = column("Student Name", "Name");
      const classColumn = column("Class Name or Code", "Class", "Class Name");
      if (!nameColumn || !classColumn)
        throw new Error(
          "Required columns are missing. Download the current template and include Student Name and Class Name or Code.",
        );
      const dobColumn = column("Date of Birth");
      const genderColumn = column("Gender");
      const phoneColumn = column("Student Phone", "Phone", "Mobile");
      const emailColumn = column("Student Email", "Email");
      const addressColumn = column("Address");
      const guardianColumn = column("Guardian Name", "Parent Name");
      const guardianPhoneColumn = column("Guardian Phone", "Parent Phone");
      const relationColumn = column("Guardian Relation", "Parent Relation");
      const sectionColumn = column("Section Name or Code", "Section", "Section Name");
      const parsed: ImportRow[] = [];
      const seen = new Set<string>();
      sheet.eachRow((line, rowNumber) => {
        if (rowNumber === 1) return;
        const value = (index?: number) => (index ? line.getCell(index).text.trim() : "");
        const studentName = value(nameColumn);
        const classValue = value(classColumn);
        const sectionValue = value(sectionColumn);
        if (!studentName && !classValue && !sectionValue) return;
        const errors: string[] = [];
        if (!studentName) errors.push("Student name is required.");
        const classMatches = activeClasses.filter(
          (item) =>
            normalized(item.name) === normalized(classValue) ||
            normalized(item.code) === normalized(classValue),
        );
        if (!classValue || classMatches.length !== 1)
          errors.push(
            classMatches.length > 1
              ? "Class name is ambiguous; use its class code."
              : "Class does not match an active class in this campus.",
          );
        const matchedClass = classMatches.length === 1 ? classMatches[0] : undefined;
        const sectionMatches =
          matchedClass && sectionValue
            ? activeSections.filter(
                (item) =>
                  item.classId === matchedClass.id &&
                  (normalized(item.name) === normalized(sectionValue) ||
                    normalized(item.code) === normalized(sectionValue)),
              )
            : [];
        if (sectionValue && sectionMatches.length !== 1)
          errors.push("Section does not match an active section in the selected class.");
        const rawDobCell = dobColumn ? line.getCell(dobColumn) : undefined;
        const dateOfBirth = rawDobCell ? excelDate(rawDobCell.value, rawDobCell.text) : undefined;
        if (rawDobCell?.text.trim() && !dateOfBirth)
          errors.push("Date of birth must be a valid date.");
        const rawGender = value(genderColumn).toUpperCase();
        const gender = rawGender
          ? ({ MALE: "MALE", FEMALE: "FEMALE", OTHER: "OTHER" } as const)[rawGender]
          : undefined;
        if (rawGender && !gender) errors.push("Gender must be Male, Female, or Other.");
        const phone = value(phoneColumn);
        const guardianPhone = value(guardianPhoneColumn);
        if (phone && (digits(phone).length < 8 || digits(phone).length > 15))
          errors.push("Student phone must contain 8–15 digits.");
        if (
          guardianPhone &&
          (digits(guardianPhone).length < 8 || digits(guardianPhone).length > 15)
        )
          errors.push("Guardian phone must contain 8–15 digits.");
        const email = value(emailColumn);
        if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
          errors.push("Student email is invalid.");
        const base = {
          studentName,
          ...(dateOfBirth ? { dateOfBirth } : {}),
          ...(gender ? { gender } : {}),
          phone,
          ...(email ? { email } : {}),
          ...(value(addressColumn) ? { address: value(addressColumn) } : {}),
          ...(value(guardianColumn) ? { guardianName: value(guardianColumn) } : {}),
          ...(guardianPhone ? { guardianPhone } : {}),
          ...(value(relationColumn) ? { guardianRelation: value(relationColumn) } : {}),
          classId: matchedClass?.id ?? "",
          ...(sectionMatches[0] ? { sectionId: sectionMatches[0].id } : {}),
        };
        const rowKey = stableRowKey(base);
        if (seen.has(rowKey)) errors.push("This row repeats another student in the workbook.");
        seen.add(rowKey);
        parsed.push({
          rowNumber,
          rowKey,
          ...base,
          ...(errors.length ? { error: errors.join(" ") } : {}),
          state: "READY",
        });
      });
      if (!parsed.length) throw new Error("No student rows were found below the header row.");
      if (parsed.length > 1000)
        throw new Error(
          "A workbook may contain at most 1,000 student rows. Split larger files into separate workbooks.",
        );
      setRows(parsed);
      setMessage(
        `${parsed.length} student rows loaded. Resolve all highlighted rows before importing.`,
      );
    } catch (value) {
      setMessage(value instanceof Error ? value.message : "Unable to read this Excel workbook.");
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  async function importStudents() {
    const candidates = rows.filter((row) => !row.error && row.state !== "IMPORTED");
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
            const result = await listStudentPage({
              campusId: campus.id,
              academicYearId,
              page,
              pageSize: 100,
              sortBy: "name",
              sortDirection: "ASC",
            });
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
            const result = await listApplicationPage({
              campusId: campus.id,
              academicYearId,
              page,
              pageSize: 100,
            });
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
      const baseStudentKeys = new Set(existingStudents.map(duplicateKey));
      const baseApplicationKeys = new Set(
        existingApplications.map((item) =>
          duplicateKey({
            name: item.studentName,
            phone: item.phone,
            ...(item.email ? { email: item.email } : {}),
            ...(item.dateOfBirth ? { dateOfBirth: item.dateOfBirth } : {}),
          }),
        ),
      );
      const results = new Map<
        string,
        { state: ImportState; error?: string; applicationId?: string }
      >();
      for (const row of candidates) {
        const existing = alreadyImported.get(row.rowKey);
        if (!existing) {
          const key = [
            normalized(row.studentName),
            row.dateOfBirth ?? "",
            digits(row.phone),
            normalized(row.email),
          ].join("|");
          if (baseStudentKeys.has(key) || baseApplicationKeys.has(key)) {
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
      setMessage(
        `Importing ${work.length} rows. Each is processed through the admission workflow; no email or invite is sent.`,
      );
      for (const row of work) {
        setRows((current) =>
          current.map((item) =>
            item.rowKey === row.rowKey ? { ...item, state: "IMPORTING" } : item,
          ),
        );
        setMessage(
          `Processing student ${results.size + 1} of ${candidates.length}: ${row.studentName}…`,
        );
        try {
          let application = alreadyImported.get(row.rowKey);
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
          results.set(row.rowKey, { state: "IMPORTED", applicationId: application.id });
          setRows((current) =>
            current.map((item) =>
              item.rowKey === row.rowKey
                ? { ...item, state: "IMPORTED", applicationId: application.id }
                : item,
            ),
          );
        } catch (value) {
          const error = value instanceof Error ? value.message : "Import failed.";
          const state = error.toLowerCase().includes("duplicate") ? "DUPLICATE" : "FAILED";
          results.set(row.rowKey, { state, error });
          setRows((current) =>
            current.map((item) => (item.rowKey === row.rowKey ? { ...item, state, error } : item)),
          );
        }
      }
      const succeeded = [...results.values()].filter((item) => item.state === "IMPORTED").length;
      setMessage(
        `${succeeded} student${succeeded === 1 ? "" : "s"} imported. Check each row’s status below; possible duplicates need review before retry.`,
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
              Each clean row is submitted, approved, and confirmed through the existing admission
              workflow. It receives ERP numbers and triggers normal student and fee processing. Use
              Admission Applications for new applicants.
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
                  const status = row.error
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
                      <td className="max-w-[360px] px-3 py-2 text-rose-700">{row.error || "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : null}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
          <p className="text-[11px] text-slate-500">
            {importedCount} imported · {rowErrors} invalid ·{" "}
            {rows.filter((row) => row.state === "DUPLICATE").length} duplicates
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
              disabled={busy || !readyRows.length || rowErrors > 0}
            >
              {busy
                ? "Processing…"
                : `Import ${readyRows.length} active student${readyRows.length === 1 ? "" : "s"}`}
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
