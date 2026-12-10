import { mkdir } from "node:fs/promises";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import ExcelJS from "exceljs";

const output = fileURLToPath(
  new URL("../public/templates/student-import-template.xlsx", import.meta.url),
);
await mkdir(dirname(output), { recursive: true });

const workbook = new ExcelJS.Workbook();
workbook.creator = "Vebgenix ERP";
workbook.subject = "Student bulk import template";

const headers = [
  "Student Name",
  "Date of Birth (DD/MM/YYYY)",
  "Gender",
  "Student Phone (Optional)",
  "Student Email (Optional)",
  "Address (Optional)",
  "Guardian Name (Optional)",
  "Guardian Phone (Optional)",
  "Guardian Relation (Optional)",
  "Class Name or Code",
  "Section Name or Code (Optional)",
];
const students = workbook.addWorksheet("Students");
students.columns = headers.map((header, index) => ({
  header,
  key: `column${index}`,
  width: [28, 22, 15, 22, 30, 38, 26, 24, 24, 24, 28][index] ?? 18,
}));
students.getRow(1).height = 34;
students.getRow(1).eachCell((cell) => {
  cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
  cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF173A63" } };
  cell.alignment = { vertical: "middle", wrapText: true };
});
students.views = [{ state: "frozen", ySplit: 1 }];
for (let row = 2; row <= 1001; row += 1) {
  students.getCell(row, 2).numFmt = "dd/mm/yyyy";
  students.getCell(row, 3).dataValidation = {
    type: "list",
    allowBlank: true,
    formulae: ['"Male,Female,Other"'],
    showErrorMessage: true,
    errorTitle: "Choose a listed gender",
  };
}

const instructions = workbook.addWorksheet("Instructions");
instructions.columns = [{ width: 25 }, { width: 105 }];
instructions.addRow(["Field", "How to fill it"]);
instructions.addRows([
  [
    "Purpose",
    "Import students who are already admitted. Each row is submitted, approved, and confirmed through the normal admission workflow.",
  ],
  ["Student Name", "Required. Enter the name as it should appear in the student directory."],
  [
    "Class Name or Code",
    "Required. Must match one active class in the selected campus. Use the class code if names repeat.",
  ],
  ["Section Name or Code", "Optional. Must belong to the class on the same row."],
  ["Date of Birth", "Optional. Use DD/MM/YYYY or an Excel date cell."],
  ["Gender", "Optional. Use Male, Female, or Other."],
  [
    "Phone and guardian fields",
    "Optional. Leave blank when the source record does not contain them. Any entered phone must be 8–15 digits.",
  ],
  [
    "Photos and documents",
    "Not included in this sheet. Upload them from each student profile after import.",
  ],
  [
    "Review",
    "The import preview checks required values, class/section mappings, and repeated rows before submitting.",
  ],
  [
    "Limit",
    "Up to 1,000 rows per workbook. Rows are processed one at a time in order; failed rows remain visible for review and retry.",
  ],
]);
instructions.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
instructions.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF173A63" } };
instructions.getColumn(2).alignment = { wrapText: true, vertical: "top" };
for (let row = 2; row <= instructions.rowCount; row += 1) instructions.getRow(row).height = 34;

await workbook.xlsx.writeFile(output);
console.log(`Generated ${output}`);
