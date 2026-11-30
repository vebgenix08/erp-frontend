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

const csvCell = (value: unknown) => `"${String(value ?? "").replaceAll('"', '""')}"`;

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
) {
  const { default: ExcelJS } = await import("exceljs");
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Vebgenix ERP";
  workbook.created = new Date();
  const worksheet = workbook.addWorksheet(sheetName.slice(0, 31));
  worksheet.columns = columns.map((column) => ({
    header: column.header,
    key: column.header,
    width: column.width ?? 18,
    ...(column.numberFormat ? { style: { numFmt: column.numberFormat } } : {}),
  }));
  rows.forEach((row) => {
    worksheet.addRow(
      Object.fromEntries(columns.map((column) => [column.header, column.value(row)])),
    );
  });
  worksheet.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
  worksheet.getRow(1).fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF176B55" },
  };
  worksheet.views = [{ state: "frozen", ySplit: 1 }];
  worksheet.autoFilter = {
    from: { row: 1, column: 1 },
    to: { row: Math.max(1, rows.length + 1), column: columns.length },
  };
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
      columns.map((column) => csvCell(displayValue(column.value(row)))).join(","),
    ),
  ].join("\r\n");
  downloadBlob(new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8" }), `${fileName}.csv`);
}

export async function exportRowsToPdf<Row>(
  fileName: string,
  title: string,
  columns: ExportColumn<Row>[],
  rows: Row[],
) {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
  ]);
  const document = new jsPDF({
    orientation: columns.length > 6 ? "landscape" : "portrait",
    unit: "pt",
    format: "a4",
  });
  document.setFontSize(15);
  document.text(title, 40, 38);
  document.setFontSize(9);
  document.setTextColor(90);
  document.text(`Generated ${new Date().toLocaleString("en-IN")}`, 40, 54);
  autoTable(document, {
    startY: 68,
    head: [columns.map((column) => column.header)],
    body: rows.map((row) => columns.map((column) => displayValue(column.value(row)))),
    styles: { fontSize: 8, cellPadding: 4, overflow: "linebreak" },
    headStyles: { fillColor: [23, 107, 85] },
    margin: { left: 30, right: 30 },
  });
  const buffer = document.output("arraybuffer");
  downloadBlob(new Blob([buffer], { type: "application/pdf" }), `${fileName}.pdf`);
}
