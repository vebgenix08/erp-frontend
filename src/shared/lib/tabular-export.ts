import { formatAppDateTime } from "./date-format";
export interface ExportColumn<Row> {
  header: string;
  value: (row: Row) => string | number | Date;
  width?: number;
  numberFormat?: string;
}

function displayValue(value: string | number | Date) {
  if (value instanceof Date)
    return new Intl.DateTimeFormat("en-IN", {
      dateStyle: "medium",
      timeZone: "Asia/Kolkata",
    }).format(value);
  return String(value ?? "");
}

const csvCell = (value: unknown) => {
  const text = String(value ?? "");
  const safe =
    typeof value === "string" && /^[\s\p{Cc}]*[=+@-]/u.test(text) && !/^-\d+(\.\d+)?$/.test(text)
      ? "'" + text
      : text;
  return '"' + safe.replaceAll('"', '""') + '"';
};

export type ReportContext = { title: string; scope: string; generatedAt: Date };
function validateTable(rows: unknown[], columns: unknown[]) {
  if (!rows.length) throw new Error("There are no report rows to export.");
  if (!columns.length) throw new Error("There are no report columns to export.");
}

function downloadBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  anchor.style.display = "none";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
}

export async function exportRowsToExcel<Row>(
  fileName: string,
  sheetName: string,
  columns: ExportColumn<Row>[],
  rows: Row[],
  context?: ReportContext,
) {
  validateTable(rows, columns);
  const { default: ExcelJS } = await import("exceljs");
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Vebgenix ERP";
  workbook.created = new Date();
  const safeName =
    sheetName
      .replace(/[\\/:?*[\]]/g, " ")
      .slice(0, 31)
      .replace(/^'+|'+$/g, "")
      .trim() || "Report";
  const worksheet = workbook.addWorksheet(safeName, {
    pageSetup: {
      paperSize: 9,
      orientation: columns.length > 6 ? "landscape" : "portrait",
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
    },
  });
  const first = context ? 3 : 1;
  const values = rows.map((row) => columns.map((column) => column.value(row)));
  worksheet.columns = columns.map((column, i) => ({
    width:
      column.width ??
      Math.max(
        context && columns.length === 1 ? 42 : 14,
        Math.min(
          42,
          values
            .slice(0, 200)
            .reduce(
              (size, row) => Math.max(size, displayValue(row[i] ?? "").length + 3),
              column.header.length + 5,
            ),
        ),
      ),
    ...(column.numberFormat ? { style: { numFmt: column.numberFormat } } : {}),
  }));
  if (context) {
    const text = [
      context.title,
      [
        context.scope,
        formatAppDateTime(context.generatedAt) + " IST",
        rows.length + (rows.length === 1 ? " record" : " records"),
      ]
        .filter(Boolean)
        .join(" · "),
    ];
    const width = worksheet.columns.reduce((sum, column) => sum + (column.width ?? 18), 0);
    text.forEach((label, i) => {
      const line = worksheet.addRow([label]);
      if (columns.length > 1) worksheet.mergeCells(i + 1, 1, i + 1, columns.length);
      line.font = { bold: i === 0, size: i === 0 ? 14 : 10, color: { argb: "FF172C48" } };
      line.alignment = { wrapText: true, vertical: "middle" };
      line.height = 12 + Math.ceil((label.length * (i === 0 ? 1.6 : 1.2)) / width) * 17;
    });
  }
  const heading = worksheet.addRow(columns.map((c) => c.header));
  heading.font = { bold: true, color: { argb: "FFFFFFFF" } };
  heading.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF176B55" } };
  heading.alignment = { vertical: "middle", wrapText: true };
  heading.height = 34;
  values.forEach((row, index) => {
    const line = worksheet.addRow(row);
    line.alignment = { vertical: "middle", wrapText: true };
    if (index % 2 === 1)
      line.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF1F6FA" } };
    row.forEach((value, i) => {
      if (value instanceof Date || columns[i]?.numberFormat)
        line.getCell(i + 1).numFmt = columns[i]?.numberFormat ?? "dd mmm yyyy";
    });
  });
  worksheet.views = [{ state: "frozen", ySplit: first }];
  worksheet.pageSetup.printTitlesRow = "1:" + first;
  worksheet.autoFilter = {
    from: { row: first, column: 1 },
    to: { row: first + rows.length, column: columns.length },
  };
  worksheet.headerFooter.oddFooter = "&L" + safeName.replaceAll("&", "&&") + "&RPage &P of &N";
  const buffer = await workbook.xlsx.writeBuffer();
  downloadBlob(
    new Blob([buffer], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    }),
    `${fileName}.xlsx`,
  );
}

export function exportRowsToCsv<Row>(fileName: string, columns: ExportColumn<Row>[], rows: Row[]) {
  if (!rows.length) throw new Error("There are no report rows to export.");
  if (!columns.length) throw new Error("There are no report columns to export.");
  const csv = [
    columns.map((column) => csvCell(column.header)).join(","),
    ...rows.map((row) =>
      columns
        .map((column) => {
          const value = column.value(row);
          return csvCell(value instanceof Date ? displayValue(value) : value);
        })
        .join(","),
    ),
  ].join("\r\n");
  downloadBlob(new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8" }), `${fileName}.csv`);
}

export async function exportRowsToPdf<Row>(
  fileName: string,
  title: string,
  columns: ExportColumn<Row>[],
  rows: Row[],
  context?: ReportContext,
) {
  validateTable(rows, columns);
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
  ]);
  const pdf = new jsPDF({
    orientation: columns.length > 5 ? "landscape" : "portrait",
    unit: "pt",
    format: columns.length > 11 ? "a3" : "a4",
  });
  const width = pdf.internal.pageSize.getWidth(),
    height = pdf.internal.pageSize.getHeight();
  const printable = (value: string) =>
    value
      .replaceAll("₹", "INR ")
      .replace(/[\u2009\u202f\u00a0]/g, " ")
      .replace(/[–—]/g, "-")
      .replace(/[‘’]/g, "'")
      .replace(/[“”]/g, '"')
      .replaceAll("…", "...");
  const reportTitle = printable(context?.title ?? title);
  const scope = printable(context?.scope ?? "");
  const headers = columns.map((c) => printable(c.header));
  const body = rows.map((row) => columns.map((c) => printable(displayValue(c.value(row)))));
  const stamp =
    "Generated " +
    formatAppDateTime(context?.generatedAt ?? new Date()) +
    " IST   |   " +
    rows.length +
    (rows.length === 1 ? " record" : " records");
  pdf.setProperties({ title: reportTitle });
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(15);
  const lines = pdf.splitTextToSize(reportTitle, width - 60) as string[];
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(9);
  const details = scope ? (pdf.splitTextToSize(scope, width - 60) as string[]) : [];
  const top = 45 + lines.length * 18 + details.length * 12;
  const numeric = columns.map(
    (column) =>
      rows.some((row) => typeof column.value(row) === "number") &&
      rows.every((row) => typeof column.value(row) === "number" || !column.value(row)),
  );
  // Standard PDF fonts cannot shape Indic scripts. Use the browser's shaping engine for those cells.
  const needsScript = (value: string) => /[\u0100-\uffff]/.test(value);
  const drawScript = (
    value: string,
    x: number,
    y: number,
    w: number,
    h: number,
    size: number,
    bold: boolean,
    color: string,
  ) => {
    const canvas = document.createElement("canvas");
    canvas.width = Math.ceil(w * 3);
    canvas.height = Math.ceil(h * 3);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("This browser cannot render the report. Download Excel instead.");
    ctx.scale(3, 3);
    ctx.font = (bold ? "bold " : "") + size + "px sans-serif";
    ctx.fillStyle = color;
    const wrapped: string[] = [];
    for (const paragraph of value.split("\n")) {
      let line = "";
      for (const word of paragraph.split(/\s+/)) {
        const candidate = line ? line + " " + word : word;
        if (line && ctx.measureText(candidate).width > w) {
          wrapped.push(line);
          line = word;
        } else line = candidate;
      }
      wrapped.push(line);
    }
    const step = Math.min(size * 1.4, h / wrapped.length);
    wrapped.forEach((line, i) => ctx.fillText(line, 0, (i + 0.8) * step, w));
    pdf.addImage(canvas, "PNG", x, y, w, h);
  };
  autoTable(pdf, {
    startY: top,
    margin: { top, left: 30, right: 30, bottom: 36 },
    head: [headers],
    body,
    styles: {
      fontSize: 8.5,
      cellPadding: 5,
      overflow: "linebreak",
      valign: "middle",
      minCellWidth: 54,
      lineColor: [216, 226, 232],
      lineWidth: 0.35,
    },
    headStyles: { fillColor: [23, 107, 85], textColor: 255 },
    alternateRowStyles: { fillColor: [241, 246, 250] },
    rowPageBreak: "avoid",
    showHead: "everyPage",
    horizontalPageBreak: true,
    horizontalPageBreakRepeat: 0,
    didParseCell: ({ column, cell }) => {
      if (numeric[column.index]) cell.styles.halign = "right";
      if (needsScript(String(cell.raw))) cell.styles.minCellHeight = 30;
    },
    willDrawCell: ({ cell }) => {
      if (needsScript(String(cell.raw))) cell.text = [];
    },
    didDrawCell: ({ cell, section }) => {
      if (needsScript(String(cell.raw)))
        drawScript(
          String(cell.raw),
          cell.x + 5,
          cell.y + 4,
          cell.width - 10,
          cell.height - 8,
          8.5,
          section === "head",
          section === "head" ? "#fff" : "#172c48",
        );
    },
    willDrawPage: () => {
      pdf.setTextColor(23, 44, 72);
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(15);
      if (needsScript(reportTitle))
        drawScript(reportTitle, 30, 18, width - 60, lines.length * 18, 15, true, "#172c48");
      else pdf.text(lines, 30, 30);
      pdf.setFont("helvetica", "normal");
      pdf.setTextColor(71, 85, 105);
      pdf.setFontSize(9);
      if (details.length) {
        if (needsScript(scope))
          drawScript(
            scope,
            30,
            20 + lines.length * 18,
            width - 60,
            details.length * 12,
            9,
            false,
            "#475569",
          );
        else pdf.text(details, 30, 28 + lines.length * 18);
      }
      pdf.text(stamp, 30, top - 7);
    },
  });
  const count = pdf.getNumberOfPages();
  for (let i = 1; i <= count; i++) {
    pdf.setPage(i);
    pdf.setFont("helvetica", "normal");
    pdf.setTextColor(71, 85, 105);
    pdf.setFontSize(8);
    pdf.text("Page " + i + " of " + count, width - 30, height - 17, { align: "right" });
  }
  const buffer = pdf.output("arraybuffer");
  downloadBlob(new Blob([buffer], { type: "application/pdf" }), fileName + ".pdf");
}
