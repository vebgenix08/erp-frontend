import { graphqlClient } from "../../shared/api/graphql-client";
import type { AcademicYear } from "../tenant-settings/model/settings.types";
import type { AcademicClass } from "../academic-structure/model/academic-structure.types";
import type { FeeConfiguration } from "../finance/model/fee-configuration.types";
import type { StudentEnrollment } from "../students/model/student.types";

export type Outcome = "PROMOTE" | "REPEAT" | "CUSTOM";
export type Candidate = {
  id: string;
  name: string;
  enrollment: Pick<StudentEnrollment, "id" | "rollNumber" | "sectionId">;
};
export type Charge = {
  studentId: string;
  academicYearId: string;
  classId: string;
  sectionId?: string;
  status: string;
  sourceType: string;
  paidMinor: number;
  transferCreditMinor?: number;
  balanceMinor: number;
  totalMinor: number;
};
export function nextYear(years: AcademicYear[], from: AcademicYear) {
  const year = years
    .filter((row) => row.startDate > from.endDate)
    .sort((a, b) => a.startDate.localeCompare(b.startDate))[0];
  return year &&
    year.status !== "CLOSED" &&
    Number(year.startDate.slice(0, 4)) === Number(from.startDate.slice(0, 4)) + 1
    ? year
    : undefined;
}
export const yearLabel = (year: AcademicYear) =>
  year.name.replace(/^academic year\s*/i, "").replace(/^(\d{4})\s*[-–]\s*\d{2}(\d{2})$/, "$1-$2");
export const money = (minor: number) =>
  (minor / 100).toLocaleString("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: minor % 100 === 0 ? 0 : 2,
  });
export function placementFee(
  cfg: FeeConfiguration | undefined,
  target: AcademicClass,
  sectionId: string,
) {
  if (!cfg) return undefined;
  const ranked = cfg.mappings
    .filter(
      (m) =>
        m.status === "ACTIVE" &&
        m.target.classId === target.id &&
        (!m.target.sectionId || m.target.sectionId === sectionId) &&
        (!m.target.programId || m.target.programId === target.programId),
    )
    .map((m) => ({ m, rank: (m.target.sectionId ? 2 : 0) + (m.target.programId ? 1 : 0) }))
    .sort((a, b) => b.rank - a.rank);
  const best = ranked[0];
  if (!best || ranked[1]?.rank === best.rank) return null;
  if (!cfg.schedules.some((s) => s.id === best.m.scheduleId && s.status === "ACTIVE")) return null;
  return (
    cfg.structures.find((s) => s.id === best.m.structureId && s.status === "ACTIVE")
      ?.totalAmountMinor ?? null
  );
}
export async function roster(campusId: string, academicYearId: string, classId: string) {
  const rows: Candidate[] = [];
  for (let page = 1; ; page++) {
    const filter = {
      campusId,
      academicYearId,
      classId,
      status: "ACTIVE",
      sortBy: "name",
      sortDirection: "ASC",
      page,
      pageSize: 100,
    };
    const data = await graphqlClient<
      { studentPage: { items: Candidate[]; totalPages: number } },
      { filter: typeof filter }
    >(
      "query PromotionRoster($filter:StudentFilter){studentPage(filter:$filter){items{id name enrollment{id sectionId rollNumber}} totalPages}}",
      { filter },
      undefined,
      { bypassCache: true },
    );
    rows.push(...data.studentPage.items);
    if (page >= data.studentPage.totalPages) break;
  }
  return [...new Map(rows.map((row) => [row.id, row])).values()];
}
export async function balances(scope: {
  campusId?: string;
  academicYearId?: string;
  classId?: string;
  studentId?: string;
}) {
  const rows: Charge[] = [];
  for (let offset = 0; ; ) {
    const filter = { ...scope, limit: 200, offset };
    const data = await graphqlClient<
      { feeOrderPage: { items: Charge[]; total: number } },
      { filter: typeof filter }
    >(
      "query PlacementBalances($filter:FeeOrderFilter){feeOrderPage(filter:$filter){items{studentId academicYearId classId sectionId status sourceType paidMinor transferCreditMinor balanceMinor totalMinor} total}}",
      { filter },
      undefined,
      { bypassCache: true },
    );
    rows.push(...data.feeOrderPage.items);
    offset += data.feeOrderPage.items.length;
    if (offset >= data.feeOrderPage.total || !data.feeOrderPage.items.length) break;
  }
  return rows.filter((row) => row.status !== "CANCELLED" && row.status !== "CLOSED");
}
export function feeSummary(rows: Charge[]) {
  const result = new Map<string, { paid: number; credit?: number; due: number; annual?: number }>();
  for (const row of rows) {
    const line = result.get(row.studentId) ?? { paid: 0, due: 0 };
    line.paid += row.paidMinor;
    if (row.transferCreditMinor) line.credit = (line.credit ?? 0) + row.transferCreditMinor;
    line.due += row.balanceMinor;
    if (row.sourceType === "ANNUAL") line.annual = row.totalMinor;
    result.set(row.studentId, line);
  }
  return result;
}
