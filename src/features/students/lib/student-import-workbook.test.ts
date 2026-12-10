import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import type {
  AcademicClass,
  Section,
} from "../../academic-structure/model/academic-structure.types";
import {
  importableStudentRows,
  parseStudentImportWorkbook,
  studentImportDuplicateKeys,
  studentImportValidationErrorCount,
  type ImportRow,
} from "./student-import-workbook";

const headers = [
  "Student Name",
  "Date of Birth",
  "Gender",
  "Student Phone",
  "Student Email",
  "Address",
  "Guardian Name",
  "Guardian Phone",
  "Guardian Relation",
  "Class Name or Code",
  "Section Name or Code",
];

const gradeOne: AcademicClass = {
  id: "class-1",
  campusId: "campus-1",
  academicUnitId: "unit-1",
  programId: "program-1",
  code: "G1",
  name: "Grade 1",
  status: "ACTIVE",
};

const sections: Section[] = [
  {
    id: "section-a",
    campusId: "campus-1",
    programId: "program-1",
    classId: "class-1",
    code: "A",
    name: "A",
    status: "ACTIVE",
  },
  {
    id: "section-b",
    campusId: "campus-1",
    programId: "program-1",
    classId: "class-1",
    code: "B",
    name: "B",
    status: "ACTIVE",
  },
];

async function workbookBuffer(rows: (string | number | Date | undefined)[][]) {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("Students");
  sheet.addRow(headers);
  rows.forEach((row) => sheet.addRow(row));
  const buffer = await workbook.xlsx.writeBuffer();
  return Uint8Array.from(buffer as unknown as ArrayLike<number>).buffer as ArrayBuffer;
}

const studentRow = (name: string, phone: string, section: string, email = "", dateOfBirth = "") => [
  name,
  dateOfBirth,
  "Female",
  phone,
  email,
  "",
  "",
  "",
  "",
  "Grade 1",
  section,
];

describe("student import workbook", () => {
  it("marks the same student as a duplicate even when placed in another section", async () => {
    const rows = await parseStudentImportWorkbook(
      await workbookBuffer([
        studentRow("Mira Anand Rao", "+91 98765 43210", "A", "", "2019-04-18"),
        studentRow("Mira Anand Rao", "9876543210", "B", "", "2019-04-18"),
      ]),
      [gradeOne],
      sections,
    );

    expect(rows.map((row) => row.state)).toEqual(["READY", "DUPLICATE"]);
    expect(rows[0]?.rowKey).not.toBe(rows[1]?.rowKey);
    expect(rows[1]?.error).toMatch(/appears more than once/i);
  });

  it("uses the same phone, email, and name/date-of-birth duplicate signals as admissions", () => {
    const keys = studentImportDuplicateKeys({
      name: "Mira Anand Rao",
      dateOfBirth: "2019-04-18T00:00:00.000Z",
      phone: "+91 98765 43210",
      email: "MIRA@example.com",
    });

    expect(keys).toEqual([
      "phone:9876543210",
      "email:mira@example.com",
      "name-dob:mira anand rao|2019-04-18",
    ]);
    expect(
      studentImportDuplicateKeys({
        name: "Another Name",
        phone: "9876543210",
      }),
    ).toContain("phone:9876543210");
  });

  it("flags malformed rows even when only a non-name column contains data", async () => {
    const rows = await parseStudentImportWorkbook(
      await workbookBuffer([["", "", "", "", "", "", "", "1234", "", "", ""]]),
      [gradeOne],
      sections,
    );

    expect(rows).toHaveLength(1);
    expect(rows[0]?.validationError).toContain("Student name is required.");
    expect(rows[0]?.validationError).toContain("Class does not match");
    expect(rows[0]?.validationError).toContain("Guardian phone must contain 8–15 digits.");
    expect(importableStudentRows(rows)).toHaveLength(0);
    expect(studentImportValidationErrorCount(rows)).toBe(1);
  });

  it("keeps failed rows retryable while excluding invalid, duplicate, and imported rows", () => {
    const rows: ImportRow[] = [
      {
        rowNumber: 2,
        rowKey: "failed",
        studentName: "Mira Anand Rao",
        phone: "",
        classId: "class-1",
        state: "FAILED",
        error: "Temporary API error",
      },
      {
        rowNumber: 3,
        rowKey: "duplicate",
        studentName: "Aarav Rao",
        phone: "",
        classId: "class-1",
        state: "DUPLICATE",
        error: "Already exists",
      },
      {
        rowNumber: 4,
        rowKey: "imported",
        studentName: "Ishita Rao",
        phone: "",
        classId: "class-1",
        state: "IMPORTED",
      },
      {
        rowNumber: 5,
        rowKey: "invalid",
        studentName: "",
        phone: "",
        classId: "",
        validationError: "Student name is required.",
        state: "READY",
      },
    ];

    expect(importableStudentRows(rows).map((row) => row.rowKey)).toEqual(["failed"]);
  });

  it("parses more than 100 students without dropping rows", async () => {
    const data = Array.from({ length: 105 }, (_, index) => {
      const number = String(index + 1).padStart(4, "0");
      return studentRow(
        `Student ${number}`,
        `90000${String(index + 1).padStart(5, "0")}`,
        "A",
        `student${number}@example.com`,
      );
    });
    const rows = await parseStudentImportWorkbook(await workbookBuffer(data), [gradeOne], sections);

    expect(rows).toHaveLength(105);
    expect(rows.every((row) => row.state === "READY")).toBe(true);
  });

  it("rejects workbooks above the documented 1,000-row limit", async () => {
    const data = Array.from({ length: 1001 }, (_, index) => {
      const number = String(index + 1).padStart(4, "0");
      return studentRow(
        `Student ${number}`,
        `90000${String(index + 1).padStart(5, "0")}`,
        "A",
        `student${number}@example.com`,
      );
    });

    await expect(
      parseStudentImportWorkbook(await workbookBuffer(data), [gradeOne], sections),
    ).rejects.toThrow("at most 1,000 student rows");
  });
});
