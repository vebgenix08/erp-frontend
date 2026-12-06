import { describe, expect, it } from "vitest";
import type { FeeOrder } from "../model/finance-operations.types";
import { createFeeStatementPdf } from "./fee-statement-document";

const order: FeeOrder = {
  id: "fee-order-1",
  orderNumber: "FEE/26-27/000037",
  sourceType: "ANNUAL",
  sourceId: "schedule-1",
  studentId: "student-1",
  studentName: "Ananya Rao",
  registrationNumber: "REG/26-27/000128",
  enrollmentId: "enrollment-1",
  campusId: "campus-1",
  academicYearId: "year-1",
  programId: "program-1",
  classId: "class-1",
  structureCode: "ANNUAL-1",
  structureName: "Grade 5 Annual Fee",
  scheduleCode: "2026-27",
  scheduleName: "Annual fee schedule 2026-27",
  collectionPolicy: "PARTIAL_ALLOWED",
  currency: "INR",
  charges: [],
  totalMinor: 50_000_00,
  paidMinor: 20_000_00,
  balanceMinor: 30_000_00,
  status: "PARTIALLY_PAID",
  createdAt: "2026-04-01T00:00:00.000Z",
  updatedAt: "2026-04-01T00:00:00.000Z",
};

describe("fee reminder PDF", () => {
  it("generates a full-page PDF with a safe fee-order filename", async () => {
    const document = await createFeeStatementPdf({
      order,
      campusName: "Wisdom Wings",
      className: "Grade 5 · Section A",
    });

    expect(document.blob.type).toBe("application/pdf");
    expect(document.blob.size).toBeGreaterThan(1_000);
    expect(document.fileName).toBe("fee-statement-FEE-26-27-000037.pdf");
  });
});
