import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { exportRowsToCsv, exportRowsToExcel, exportRowsToPdf } from "./tabular-export";

type ExampleRow = { name: string; amount: number };

const columns = [
  { header: "Student", value: (row: ExampleRow) => row.name },
  { header: "Amount", value: (row: ExampleRow) => row.amount },
];
const rows: ExampleRow[] = [
  { name: 'Asha "Rao"', amount: 42 },
  { name: "Kiran", amount: 0 },
];

function readBlobAsArrayBuffer(blob: Blob) {
  return new Promise<ArrayBuffer>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (reader.result instanceof ArrayBuffer) resolve(reader.result);
      else reject(new Error("The generated file was not an ArrayBuffer."));
    };
    reader.onerror = () => reject(reader.error ?? new Error("Could not read the generated file."));
    reader.readAsArrayBuffer(blob);
  });
}

describe("tabular exports", () => {
  let createdBlob: Blob | undefined;
  let clickedFileName: string | undefined;

  beforeEach(() => {
    createdBlob = undefined;
    clickedFileName = undefined;
    Object.defineProperty(URL, "createObjectURL", {
      configurable: true,
      value: vi.fn((blob: Blob) => {
        createdBlob = blob;
        return "blob:tabular-export-test";
      }),
    });
    Object.defineProperty(URL, "revokeObjectURL", {
      configurable: true,
      value: vi.fn(),
    });
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      clickedFileName = this.download;
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("downloads filtered rows as correctly escaped UTF-8 CSV", async () => {
    exportRowsToCsv("exam-results", columns, rows);

    expect(clickedFileName).toBe("exam-results.csv");
    expect(createdBlob?.type).toBe("text/csv;charset=utf-8");
    const bytes = new Uint8Array(await readBlobAsArrayBuffer(createdBlob!));
    expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
    const csv = new TextDecoder().decode(bytes.slice(3));
    expect(csv).toContain('"Student","Amount"');
    expect(csv).toContain('"Asha ""Rao""","42"');
    expect(csv).toContain('"Kiran","0"');
    expect(document.querySelector('a[download="exam-results.csv"]')).toBeNull();
  });

  it("creates a readable Excel workbook with headers and rows", async () => {
    await exportRowsToExcel("exam-results", "Results", columns, rows);

    expect(clickedFileName).toBe("exam-results.xlsx");
    expect(createdBlob?.type).toBe(
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    );
    const { default: ExcelJS } = await import("exceljs");
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(await readBlobAsArrayBuffer(createdBlob!));
    const sheet = workbook.getWorksheet("Results");
    expect(sheet?.getRow(1).values).toEqual([undefined, "Student", "Amount"]);
    expect(sheet?.getRow(2).values).toEqual([undefined, 'Asha "Rao"', 42]);
    expect(sheet?.getRow(3).values).toEqual([undefined, "Kiran", 0]);
    expect(sheet?.autoFilter).toBe("A1:B3");
  }, 30_000);

  it("keeps report payment dates as filterable Excel dates", async () => {
    const paymentDate = new Date("2026-11-21T12:00:00.000Z");
    await exportRowsToExcel(
      "payments",
      "Payments",
      [
        {
          header: "Payment date",
          value: () => paymentDate,
          numberFormat: "dd mmm yyyy",
        },
      ],
      [{}],
    );

    const { default: ExcelJS } = await import("exceljs");
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(await readBlobAsArrayBuffer(createdBlob!));
    const sheet = workbook.getWorksheet("Payments");
    expect(sheet?.getCell("A2").value).toBeInstanceOf(Date);
    expect(sheet?.getCell("A2").numFmt).toBe("dd mmm yyyy");
    expect(sheet?.autoFilter).toBe("A1:A2");
  }, 30_000);

  it("preserves repeated labels, numeric zero, titles and filters in scoped reports", async () => {
    await exportRowsToExcel(
      "class",
      "Class / Section",
      [
        { header: "Marks", value: () => 0 },
        { header: "Marks", value: () => 27 },
      ],
      [{}],
      { title: "First Internal Assessment", scope: "Class 1 · Section B", generatedAt: new Date() },
    );
    const { default: ExcelJS } = await import("exceljs");
    const book = new ExcelJS.Workbook();
    await book.xlsx.load(await readBlobAsArrayBuffer(createdBlob!));
    const sheet = book.worksheets[0]!;
    expect(sheet.getCell("A1").value).toBe("First Internal Assessment");
    expect(sheet.getCell("A2").value).toContain("Class 1 · Section B");
    expect(sheet.autoFilter).toBe("A3:B4");
    expect(sheet.getRow(4).values).toEqual([undefined, 0, 27]);
  });
  it("keeps formula-like text literal and negative numbers numeric in CSV", async () => {
    exportRowsToCsv("activity", columns, [{ name: "=1+1", amount: -50 }]);
    const text = new TextDecoder().decode(await readBlobAsArrayBuffer(createdBlob!));
    expect(text).toContain('"\'=1+1","-50"');
  });
  it("downloads a valid PDF report", async () => {
    await exportRowsToPdf("exam-results", "Examination results", columns, rows);

    expect(clickedFileName).toBe("exam-results.pdf");
    expect(createdBlob?.type).toBe("application/pdf");
    const signature = new TextDecoder().decode(
      new Uint8Array(await readBlobAsArrayBuffer(createdBlob!)).slice(0, 4),
    );
    expect(signature).toBe("%PDF");
  });

  it("rejects empty reports instead of producing a blank CSV", () => {
    expect(() => exportRowsToCsv("empty", columns, [])).toThrow(
      "There are no report rows to export.",
    );
    expect(clickedFileName).toBeUndefined();
  });
});
