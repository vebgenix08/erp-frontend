import type {
  AcademicClass,
  Section,
} from "../../academic-structure/model/academic-structure.types";

export type ImportState = "READY" | "IMPORTING" | "IMPORTED" | "FAILED" | "DUPLICATE";

export interface ImportRow {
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
  validationError?: string;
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

function stableRowKey(row: {
  rowNumber: number;
  studentName: string;
  dateOfBirth?: string;
  phone: string;
  email?: string;
  classId: string;
  sectionId?: string;
}) {
  const source = [
    row.rowNumber,
    normalized(row.studentName),
    row.dateOfBirth ?? "",
    normalizedPhone(row.phone),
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

function normalizedPhone(value: string) {
  const phone = digits(value);
  return phone.length > 10 ? phone.slice(-10) : phone;
}

export function studentImportDuplicateKeys(student: {
  name: string;
  dateOfBirth?: string;
  phone?: string;
  email?: string;
}): string[] {
  const keys: string[] = [];
  const phone = normalizedPhone(student.phone ?? "");
  const email = normalized(student.email ?? "");
  const name = normalized(student.name);
  const dateOfBirth = student.dateOfBirth?.slice(0, 10) ?? "";
  if (phone) keys.push(`phone:${phone}`);
  if (email) keys.push(`email:${email}`);
  if (name && dateOfBirth) keys.push(`name-dob:${name}|${dateOfBirth}`);
  return keys;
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
  const [year, month, day] = parts;
  if (year === undefined || month === undefined || day === undefined) return undefined;
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
    ? date.toISOString().slice(0, 10)
    : undefined;
}

export async function parseStudentImportWorkbook(
  data: ArrayBuffer,
  classes: AcademicClass[],
  sections: Section[],
): Promise<ImportRow[]> {
  const { default: ExcelJS } = await import("exceljs");
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(data);
  const sheet = workbook.getWorksheet("Students") ?? workbook.worksheets[0];
  if (!sheet || sheet.rowCount < 2) throw new Error("The workbook has no student rows.");

  const activeClasses = classes.filter((item) => item.status === "ACTIVE");
  const activeSections = sections.filter((item) => item.status === "ACTIVE");
  const headerMap = new Map<string, number>();
  sheet.getRow(1).eachCell((cell, column) => headerMap.set(normalizedHeader(cell.text), column));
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
  const seenStudentIdentityKeys = new Set<string>();

  sheet.eachRow((line, rowNumber) => {
    if (rowNumber === 1) return;
    let hasData = false;
    line.eachCell((cell) => {
      if (cell.text.trim()) hasData = true;
    });
    if (!hasData) return;

    const value = (index?: number) => (index ? line.getCell(index).text.trim() : "");
    const studentName = value(nameColumn);
    const classValue = value(classColumn);
    const sectionValue = value(sectionColumn);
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
    if (rawDobCell?.text.trim() && !dateOfBirth) errors.push("Date of birth must be a valid date.");
    const rawGender = value(genderColumn).toUpperCase();
    const gender = rawGender
      ? ({ MALE: "MALE", FEMALE: "FEMALE", OTHER: "OTHER" } as const)[rawGender]
      : undefined;
    if (rawGender && !gender) errors.push("Gender must be Male, Female, or Other.");
    const phone = value(phoneColumn);
    const guardianPhone = value(guardianPhoneColumn);
    if (phone && (digits(phone).length < 8 || digits(phone).length > 15))
      errors.push("Student phone must contain 8–15 digits.");
    if (guardianPhone && (digits(guardianPhone).length < 8 || digits(guardianPhone).length > 15))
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
    const duplicateKeys = studentImportDuplicateKeys({
      name: studentName,
      ...(dateOfBirth ? { dateOfBirth } : {}),
      phone,
      email,
    });
    const repeatedStudent = Boolean(
      !errors.length && duplicateKeys.some((key) => seenStudentIdentityKeys.has(key)),
    );
    if (!errors.length) duplicateKeys.forEach((key) => seenStudentIdentityKeys.add(key));
    parsed.push({
      rowNumber,
      rowKey: stableRowKey({ ...base, rowNumber }),
      ...base,
      ...(errors.length ? { validationError: errors.join(" ") } : {}),
      ...(repeatedStudent
        ? {
            error:
              "This student appears more than once in the workbook; the extra row will be skipped.",
          }
        : {}),
      state: repeatedStudent ? "DUPLICATE" : "READY",
    });
  });

  if (!parsed.length) throw new Error("No student rows were found below the header row.");
  if (parsed.length > 1000)
    throw new Error(
      "A workbook may contain at most 1,000 student rows. Split larger files into separate workbooks.",
    );
  return parsed;
}

export function importableStudentRows(rows: ImportRow[]) {
  return rows.filter(
    (row) => !row.validationError && row.state !== "IMPORTED" && row.state !== "DUPLICATE",
  );
}

export function studentImportValidationErrorCount(rows: ImportRow[]) {
  return rows.filter((row) => Boolean(row.validationError)).length;
}
