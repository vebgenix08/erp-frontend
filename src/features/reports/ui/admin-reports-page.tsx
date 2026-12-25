import { useReportColumns } from "../../../shared/ui/report-columns";
import { ChevronRight, FileDown, FileSpreadsheet, Play } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  listClasses,
  listPrograms,
  listSections,
  listSubjects,
} from "../../academic-structure/api/academic-structure.api";
import {
  getIdentityAccess,
  listIdentityAssignmentPage,
  listIdentityRolePage,
  listIdentityUserPage,
} from "../../access-control/api/access.api";
import { listApplicationPage } from "../../admissions/api/applications.api";
import { listAssessmentDefinitionPage } from "../../assessments/api/assessments.api";
import { listEmployeePage } from "../../staff/api/staff.api";
import { listStudentPage } from "../../students/api/students.api";
import { getTeacherLeadershipWorkspace } from "../../teacher-department/api/teacher-department.api";
import { listStudentDocumentPage } from "../../student-documents/api/student-documents.api";
import {
  listAcademicRooms,
  listPeriodSlots,
  listOfferingAssignments,
  listSubjectBatches,
  listSubjectOfferings,
  listTeachingGroups,
  listTimetableConflicts,
  listTimetableEntries,
  listTimetableVersions,
} from "../../academic-planning/api/academic-planning.api";
import {
  getNotificationPolicy,
  listCampusAcademicUnits,
  listCampuses,
} from "../../tenant-settings/api/settings.api";
import { useSelectedAcademicYear } from "../../tenant-settings/model/selected-academic-year-provider";
import { useSelectedCampus } from "../../tenant-settings/model/selected-campus-provider";
import { hasSessionPermission } from "../../session/api/session.api";
import { useSession } from "../../session/model/session-provider";
import type { SessionPayload } from "../../session/model/session.types";
import { exportRowsToExcel, exportRowsToPdf } from "../../../shared/lib/tabular-export";
import { Button } from "../../../shared/ui/button";
import { Input } from "../../../shared/ui/input";
import { EmptyState } from "../../../shared/ui/page-state";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../../../shared/ui/table";
import { adminReportCatalog, type AdminReportDefinition } from "../model/admin-report-catalog";
import { formatAppDate, formatAppDateTime } from "../../../shared/lib/date-format";
import { formatClockTime } from "../../../shared/lib/time-format";

type ReportRow = Record<string, string | number>;
interface GeneratedReport {
  definition: AdminReportDefinition;
  columns: Array<{ key: string; label: string }>;
  rows: ReportRow[];
  generatedAt: Date;
}

const text = (value: unknown) =>
  value === undefined || value === null || value === "" ? "Not available" : String(value);
const date = (value: unknown) => {
  if (!value) return "Not available";
  return formatAppDate(String(value));
};
const academicUnitTypeLabel: Record<string, string> = {
  SCHOOL: "School",
  PU: "PU college",
  DEGREE: "Degree college",
  DIPLOMA: "Diploma college",
  OTHER: "Other academic unit",
};
const academicAffiliationLabel: Record<string, string> = {
  CBSE: "CBSE",
  STATE_BOARD: "State Board",
  ICSE: "ICSE",
  KARNATAKA_PUE: "Karnataka Pre-University Education",
  BENGALURU_UNIVERSITY: "Bengaluru University",
  STATE_TECHNICAL_BOARD: "State Technical Board",
  AUTONOMOUS: "Autonomous",
  INDEPENDENT: "Independent",
  UNSPECIFIED: "Unspecified",
  OTHER: "Other affiliation",
};
const formatAcademicAffiliation = (value: string) =>
  academicAffiliationLabel[value] ??
  value
    .replaceAll(/[_-]+/g, " ")
    .toLocaleLowerCase()
    .replace(/\b\w/g, (letter) => letter.toLocaleUpperCase());
const labelize = (value: string) =>
  value
    .replaceAll(/[_-]+/g, " ")
    .toLocaleLowerCase()
    .replace(/\b\w/g, (letter) => letter.toLocaleUpperCase());

const reportFilterKeys = new Set([
  "status",
  "type",
  "category",
  "campus",
  "role",
  "delivery",
  "faculty",
  "subject",
  "assessment",
  "severity",
  "resolution",
  "academicYear",
]);
const reportDateKey = /date|issued|submitted|joined|updated|start|end/i;
const reportAcademicScope = (row: ReportRow) => {
  const explicitClass = String(row.className ?? row.class ?? "").trim();
  const explicitSection = String(row.sectionName ?? row.section ?? "").trim();
  const combined = String(row.classSection ?? row.academicGroup ?? row.scope ?? "");
  const [combinedClass = "", combinedSection = ""] = combined.split(" · ");
  return {
    className: explicitClass || combinedClass.trim(),
    sectionName: explicitSection || combinedSection.trim(),
  };
};
const reportDateValue = (value: unknown) => {
  if (!value || value === "Not available") return null;
  const input = String(value).trim();
  const isoDate = /^(\d{4}-\d{2}-\d{2})/.exec(input)?.[1];
  if (isoDate) {
    if (input.length === 10) return isoDate;
    const parsed = new Date(input);
    if (Number.isNaN(parsed.getTime())) return null;
    const parts = new Intl.DateTimeFormat("en-CA", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      timeZone: "Asia/Kolkata",
    }).formatToParts(parsed);
    const part = (type: Intl.DateTimeFormatPartTypes) =>
      parts.find((item) => item.type === type)?.value ?? "";
    return `${part("year")}-${part("month")}-${part("day")}`;
  }
  const displayedDate = /^(\d{1,2})\s+([A-Za-z]{3,})\s+(\d{4})/.exec(input);
  if (displayedDate) {
    const month = displayedDate[2]!.slice(0, 3).toLowerCase();
    const monthNumber =
      ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"].indexOf(
        month,
      ) + 1;
    if (monthNumber > 0)
      return `${displayedDate[3]}-${String(monthNumber).padStart(2, "0")}-${displayedDate[1]!.padStart(2, "0")}`;
  }
  return null;
};
const adminReportPreferenceKey = "admin-report-centre:preferences";
interface AdminReportPreferences {
  category?: string;
  reportId?: string;
  search?: string;
  filters?: Record<string, string>;
  dateField?: string;
  dateFrom?: string;
  dateTo?: string;
}
const storedAdminReportPreferences = (): AdminReportPreferences => {
  try {
    return JSON.parse(
      localStorage.getItem(adminReportPreferenceKey) ?? "{}",
    ) as AdminReportPreferences;
  } catch {
    return {};
  }
};

function campusesWithinSessionScope<T extends { id: string }>(
  campuses: T[],
  session: SessionPayload | null,
  selectedCampusId: string,
) {
  const scopes = session?.user.scopes ?? [];
  const hasTenantScope =
    session?.user.role?.toUpperCase() === "TENANT_ADMIN" ||
    session?.user.roles.some((role) => role.code.toUpperCase() === "TENANT_ADMIN") ||
    scopes.some((assignment) => assignment.scope.scopeType.toUpperCase() === "TENANT");
  if (hasTenantScope) return campuses;
  const assignedCampusIds = new Set(
    scopes.flatMap((assignment) => assignment.scope.campusIds ?? []),
  );
  if (assignedCampusIds.size) return campuses.filter((campus) => assignedCampusIds.has(campus.id));
  return campuses.filter((campus) => campus.id === selectedCampusId);
}

async function allPages<T>(loader: (page: number) => Promise<{ items: T[]; totalPages: number }>) {
  const first = await loader(1);
  const rows = [...first.items];
  for (let page = 2; page <= first.totalPages; page += 1) rows.push(...(await loader(page)).items);
  return rows;
}

export function AdminReportsPage() {
  const { session } = useSession();
  const { selectedCampus } = useSelectedCampus();
  const { selectedAcademicYear } = useSelectedAcademicYear();
  const visibleCatalog = useMemo(
    () =>
      adminReportCatalog.filter((item) =>
        item.permissions.every((permission) => hasSessionPermission(session, permission)),
      ),
    [session],
  );
  const visibleCategories = useMemo(
    () => [...new Set(visibleCatalog.map((item) => item.category))],
    [visibleCatalog],
  );
  const [initialPreferences] = useState(storedAdminReportPreferences);
  const preferredCategory =
    initialPreferences.category === "Examinations & Tests"
      ? "Class Tests & Assessments"
      : initialPreferences.category;
  const [category, setCategory] = useState(() =>
    visibleCategories.includes(preferredCategory ?? "")
      ? preferredCategory!
      : (visibleCategories[0] ?? ""),
  );
  const available = useMemo(
    () => visibleCatalog.filter((item) => item.category === category),
    [category, visibleCatalog],
  );
  const [reportId, setReportId] = useState(() => {
    const report = visibleCatalog.find((item) => item.id === initialPreferences.reportId);
    return report?.category === category
      ? report.id
      : (visibleCatalog.find((item) => item.category === category)?.id ?? "");
  });
  const [expandedReportId, setExpandedReportId] = useState<string | null>(null);
  const [generated, setGenerated] = useState<GeneratedReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resultSearch, setResultSearch] = useState(initialPreferences.search ?? "");
  const [resultFilters, setResultFilters] = useState<Record<string, string>>(
    initialPreferences.filters ?? {},
  );
  const [classScopeFilter, setClassScopeFilter] = useState("");
  const [sectionScopeFilter, setSectionScopeFilter] = useState("");
  const [resultDateField, setResultDateField] = useState(initialPreferences.dateField ?? "");
  const [resultDateFrom, setResultDateFrom] = useState(initialPreferences.dateFrom ?? "");
  const [resultDateTo, setResultDateTo] = useState(initialPreferences.dateTo ?? "");
  const [resultPage, setResultPage] = useState(1);

  const selected = available.find((item) => item.id === reportId) ?? available[0] ?? null;
  const selectedId = selected?.id ?? "";

  useEffect(() => {
    if (!visibleCategories.length) {
      if (category) setCategory("");
      return;
    }
    if (!visibleCategories.includes(category)) {
      setCategory(visibleCategories[0]!);
      setExpandedReportId(null);
      setGenerated(null);
    }
  }, [category, visibleCategories]);

  useEffect(() => {
    if (!available.length) {
      if (reportId) setReportId("");
      return;
    }
    if (!available.some((item) => item.id === reportId)) setReportId(available[0]!.id);
  }, [available, reportId]);

  useEffect(() => {
    if (!selectedId) return;
    localStorage.setItem(
      adminReportPreferenceKey,
      JSON.stringify({
        category,
        reportId: selectedId,
        search: resultSearch,
        filters: resultFilters,
        dateField: resultDateField,
        dateFrom: resultDateFrom,
        dateTo: resultDateTo,
      } satisfies AdminReportPreferences),
    );
  }, [
    category,
    reportId,
    resultDateField,
    resultDateFrom,
    resultDateTo,
    resultFilters,
    resultSearch,
    selectedId,
  ]);

  const clearResultFilters = () => {
    setResultSearch("");
    setResultFilters({});
    setClassScopeFilter("");
    setSectionScopeFilter("");
    setResultDateField("");
    setResultDateFrom("");
    setResultDateTo("");
    setResultPage(1);
  };

  const generate = async () => {
    if (!selected || !selectedCampus || !selectedAcademicYear || !selected.available) return;
    if (!campusesWithinSessionScope([selectedCampus], session, selectedCampus.id).length) {
      setError("Your role does not have report access to the selected campus.");
      return;
    }
    setLoading(true);
    setError(null);
    setGenerated(null);
    setClassScopeFilter("");
    setSectionScopeFilter("");
    try {
      let columns: GeneratedReport["columns"] = [];
      let rows: ReportRow[] = [];
      if (selected.source === "STUDENT") {
        const documentReport =
          selected.label === "Student Document Status Report" ||
          selected.label === "Student Certificate Issuance Report";
        const [records, classes, sections, documents] = await Promise.all([
          documentReport
            ? Promise.resolve([])
            : allPages((page) =>
                listStudentPage({
                  campusId: selectedCampus.id,
                  academicYearId: selectedAcademicYear.id,
                  page,
                  pageSize: 100,
                  sortBy: "name",
                  sortDirection: "ASC",
                }),
              ),
          documentReport ? Promise.resolve([]) : listClasses(selectedCampus.id),
          documentReport ? Promise.resolve([]) : listSections(selectedCampus.id),
          documentReport
            ? allPages((page) =>
                listStudentDocumentPage({
                  campusId: selectedCampus.id,
                  academicYearId: selectedAcademicYear.id,
                  page,
                  pageSize: 100,
                }),
              )
            : Promise.resolve([]),
        ]);
        const classNames = new Map(classes.map((item) => [item.id, item.name]));
        const sectionNames = new Map(sections.map((item) => [item.id, item.name]));
        if (
          selected.label === "Student Document Status Report" ||
          selected.label === "Student Certificate Issuance Report"
        ) {
          columns = [
            { key: "number", label: "Document number" },
            { key: "student", label: "Student" },
            { key: "registration", label: "Registration number" },
            { key: "type", label: "Document type" },
            { key: "status", label: "Status" },
            { key: "issued", label: "Issued" },
          ];
          rows = documents
            .filter((item) =>
              selected.label === "Student Certificate Issuance Report"
                ? item.documentType !== "STUDENT_ID_CARD"
                : true,
            )
            .map((item) => ({
              number: item.documentNumber,
              student: item.studentName,
              registration: item.registrationNumber,
              type: item.documentType.replaceAll("_", " "),
              status: item.status,
              issued: date(item.issuedAt),
            }));
        } else {
          columns = [
            { key: "registrationNumber", label: "Registration number" },
            { key: "student", label: "Student" },
            { key: "status", label: "Status" },
            { key: "class", label: "Class reference" },
            { key: "section", label: "Section reference" },
            { key: "guardian", label: "Parent / guardian" },
            { key: "contact", label: "Contact" },
          ];
          rows = records.map((item) => ({
            registrationNumber: text(item.registrationNumber),
            student: item.name,
            status: item.status,
            class: classNames.get(item.enrollment.classId) ?? "Unavailable class",
            section: item.enrollment.sectionId
              ? (sectionNames.get(item.enrollment.sectionId) ?? "Unavailable section")
              : "Not assigned",
            guardian: text(item.guardian.name),
            contact: text(item.guardian.phone ?? item.phone),
          }));
          if (selected.label === "Transfer Report") {
            rows = rows.filter((row) => row.status === "TRANSFERRED");
          } else if (
            selected.label === "Student Strength Report" ||
            selected.label === "Program/Class/Section Strength Report"
          ) {
            const counts = new Map<string, number>();
            for (const row of rows) {
              const key = `${row.class} · ${row.section}`;
              counts.set(key, (counts.get(key) ?? 0) + 1);
            }
            columns = [
              { key: "academicGroup", label: "Class and section" },
              { key: "students", label: "Students" },
            ];
            rows = [...counts].map(([academicGroup, students]) => ({ academicGroup, students }));
          } else if (selected.label === "Student Status Report") {
            const counts = new Map<string, number>();
            for (const row of rows)
              counts.set(String(row.status), (counts.get(String(row.status)) ?? 0) + 1);
            columns = [
              { key: "status", label: "Status" },
              { key: "students", label: "Students" },
            ];
            rows = [...counts].map(([status, students]) => ({ status, students }));
          } else if (selected.label === "Parent/Guardian Report") {
            columns = [
              { key: "registrationNumber", label: "Registration number" },
              { key: "student", label: "Student" },
              { key: "guardian", label: "Parent / guardian" },
              { key: "contact", label: "Contact" },
            ];
          } else if (selected.label === "Student Profile Completeness Report") {
            columns = [
              { key: "registrationNumber", label: "Registration number" },
              { key: "student", label: "Student" },
              { key: "completeness", label: "Profile completeness" },
              { key: "missing", label: "Missing details" },
            ];
            rows = records.map((item) => {
              const checks = [
                ["Date of birth", item.dateOfBirth],
                ["Gender", item.gender],
                ["Phone", item.phone],
                ["Email", item.email],
                ["Address", item.address],
                ["Guardian phone", item.guardian.phone],
                ["Guardian relation", item.guardian.relation],
                ["Section", item.enrollment.sectionId],
              ] as const;
              const missing = checks.filter(([, value]) => !value).map(([label]) => label);
              return {
                registrationNumber: item.registrationNumber,
                student: item.name,
                completeness: `${Math.round(((checks.length - missing.length) / checks.length) * 100)}%`,
                missing: missing.length ? missing.join(", ") : "Complete",
              };
            });
          }
        }
      } else if (selected.source === "ADMISSION") {
        const [records, programs, classes, sections, campuses] = await Promise.all([
          allPages((page) =>
            listApplicationPage({
              campusId: selectedCampus.id,
              academicYearId: selectedAcademicYear.id,
              page,
              pageSize: 100,
            }),
          ),
          listPrograms(selectedCampus.id),
          listClasses(selectedCampus.id),
          listSections(selectedCampus.id),
          selected.label === "Campus-wise Admission Report" ? listCampuses() : Promise.resolve([]),
        ]);
        const academicTargets = new Map(
          [...programs, ...classes, ...sections].map((item) => [item.id, item.name]),
        );
        columns = [
          { key: "application", label: "Application number" },
          { key: "student", label: "Student" },
          { key: "target", label: "Academic target" },
          { key: "status", label: "Status" },
          { key: "parent", label: "Parent / guardian" },
          { key: "submitted", label: "Submitted" },
        ];
        rows = records.map((item) => ({
          application: text(item.applicationNumber),
          student: item.studentName,
          target: academicTargets.get(item.academicTargetId) ?? "Unavailable academic target",
          status: item.status,
          parent: item.parentName,
          submitted: date(item.submittedAt),
        }));
        const statusForReport: Partial<Record<string, string[]>> = {
          "Admitted Students Report": ["CONFIRMED"],
          "Rejected Applications Report": ["REJECTED"],
          "Pending Applications Report": ["DRAFT", "SUBMITTED", "APPROVED"],
          "Withdrawn Applications Report": ["CANCELLED"],
        };
        const allowedStatuses = statusForReport[selected.label];
        if (allowedStatuses)
          rows = rows.filter((row) => allowedStatuses.includes(String(row.status)));
        if (selected.label === "Admission Conversion Report") {
          const submitted = records.filter((item) => item.status !== "DRAFT").length;
          const confirmed = records.filter((item) => item.status === "CONFIRMED").length;
          columns = [
            { key: "submitted", label: "Submitted applications" },
            { key: "confirmed", label: "Confirmed admissions" },
            { key: "conversion", label: "Conversion rate" },
          ];
          rows = [
            {
              submitted,
              confirmed,
              conversion: submitted ? `${((confirmed / submitted) * 100).toFixed(1)}%` : "0%",
            },
          ];
        } else if (selected.label === "Program-wise Admission Report") {
          const counts = new Map<string, number>();
          for (const row of rows)
            counts.set(String(row.target), (counts.get(String(row.target)) ?? 0) + 1);
          columns = [
            { key: "target", label: "Program / class" },
            { key: "applications", label: "Applications" },
          ];
          rows = [...counts].map(([target, applications]) => ({ target, applications }));
        } else if (selected.label === "Campus-wise Admission Report") {
          const campusSummaries = await Promise.all(
            campusesWithinSessionScope(campuses, session, selectedCampus.id)
              .sort((left, right) => left.name.localeCompare(right.name))
              .map(async (campus) => {
                const campusRecords =
                  campus.id === selectedCampus.id
                    ? records
                    : await allPages((page) =>
                        listApplicationPage({
                          campusId: campus.id,
                          academicYearId: selectedAcademicYear.id,
                          page,
                          pageSize: 100,
                        }),
                      );
                const submitted = campusRecords.filter((item) => item.status !== "DRAFT").length;
                const confirmed = campusRecords.filter(
                  (item) => item.status === "CONFIRMED",
                ).length;
                return {
                  campus: campus.name,
                  campusStatus: campus.status === "ACTIVE" ? "Active" : "Inactive",
                  applications: campusRecords.length,
                  submitted,
                  confirmed,
                  conversion: submitted ? `${((confirmed / submitted) * 100).toFixed(1)}%` : "0%",
                };
              }),
          );
          columns = [
            { key: "campus", label: "Campus" },
            { key: "campusStatus", label: "Campus status" },
            { key: "applications", label: "Applications" },
            { key: "submitted", label: "Submitted" },
            { key: "confirmed", label: "Confirmed admissions" },
            { key: "conversion", label: "Conversion rate" },
          ];
          rows = campusSummaries;
        }
      } else if (selected.source === "STAFF") {
        const campusSummaryReport = selected.label === "Campus-wise Staff Report";
        const [records, campuses] = await Promise.all([
          campusSummaryReport
            ? Promise.resolve([])
            : allPages((page) =>
                listEmployeePage({
                  campusId: selectedCampus.id,
                  page,
                  pageSize: 100,
                  sortBy: "fullName",
                  sortDirection: "ASC",
                }),
              ),
          campusSummaryReport ? listCampuses() : Promise.resolve([]),
        ]);
        columns = [
          { key: "employeeCode", label: "Employee code" },
          { key: "employee", label: "Employee" },
          { key: "category", label: "Category" },
          { key: "designation", label: "Designation" },
          { key: "department", label: "Department" },
          { key: "status", label: "Status" },
          { key: "joined", label: "Joining date" },
        ];
        rows = records.map((item) => ({
          employeeCode: item.employeeCode,
          employee: item.fullName,
          category: item.staffCategory === "TEACHING" ? "Teaching" : "Non-teaching",
          designation: text(item.designation),
          department: text(item.department),
          status: item.status,
          joined: date(item.joiningDate),
        }));
        if (selected.label === "Teaching Staff Report") {
          rows = rows.filter((row) => row.category === "Teaching");
        } else if (selected.label === "Non-Teaching Staff Report") {
          rows = rows.filter((row) => row.category === "Non-teaching");
        } else if (selected.label === "Staff Exit Report") {
          rows = records
            .filter((item) => item.status === "ENDED")
            .map((item) => ({
              employeeCode: item.employeeCode,
              employee: item.fullName,
              category: item.staffCategory === "TEACHING" ? "Teaching" : "Non-teaching",
              designation: text(item.designation),
              department: text(item.department),
              status: item.status,
              joined: date(item.endedAt),
            }));
          columns = columns.map((column) =>
            column.key === "joined" ? { ...column, label: "Exit date" } : column,
          );
        } else if (selected.label === "Department-wise Staff Report") {
          const counts = new Map<string, number>();
          for (const row of rows)
            counts.set(String(row.department), (counts.get(String(row.department)) ?? 0) + 1);
          columns = [
            { key: "department", label: "Department" },
            { key: "employees", label: "Employees" },
          ];
          rows = [...counts].map(([department, employees]) => ({ department, employees }));
        } else if (selected.label === "Campus-wise Staff Report") {
          rows = await Promise.all(
            campusesWithinSessionScope(campuses, session, selectedCampus.id)
              .sort((left, right) => left.name.localeCompare(right.name))
              .map(async (campus) => {
                const page = await listEmployeePage({
                  campusId: campus.id,
                  page: 1,
                  pageSize: 1,
                  sortBy: "fullName",
                  sortDirection: "ASC",
                });
                const summary = page.summary;
                return {
                  campus: campus.name,
                  campusStatus: campus.status === "ACTIVE" ? "Active" : "Inactive",
                  teaching: summary.teaching,
                  nonTeaching: summary.nonTeaching,
                  active: summary.active,
                  total: summary.total,
                };
              }),
          );
          columns = [
            { key: "campus", label: "Campus" },
            { key: "campusStatus", label: "Campus status" },
            { key: "teaching", label: "Active teaching staff" },
            { key: "nonTeaching", label: "Active non-teaching staff" },
            { key: "active", label: "Active staff" },
            { key: "total", label: "All staff records" },
          ];
        }
      } else if (selected.source === "ACADEMIC_MONITORING") {
        const workspace = await getTeacherLeadershipWorkspace({
          campusId: selectedCampus.id,
          academicYearId: selectedAcademicYear.id,
          date: new Intl.DateTimeFormat("en-CA", {
            year: "numeric",
            month: "2-digit",
            day: "2-digit",
            timeZone: "Asia/Kolkata",
          }).format(new Date()),
        });
        if (selected.label === "Faculty Workload Report") {
          columns = [
            { key: "employee", label: "Faculty member" },
            { key: "department", label: "Department" },
            { key: "required", label: "Required periods" },
            { key: "scheduled", label: "Scheduled periods" },
            { key: "balance", label: "Period balance" },
          ];
          rows = workspace.faculty.map((item) => ({
            employee: item.fullName,
            department: text(item.department),
            required: item.requiredPeriods,
            scheduled: item.scheduledPeriods,
            balance: item.scheduledPeriods - item.requiredPeriods,
          }));
        } else if (selected.label === "Timetable Status Report") {
          columns = [
            { key: "classSection", label: "Class and section" },
            { key: "version", label: "Timetable" },
            { key: "status", label: "Status" },
            { key: "periods", label: "Scheduled periods" },
            { key: "conflicts", label: "Conflicts" },
          ];
          rows = workspace.timetables.map((item) => ({
            classSection: [item.className, item.sectionName].filter(Boolean).join(" · "),
            version: text(item.versionName),
            status: item.status === "PUBLISHED" ? "Published" : "Draft",
            periods: item.entryCount,
            conflicts: item.conflictCount,
          }));
        } else if (selected.label === "Attendance Completion Report") {
          columns = [
            { key: "classSection", label: "Class and section" },
            { key: "status", label: "Attendance status" },
            { key: "sessions", label: "Submitted sessions" },
          ];
          rows = workspace.completion.map((item) => ({
            classSection: [item.className, item.sectionName].filter(Boolean).join(" · "),
            status: item.attendanceStatus === "SUBMITTED" ? "Submitted" : "Pending",
            sessions: item.submittedAttendanceSessions,
          }));
        } else if (selected.label === "Marks Completion Report") {
          columns = [
            { key: "classSection", label: "Class and section" },
            { key: "submitted", label: "Submitted registers" },
            { key: "pending", label: "Pending registers" },
            { key: "status", label: "Status" },
          ];
          rows = workspace.completion.map((item) => ({
            classSection: [item.className, item.sectionName].filter(Boolean).join(" · "),
            submitted: item.marksSubmitted,
            pending: item.marksPending,
            status: item.marksPending ? "Pending" : "Complete",
          }));
        } else if (selected.label === "Attendance Trend Report") {
          columns = [
            { key: "date", label: "Date" },
            { key: "sections", label: "Sections submitted" },
            { key: "sessions", label: "Sessions submitted" },
            { key: "present", label: "Present" },
            { key: "absent", label: "Absent" },
          ];
          rows = workspace.attendanceHistory.map((item) => ({
            date: date(item.date),
            sections: item.submittedSections,
            sessions: item.submittedSessions,
            present: item.presentStudents,
            absent: item.absentStudents,
          }));
        } else if (selected.label === "Assessment Performance Report") {
          columns = [
            { key: "assessment", label: "Assessment" },
            { key: "subject", label: "Subject" },
            { key: "classSection", label: "Class and section" },
            { key: "recorded", label: "Marks recorded" },
            { key: "pending", label: "Pending" },
            { key: "passed", label: "Passed" },
            { key: "failed", label: "Not passed" },
            { key: "average", label: "Average" },
          ];
          rows = workspace.assessments.map((item) => ({
            assessment: item.assessmentName,
            subject: item.subjectName,
            classSection: [item.className, item.sectionName].filter(Boolean).join(" · "),
            recorded: item.recorded,
            pending: item.pending,
            passed: item.passed,
            failed: item.failed,
            average:
              item.averagePercentage === undefined || item.averagePercentage === null
                ? "Not available"
                : `${item.averagePercentage}%`,
          }));
        } else if (selected.label === "Pending Academic Actions") {
          columns = [
            { key: "area", label: "Area" },
            { key: "issue", label: "Issue" },
            { key: "scope", label: "Class, section or subject" },
            { key: "priority", label: "Priority" },
            { key: "action", label: "Required action" },
          ];
          rows = workspace.issues.map((item) => ({
            area: item.code.replaceAll("_", " "),
            issue: item.title,
            scope: item.scope,
            priority: item.severity === "ERROR" ? "High" : "Review",
            action: item.action,
          }));
        } else {
          columns = [
            { key: "classSection", label: "Class and section" },
            { key: "attendance", label: "Attendance" },
            { key: "marks", label: "Marks completion" },
            { key: "status", label: "Overall status" },
          ];
          rows = workspace.completion.map((item) => ({
            classSection: [item.className, item.sectionName].filter(Boolean).join(" · "),
            attendance: item.attendanceStatus === "SUBMITTED" ? "Submitted" : "Pending",
            marks: `${item.marksSubmitted} submitted · ${item.marksPending} pending`,
            status:
              item.attendanceStatus === "SUBMITTED" && item.marksPending === 0
                ? "Complete"
                : "Action required",
          }));
        }
      } else if (selected.source === "ACADEMIC_STRUCTURE") {
        const isCampusStructureReport = selected.label === "Campus Structure Report";
        const isAcademicUnitReport = selected.label === "Academic Unit Report";
        const isAcademicYearReport = selected.label === "Academic-Year Report";
        const isProgramClassReport = selected.label === "Program / Class Report";
        const isSectionReport = selected.label === "Section / Batch Report";
        const isSubjectReport = selected.label === "Subject Report";
        const isTeacherAssignmentReport = selected.label === "Teaching Assignment Report";
        const needsPrograms = isCampusStructureReport || isProgramClassReport || isSubjectReport;
        const needsClasses =
          isCampusStructureReport ||
          isProgramClassReport ||
          isSubjectReport ||
          isTeacherAssignmentReport;
        const needsSections =
          isCampusStructureReport || isSectionReport || isTeacherAssignmentReport;
        const needsSubjects = isCampusStructureReport || isSubjectReport;
        const [academicUnits, programs, classes, sections, subjects] = await Promise.all([
          isAcademicUnitReport ? listCampusAcademicUnits(selectedCampus.id) : Promise.resolve([]),
          needsPrograms ? listPrograms(selectedCampus.id) : Promise.resolve([]),
          needsClasses ? listClasses(selectedCampus.id) : Promise.resolve([]),
          needsSections ? listSections(selectedCampus.id) : Promise.resolve([]),
          needsSubjects ? listSubjects(selectedCampus.id) : Promise.resolve([]),
        ]);
        columns = [
          { key: "type", label: "Record type" },
          { key: "code", label: "Code" },
          { key: "name", label: "Name" },
          { key: "parent", label: "Parent reference" },
          { key: "status", label: "Status" },
        ];
        const programNames = new Map(programs.map((item) => [item.id, item.name]));
        const classNames = new Map(classes.map((item) => [item.id, item.name]));
        rows = [
          ...programs.map((item) => ({
            type: "Program",
            code: item.code,
            name: item.name,
            parent: item.academicUnitId ? "Academic unit" : "Campus",
            status: item.status,
          })),
          ...classes.map((item) => ({
            type: "Class",
            code: item.code,
            name: item.name,
            parent: programNames.get(item.programId) ?? "Unavailable program",
            status: item.status,
          })),
          ...sections.map((item) => ({
            type: "Section",
            code: item.code,
            name: item.name,
            parent: classNames.get(item.classId) ?? "Unavailable class",
            status: item.status,
          })),
          ...subjects.map((item) => ({
            type: "Subject",
            code: item.code,
            name: item.name,
            parent: item.classId
              ? (classNames.get(item.classId) ?? "Unavailable class")
              : (programNames.get(item.programId) ?? "Unavailable program"),
            status: item.status,
          })),
        ];
        if (isAcademicUnitReport) {
          columns = [
            { key: "campus", label: "Campus" },
            { key: "code", label: "Unit code" },
            { key: "name", label: "Academic unit" },
            { key: "level", label: "Education level" },
            { key: "affiliation", label: "Board / affiliation" },
            { key: "status", label: "Status" },
          ];
          rows = academicUnits.map((unit) => ({
            campus: selectedCampus.name,
            code: unit.code,
            name: unit.name,
            level: academicUnitTypeLabel[unit.type] ?? "Other academic unit",
            affiliation: formatAcademicAffiliation(unit.curriculumOrAffiliationId),
            status: unit.status === "ACTIVE" ? "Active" : "Inactive",
          }));
        } else if (isCampusStructureReport) {
          columns = [
            { key: "campus", label: "Campus" },
            { key: "programs", label: "Programs" },
            { key: "classes", label: "Classes" },
            { key: "sections", label: "Sections" },
            { key: "subjects", label: "Subjects" },
          ];
          rows = [
            {
              campus: selectedCampus.name,
              programs: programs.length,
              classes: classes.length,
              sections: sections.length,
              subjects: subjects.length,
            },
          ];
        } else if (isAcademicYearReport) {
          columns = [
            { key: "academicYear", label: "Academic year" },
            { key: "start", label: "Starts" },
            { key: "end", label: "Ends" },
            { key: "status", label: "Status" },
          ];
          rows = [
            {
              academicYear: selectedAcademicYear.name,
              start: date(selectedAcademicYear.startDate),
              end: date(selectedAcademicYear.endDate),
              status: selectedAcademicYear.status,
            },
          ];
        } else if (isProgramClassReport) {
          rows = rows.filter((row) => row.type === "Program" || row.type === "Class");
        } else if (isSectionReport) {
          rows = rows.filter((row) => row.type === "Section");
        } else if (isSubjectReport) {
          rows = rows.filter((row) => row.type === "Subject");
        } else if (isTeacherAssignmentReport) {
          const filter = { campusId: selectedCampus.id, academicYearId: selectedAcademicYear.id };
          const offerings = await listSubjectOfferings(filter);
          const [assignments, batches, groups, employees] = await Promise.all([
            offerings.length
              ? listOfferingAssignments({ subjectOfferingIds: offerings.map((item) => item.id) })
              : Promise.resolve([]),
            listSubjectBatches(filter),
            listTeachingGroups(filter),
            allPages((page) =>
              listEmployeePage({
                campusId: selectedCampus.id,
                page,
                pageSize: 100,
                sortBy: "fullName",
                sortDirection: "ASC",
              }),
            ),
          ]);
          const sectionById = new Map(sections.map((item) => [item.id, item]));
          const classById = new Map(classes.map((item) => [item.id, item]));
          const employeeById = new Map(employees.map((item) => [item.id, item]));
          const batchById = new Map(batches.map((item) => [item.id, item]));
          const groupById = new Map(groups.map((item) => [item.id, item]));
          const assignmentsByOffering = new Map<string, typeof assignments>();
          for (const assignment of assignments) {
            const current = assignmentsByOffering.get(assignment.subjectOfferingId) ?? [];
            assignmentsByOffering.set(assignment.subjectOfferingId, [...current, assignment]);
          }
          const sectionScope = (sectionId?: string, groupName?: string) => {
            const section = sectionId ? sectionById.get(sectionId) : undefined;
            const className = section ? classById.get(section.classId)?.name : undefined;
            const sectionName = section?.name;
            return {
              className: className ?? (sectionId ? "Class unavailable" : "Not class-based"),
              sectionName:
                [groupName, sectionName].filter(Boolean).join(" · ") ||
                (sectionId ? "Section unavailable" : "No class or group assigned"),
            };
          };
          const scopeRows = (offering: (typeof offerings)[number]) => {
            if (offering.sectionId) return [sectionScope(offering.sectionId)];
            if (offering.subjectBatchId) {
              const batch = batchById.get(offering.subjectBatchId);
              if (!batch) return [sectionScope(undefined, "Subject batch unavailable")];
              const sourceSections = batch.sourceSectionIds ?? [];
              return sourceSections.length
                ? sourceSections.map((sectionId) => sectionScope(sectionId, batch.name))
                : [sectionScope(undefined, batch.name)];
            }
            if (offering.teachingGroupId) {
              const group = groupById.get(offering.teachingGroupId);
              if (!group) return [sectionScope(undefined, "Teaching group unavailable")];
              const sourceSections = group.sourceSectionIds ?? [];
              if (sourceSections.length)
                return sourceSections.map((sectionId) => sectionScope(sectionId, group.name));
              return [sectionScope(group.homeSectionId, group.name)];
            }
            return [sectionScope()];
          };
          columns = [
            { key: "subject", label: "Subject" },
            { key: "className", label: "Class" },
            { key: "sectionName", label: "Section or group" },
            { key: "teacher", label: "Teacher" },
            { key: "role", label: "Assignment role" },
            { key: "workloadShare", label: "Workload share" },
            { key: "eligibility", label: "Eligibility" },
            { key: "assignmentStatus", label: "Assignment status" },
            { key: "readiness", label: "Offering readiness" },
            { key: "periods", label: "Periods per week" },
          ];
          rows = offerings.flatMap((offering) => {
            const assigned = assignmentsByOffering.get(offering.id) ?? [];
            const scopes = scopeRows(offering);
            const base = {
              subject: offering.subjectName,
              readiness: labelize(offering.readinessStatus),
              periods: offering.requiredPeriodsPerWeek,
            };
            if (!assigned.length) {
              return scopes.map((scope) => ({
                ...base,
                ...scope,
                teacher: "Unassigned",
                role: "—",
                workloadShare: "—",
                eligibility: "—",
                assignmentStatus: "No teacher assigned",
              }));
            }
            return assigned.flatMap((assignment) =>
              scopes.map((scope) => ({
                ...base,
                ...scope,
                teacher:
                  employeeById.get(assignment.employeeId)?.fullName ?? "Staff record unavailable",
                role: labelize(assignment.assignmentRole),
                workloadShare:
                  assignment.workloadSharePercentage === undefined
                    ? "Not set"
                    : `${assignment.workloadSharePercentage}%`,
                eligibility: labelize(assignment.eligibilityStatus),
                assignmentStatus: labelize(assignment.status),
              })),
            );
          });
          rows.sort((left, right) =>
            `${left.className} · ${left.sectionName} · ${left.subject} · ${left.teacher}`.localeCompare(
              `${right.className} · ${right.sectionName} · ${right.subject} · ${right.teacher}`,
            ),
          );
        }
      } else if (selected.source === "EXAMINATION") {
        const [records, classes] = await Promise.all([
          allPages((page) =>
            listAssessmentDefinitionPage({
              campusId: selectedCampus.id,
              academicYearId: selectedAcademicYear.id,
              page,
              pageSize: 100,
            }),
          ),
          listClasses(selectedCampus.id),
        ]);
        const classNames = new Map(classes.map((item) => [item.id, item.name]));
        columns = [
          { key: "name", label: "Assessment" },
          { key: "type", label: "Assessment category" },
          { key: "delivery", label: "Delivery mode" },
          { key: "date", label: "Date" },
          { key: "class", label: "Class reference" },
          { key: "marks", label: "Total marks" },
          { key: "status", label: "Status" },
        ];
        rows = records.map((item) => ({
          name: item.name,
          type: item.assessmentKind === "EXAMINATION" ? "Examination" : "Institution test",
          delivery:
            item.deliveryMode === "OFFLINE"
              ? "On-campus"
              : item.deliveryMode === "ONLINE"
                ? "Online"
                : "External",
          date: date(item.assessmentDate),
          class: item.classId
            ? (classNames.get(item.classId) ?? "Unavailable class")
            : "All classes",
          marks: item.maximumMarks,
          status: item.status,
        }));
      } else if (selected.source === "TIMETABLE") {
        const filter = {
          campusId: selectedCampus.id,
          academicYearId: selectedAcademicYear.id,
        };
        const isConflictReport = selected.label === "Timetable Conflict Report";
        const isRoomUtilizationReport = selected.label === "Room Utilization Report";
        const [versions, entries, rooms, slots, conflicts] = await Promise.all([
          isConflictReport ? Promise.resolve([]) : listTimetableVersions(filter),
          isConflictReport ? Promise.resolve([]) : listTimetableEntries(filter),
          !isConflictReport ? listAcademicRooms(filter) : Promise.resolve([]),
          !isConflictReport && !isRoomUtilizationReport
            ? listPeriodSlots(filter)
            : Promise.resolve([]),
          isConflictReport ? listTimetableConflicts(filter) : Promise.resolve([]),
        ]);
        const detailedTimetableLabels = new Set([
          "Published Class Timetable",
          "Teacher Timetable",
          "Room Timetable",
          "Department Timetable",
        ]);
        const publishedVersionIds = new Set(
          versions.filter((version) => version.status === "PUBLISHED").map((version) => version.id),
        );
        const detailedEntries = detailedTimetableLabels.has(selected.label)
          ? entries.filter((entry) => publishedVersionIds.has(entry.timetableVersionId))
          : [];
        const canReadTeacherDetails =
          hasSessionPermission(session, "academics.faculty-planning.read") &&
          hasSessionPermission(session, "identity.employee.read");
        let offerings: Awaited<ReturnType<typeof listSubjectOfferings>> = [];
        let sections: Awaited<ReturnType<typeof listSections>> = [];
        let classes: Awaited<ReturnType<typeof listClasses>> = [];
        let assignments: Awaited<ReturnType<typeof listOfferingAssignments>> = [];
        let groups: Awaited<ReturnType<typeof listTeachingGroups>> = [];
        let employees: Awaited<ReturnType<typeof listEmployeePage>>["items"] = [];
        if (detailedEntries.length) {
          [offerings, sections, classes] = await Promise.all([
            listSubjectOfferings(filter),
            listSections(selectedCampus.id),
            listClasses(selectedCampus.id),
          ]);
          const assignmentOfferings = [
            ...new Set(
              detailedEntries
                .filter((entry) => entry.teachingAssignmentIds.length > 0)
                .map((entry) => entry.subjectOfferingId),
            ),
          ];
          if (assignmentOfferings.length && canReadTeacherDetails) {
            [assignments, employees] = await Promise.all([
              listOfferingAssignments({ subjectOfferingIds: assignmentOfferings }),
              allPages((page) =>
                listEmployeePage({
                  campusId: selectedCampus.id,
                  page,
                  pageSize: 100,
                  sortBy: "fullName",
                  sortDirection: "ASC",
                }),
              ).then((pageItems) => pageItems),
            ]);
          }
          const offeringById = new Map(offerings.map((item) => [item.id, item]));
          const hasTeachingGroups = detailedEntries.some((entry) => {
            const offering = offeringById.get(entry.subjectOfferingId);
            return entry.teachingGroupId || offering?.teachingGroupId;
          });
          if (hasTeachingGroups && hasSessionPermission(session, "academics.teaching-group.read")) {
            groups = await listTeachingGroups(filter);
          }
        }
        if (selected.label === "Timetable Conflict Report") {
          columns = [
            { key: "type", label: "Conflict" },
            { key: "severity", label: "Severity" },
            { key: "message", label: "Details" },
            { key: "status", label: "Resolution status" },
          ];
          rows = conflicts.map((item) => ({
            type: item.conflictType,
            severity: item.severity,
            message: item.message,
            status: item.resolutionStatus,
          }));
        } else if (selected.label === "Room Utilization Report") {
          const entryCountByRoom = new Map<string, number>();
          for (const entry of entries) {
            if (entry.roomId && publishedVersionIds.has(entry.timetableVersionId))
              entryCountByRoom.set(
                entry.roomId,
                (entryCountByRoom.get(entry.roomId) ?? 0) + entry.periodSlotIds.length,
              );
          }
          columns = [
            { key: "room", label: "Room" },
            { key: "type", label: "Room type" },
            { key: "capacity", label: "Capacity" },
            { key: "scheduled", label: "Scheduled periods" },
            { key: "status", label: "Status" },
          ];
          rows = rooms.map((room) => ({
            room: `${room.code} · ${room.name}`,
            type: room.roomType,
            capacity: room.capacity,
            scheduled: entryCountByRoom.get(room.id) ?? 0,
            status: room.status,
          }));
        } else {
          const versionNames = new Map(versions.map((item) => [item.id, item.name]));
          const versionStatus = new Map(versions.map((item) => [item.id, item.status]));
          const roomNames = new Map(rooms.map((item) => [item.id, item.name]));
          const slotNames = new Map(
            slots.map((item) => [
              item.id,
              `${item.label} (${formatClockTime(item.startTime)}–${formatClockTime(item.endTime)})`,
            ]),
          );
          const offeringById = new Map(offerings.map((item) => [item.id, item]));
          const sectionById = new Map(sections.map((item) => [item.id, item]));
          const classById = new Map(classes.map((item) => [item.id, item]));
          const groupById = new Map(groups.map((item) => [item.id, item]));
          const assignmentById = new Map(assignments.map((item) => [item.id, item]));
          const employeeById = new Map(employees.map((item) => [item.id, item]));
          const entryDetails = (entry: (typeof detailedEntries)[number]) => {
            const offering = offeringById.get(entry.subjectOfferingId);
            const section = sectionById.get(entry.sectionId ?? offering?.sectionId ?? "");
            const academicClass = section ? classById.get(section.classId) : undefined;
            const subjectBatchId = entry.subjectBatchId ?? offering?.subjectBatchId;
            const teachingGroupId = entry.teachingGroupId ?? offering?.teachingGroupId;
            const group = teachingGroupId ? groupById.get(teachingGroupId) : undefined;
            const teachers = entry.teachingAssignmentIds.flatMap((id) => {
              const assignment = assignmentById.get(id);
              if (
                !assignment ||
                assignment.status !== "ACTIVE" ||
                assignment.eligibilityStatus === "INELIGIBLE"
              )
                return [];
              const employee = employeeById.get(assignment.employeeId);
              return employee ? [employee] : [];
            });
            return {
              timetable: versionNames.get(entry.timetableVersionId) ?? "Unavailable timetable",
              classSection: section
                ? [academicClass?.name, section.name].filter(Boolean).join(" · ")
                : (group?.name ??
                  (teachingGroupId
                    ? "Teaching group"
                    : subjectBatchId
                      ? "Subject batch"
                      : "Not assigned")),
              subject: offering?.subjectName ?? "Subject unavailable",
              teachers: teachers.length
                ? teachers.map((teacher) => teacher.fullName).join(", ")
                : "Not assigned",
              department: teachers.length
                ? [
                    ...new Set(teachers.map((teacher) => teacher.department || "Not assigned")),
                  ].join(", ")
                : "Not assigned",
              day: entry.dayOfWeek,
              periods: entry.periodSlotIds
                .map((id) => slotNames.get(id) ?? "Unavailable period")
                .join(", "),
              room: entry.roomId
                ? (roomNames.get(entry.roomId) ?? "Unavailable room")
                : "Not assigned",
              status: versionStatus.get(entry.timetableVersionId) ?? "Unavailable",
            };
          };
          const publishedRows = detailedEntries.map((entry) => ({
            entry,
            details: entryDetails(entry),
          }));
          if (selected.label === "Published Class Timetable") {
            columns = [
              { key: "classSection", label: "Class, section or group" },
              { key: "day", label: "Day" },
              { key: "periods", label: "Period" },
              { key: "subject", label: "Subject" },
              ...(canReadTeacherDetails ? [{ key: "teachers", label: "Teacher(s)" }] : []),
              { key: "room", label: "Room" },
              { key: "timetable", label: "Published timetable" },
            ];
            rows = publishedRows.map(({ details }) => details);
          } else if (selected.label === "Teacher Timetable") {
            columns = [
              { key: "teacher", label: "Teacher" },
              { key: "department", label: "Department" },
              { key: "day", label: "Day" },
              { key: "periods", label: "Period" },
              { key: "subject", label: "Subject" },
              { key: "classSection", label: "Class, section or group" },
              { key: "room", label: "Room" },
              { key: "timetable", label: "Published timetable" },
            ];
            rows = publishedRows.flatMap(({ entry, details }) =>
              entry.teachingAssignmentIds.flatMap((assignmentId) => {
                const assignment = assignmentById.get(assignmentId);
                const teacher = assignment ? employeeById.get(assignment.employeeId) : undefined;
                return assignment?.status === "ACTIVE" &&
                  assignment.eligibilityStatus !== "INELIGIBLE" &&
                  teacher
                  ? [
                      {
                        teacher: teacher.fullName,
                        department: text(teacher.department),
                        day: details.day,
                        periods: details.periods,
                        subject: details.subject,
                        classSection: details.classSection,
                        room: details.room,
                        timetable: details.timetable,
                      },
                    ]
                  : [];
              }),
            );
          } else if (selected.label === "Room Timetable") {
            columns = [
              { key: "room", label: "Room" },
              { key: "day", label: "Day" },
              { key: "periods", label: "Period" },
              { key: "classSection", label: "Class, section or group" },
              { key: "subject", label: "Subject" },
              ...(canReadTeacherDetails ? [{ key: "teachers", label: "Teacher(s)" }] : []),
              { key: "timetable", label: "Published timetable" },
            ];
            rows = publishedRows
              .filter(({ entry }) => Boolean(entry.roomId))
              .map(({ details }) => details);
          } else if (selected.label === "Department Timetable") {
            columns = [
              { key: "department", label: "Department" },
              { key: "teacher", label: "Teacher" },
              { key: "day", label: "Day" },
              { key: "periods", label: "Period" },
              { key: "subject", label: "Subject" },
              { key: "classSection", label: "Class, section or group" },
              { key: "room", label: "Room" },
              { key: "timetable", label: "Published timetable" },
            ];
            rows = publishedRows.flatMap(({ entry, details }) =>
              entry.teachingAssignmentIds.flatMap((assignmentId) => {
                const assignment = assignmentById.get(assignmentId);
                const teacher = assignment ? employeeById.get(assignment.employeeId) : undefined;
                return assignment?.status === "ACTIVE" &&
                  assignment.eligibilityStatus !== "INELIGIBLE" &&
                  teacher
                  ? [
                      {
                        department: text(teacher.department),
                        teacher: teacher.fullName,
                        day: details.day,
                        periods: details.periods,
                        subject: details.subject,
                        classSection: details.classSection,
                        room: details.room,
                        timetable: details.timetable,
                      },
                    ]
                  : [];
              }),
            );
          }
        }
      } else if (selected.source === "COMMUNICATION") {
        const policy = await getNotificationPolicy();
        columns = [
          { key: "event", label: "Event" },
          { key: "audience", label: "Audience" },
          { key: "email", label: "Email" },
          { key: "sms", label: "SMS" },
          { key: "push", label: "Push" },
        ];
        rows = policy.events.map((item) => ({
          event: item.label,
          audience: item.audience,
          email: policy.emailEnabled && item.email ? "Enabled" : "Disabled",
          sms: policy.smsEnabled && item.sms ? "Enabled" : "Disabled",
          push: policy.pushEnabled && item.push ? "Enabled" : "Disabled",
        }));
      } else {
        const userReport =
          selected.label === "User Account Report" ||
          selected.label === "Active / Inactive User Report";
        const permissionReport = selected.label === "Permission Assignment Report";
        const assignmentReport = selected.label === "Role Assignment Report";
        const [users, roles, assignments, access] = await Promise.all([
          userReport || assignmentReport
            ? allPages((page) => listIdentityUserPage({ page, pageSize: 100 }))
            : Promise.resolve([]),
          permissionReport || assignmentReport
            ? allPages((page) => listIdentityRolePage({ page, pageSize: 100 }))
            : Promise.resolve([]),
          assignmentReport
            ? allPages((page) => listIdentityAssignmentPage({ page, pageSize: 100 }))
            : Promise.resolve([]),
          permissionReport ? getIdentityAccess() : Promise.resolve(null),
        ]);
        const roleNames = new Map(roles.map((role) => [role.id, role.name]));
        const userNames = new Map(users.map((user) => [user.id, user.name]));
        if (
          selected.label === "User Account Report" ||
          selected.label === "Active / Inactive User Report"
        ) {
          columns = [
            { key: "user", label: "User" },
            { key: "login", label: "Login" },
            { key: "principal", label: "Account type" },
            { key: "status", label: "Status" },
            { key: "updated", label: "Updated" },
          ];
          rows = users.map((item) => ({
            user: item.name,
            login: text(item.email ?? item.loginId),
            principal: text(item.principalType),
            status: item.status,
            updated: date(item.updatedAt),
          }));
        } else if (selected.label === "Permission Assignment Report" && access) {
          const roleById = new Map(roles.map((role) => [role.id, role.name]));
          columns = [
            { key: "role", label: "Role" },
            { key: "permission", label: "Permission" },
          ];
          rows = access.rolePermissions.map((item) => ({
            role: roleById.get(item.roleId) ?? "Unavailable role",
            permission: item.permission,
          }));
        } else {
          columns = [
            { key: "user", label: "User" },
            { key: "role", label: "Role" },
            { key: "scope", label: "Scope" },
            { key: "status", label: "Status" },
            { key: "updated", label: "Updated" },
          ];
          rows = assignments.map((item) => ({
            user: userNames.get(item.userId) ?? "Unavailable user",
            role: roleNames.get(item.roleId) ?? "Unavailable role",
            scope: item.scope.scopeType,
            status: item.isActive ? "Active" : "Inactive",
            updated: date(item.updatedAt),
          }));
        }
      }
      setGenerated({ definition: selected, columns, rows, generatedAt: new Date() });
    } catch (value) {
      setError(value instanceof Error ? value.message : "Unable to generate this report");
    } finally {
      setLoading(false);
    }
  };

  const [exporting, setExporting] = useState<"Excel" | "PDF" | null>(null);
  const selectableFilters = useMemo(
    () =>
      generated?.columns
        .filter((column) => reportFilterKeys.has(column.key))
        .map((column) => ({
          ...column,
          options: [
            ...new Set(
              generated.rows
                .map((row) => String(row[column.key] ?? ""))
                .filter((value) => value && value !== "Not available"),
            ),
          ].sort((left, right) => left.localeCompare(right)),
        }))
        .filter((column) => column.options.length > 0) ?? [],
    [generated],
  );
  const reportScopeOptions = useMemo(() => {
    const scopes = (generated?.rows ?? []).map(reportAcademicScope);
    const classes = [...new Set(scopes.map((scope) => scope.className).filter(Boolean))].sort(
      (left, right) => left.localeCompare(right),
    );
    const sections = [
      ...new Set(
        scopes
          .filter((scope) => !classScopeFilter || scope.className === classScopeFilter)
          .map((scope) => scope.sectionName)
          .filter(Boolean),
      ),
    ].sort((left, right) => left.localeCompare(right));
    return { classes, sections };
  }, [classScopeFilter, generated]);
  const dateFilters = useMemo(
    () =>
      generated?.columns.filter(
        (column) => reportDateKey.test(column.key) || reportDateKey.test(column.label),
      ) ?? [],
    [generated],
  );
  const activeDateField = resultDateField || dateFilters[0]?.key || "";
  const filteredRows = useMemo(() => {
    if (!generated) return [];
    const term = resultSearch.trim().toLowerCase();
    return generated.rows.filter((row) => {
      if (
        term &&
        !generated.columns.some((column) =>
          String(row[column.key] ?? "")
            .toLowerCase()
            .includes(term),
        )
      ) {
        return false;
      }
      for (const [key, value] of Object.entries(resultFilters)) {
        if (["class", "className", "classSection", "section", "sectionName"].includes(key))
          continue;
        if (value && String(row[key] ?? "") !== value) return false;
      }
      const scope = reportAcademicScope(row);
      if (classScopeFilter && scope.className !== classScopeFilter) return false;
      if (sectionScopeFilter && scope.sectionName !== sectionScopeFilter) return false;
      if (activeDateField && (resultDateFrom || resultDateTo)) {
        const value = reportDateValue(row[activeDateField]);
        if (!value) return false;
        if (resultDateFrom && value < resultDateFrom) return false;
        if (resultDateTo && value > resultDateTo) return false;
      }
      return true;
    });
  }, [
    activeDateField,
    classScopeFilter,
    generated,
    resultDateFrom,
    resultDateTo,
    resultFilters,
    resultSearch,
    sectionScopeFilter,
  ]);
  const {
    selected: shownColumns,
    exportColumns,
    picker,
  } = useReportColumns(generated?.definition.id ?? "", generated?.columns ?? [], filteredRows);
  const download = async (format: "Excel" | "PDF") => {
    if (!generated || !filteredRows.length || !exportColumns.length || exporting) return;
    setError(null);
    setExporting(format);
    try {
      const context = {
        title: generated.definition.label,
        generatedAt: generated.generatedAt,
        scope: [
          selectedCampus?.name,
          selectedAcademicYear?.name,
          classScopeFilter,
          sectionScopeFilter,
          resultDateFrom ? "From " + formatAppDate(resultDateFrom) : "",
          resultDateTo ? "To " + formatAppDate(resultDateTo) : "",
          ...Object.values(resultFilters),
        ]
          .filter(Boolean)
          .join(" · "),
      };
      const write = format === "Excel" ? exportRowsToExcel : exportRowsToPdf;
      await write(
        generated.definition.id,
        generated.definition.label,
        exportColumns,
        filteredRows,
        context,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to export this report.");
    } finally {
      setExporting(null);
    }
  };
  const resultPageSize = 25;
  const resultTotalPages = Math.max(1, Math.ceil(filteredRows.length / resultPageSize));
  const currentResultPage = Math.min(resultPage, resultTotalPages);
  const visibleRows = filteredRows.slice(
    (currentResultPage - 1) * resultPageSize,
    currentResultPage * resultPageSize,
  );
  const hasResultFilters = Boolean(
    resultSearch ||
      Object.values(resultFilters).some(Boolean) ||
      classScopeFilter ||
      sectionScopeFilter ||
      resultDateFrom ||
      resultDateTo,
  );

  if (!visibleCategories.length || !selected) {
    return (
      <div className="space-y-5">
        <header>
          <h1 className="text-xl font-bold text-slate-950">Report Centre</h1>
          <p className="mt-1 text-sm text-slate-500">
            Reports appear here when your role has the required read access.
          </p>
        </header>
        <EmptyState
          title="No reports available"
          description="Ask your institution administrator to enable the report permissions needed for your role."
        />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-950">Report Centre</h1>
          <p className="mt-1 text-sm text-slate-500">
            Choose a report, review its filters, and generate it using the latest saved data.
          </p>
        </div>
        <Button asChild variant="outline">
          <Link to="/admin/examinations/reports">Formal examination reports</Link>
        </Button>
      </header>
      <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="flex flex-col gap-3 border-b border-slate-200 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-semibold text-slate-950">My Reports</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Select a report to review its scope and generate it.
            </p>
          </div>
          <label className="flex items-center gap-2 text-sm font-medium text-slate-600">
            Category
            <select
              aria-label="Report category"
              value={category}
              onChange={(event) => {
                const next = event.target.value;
                setCategory(next);
                setReportId(visibleCatalog.find((item) => item.category === next)?.id ?? "");
                setExpandedReportId(null);
                setGenerated(null);
                clearResultFilters();
              }}
              className="h-9 rounded-md border border-slate-200 bg-white px-3 text-sm"
            >
              {visibleCategories.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </label>
        </div>
        {category === "Class Tests & Assessments" &&
        hasSessionPermission(session, "academics.examination.read") ? (
          <section
            aria-label="Formal examination reports"
            className="m-4 flex flex-col gap-4 rounded-lg border border-blue-200 bg-blue-50 p-4 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="max-w-3xl">
              <h3 className="font-semibold text-slate-900">Formal examination reports</h3>
              <p className="mt-1 text-sm text-slate-700">
                This schedule is for class tests and teacher-managed assessments. Formal exams have
                separate report types for schedules, rooms, staff, candidates, attendance,
                evaluation, results and approvals. Choose one report type for one examination; the
                reports are not combined.
              </p>
              <p className="mt-2 text-xs font-medium text-slate-600">
                Operations · Academic · Results · Governance
              </p>
            </div>
            <Button asChild className="shrink-0">
              <Link to="/admin/examinations/reports">
                Browse formal examination reports <ChevronRight size={16} />
              </Link>
            </Button>
          </section>
        ) : null}
        <div className="divide-y divide-slate-200">
          {available.map((item) => {
            const expanded = expandedReportId === item.id;
            const detailsId = `report-details-${item.id}`;
            return (
              <div key={item.id}>
                <button
                  type="button"
                  aria-expanded={expanded}
                  aria-controls={detailsId}
                  className="flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left text-base font-medium text-slate-800 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-sky-600"
                  onClick={() => {
                    setReportId(item.id);
                    setExpandedReportId(expanded ? null : item.id);
                    setGenerated(null);
                    clearResultFilters();
                  }}
                >
                  <ChevronRight
                    aria-hidden="true"
                    className={`h-4 w-4 shrink-0 text-slate-600 transition-transform ${expanded ? "rotate-90" : ""}`}
                  />
                  <span>{item.label}</span>
                </button>
                {expanded ? (
                  <div
                    id={detailsId}
                    className="flex flex-col gap-3 bg-slate-50 px-4 py-4 pl-11 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <p className="text-sm text-slate-700">{item.description}</p>
                      <p className="mt-1 text-xs text-slate-500">
                        Scope: {selectedCampus?.name ?? "Select a campus"} ·{" "}
                        {selectedAcademicYear?.name ?? "Select an academic year"}
                      </p>
                    </div>
                    <Button
                      className="shrink-0"
                      onClick={() => void generate()}
                      disabled={loading || !selectedCampus || !selectedAcademicYear}
                    >
                      <Play />
                      {loading && selected.id === item.id ? "Generating..." : "Generate report"}
                    </Button>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      </section>
      {error ? (
        <div
          role="alert"
          className="rounded-md border border-rose-200 bg-rose-50 p-4 text-sm font-semibold text-rose-700"
        >
          {error}
        </div>
      ) : null}
      {!generated ? (
        <EmptyState
          title="Report not generated"
          description="Expand a report and select Generate report. No report records are loaded before generation."
        />
      ) : (
        <section className="rounded-lg border border-slate-200 bg-white">
          <div className="flex flex-col gap-3 border-b border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-bold text-slate-950">{generated.definition.label}</h2>
              <p className="text-xs text-slate-500">
                Generated {formatAppDateTime(generated.generatedAt)} · {filteredRows.length} of{" "}
                {generated.rows.length} records
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {picker}
              {(["Excel", "PDF"] as const).map((format) => (
                <Button
                  key={format}
                  variant="outline"
                  size="sm"
                  disabled={!!exporting || !exportColumns.length || !filteredRows.length}
                  onClick={() => void download(format)}
                >
                  {format === "Excel" ? <FileSpreadsheet /> : <FileDown />}
                  {exporting === format ? "Preparing " + format + "…" : format}
                </Button>
              ))}
            </div>
          </div>
          {generated.rows.length ? (
            <>
              <div className="grid gap-3 border-b border-slate-200 p-4 md:grid-cols-2 xl:grid-cols-4">
                <label className="space-y-1.5 text-xs font-bold text-slate-600">
                  Search records
                  <Input
                    aria-label="Search report records"
                    value={resultSearch}
                    placeholder="Search generated records"
                    onChange={(event) => {
                      setResultSearch(event.target.value);
                      setResultPage(1);
                    }}
                  />
                </label>
                {reportScopeOptions.classes.length ? (
                  <>
                    <label className="space-y-1.5 text-xs font-bold text-slate-600">
                      Class
                      <select
                        aria-label="Filter report class"
                        value={classScopeFilter}
                        onChange={(event) => {
                          setClassScopeFilter(event.target.value);
                          setSectionScopeFilter("");
                          setResultPage(1);
                        }}
                        className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm"
                      >
                        <option value="">All classes</option>
                        {reportScopeOptions.classes.map((className) => (
                          <option key={className} value={className}>
                            {className}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="space-y-1.5 text-xs font-bold text-slate-600">
                      Section
                      <select
                        aria-label="Filter report section"
                        value={sectionScopeFilter}
                        disabled={!classScopeFilter}
                        onChange={(event) => {
                          setSectionScopeFilter(event.target.value);
                          setResultPage(1);
                        }}
                        className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm disabled:cursor-not-allowed disabled:bg-slate-50"
                      >
                        <option value="">
                          {classScopeFilter ? "All sections" : "Select a class first"}
                        </option>
                        {reportScopeOptions.sections.map((sectionName) => (
                          <option key={sectionName} value={sectionName}>
                            {sectionName}
                          </option>
                        ))}
                      </select>
                    </label>
                  </>
                ) : null}
                {selectableFilters.map((filter) => (
                  <label key={filter.key} className="space-y-1.5 text-xs font-bold text-slate-600">
                    {filter.label}
                    <select
                      aria-label={`Filter by ${filter.label}`}
                      value={resultFilters[filter.key] ?? ""}
                      onChange={(event) => {
                        setResultFilters((current) => ({
                          ...current,
                          [filter.key]: event.target.value,
                        }));
                        setResultPage(1);
                      }}
                      className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm"
                    >
                      <option value="">All {filter.label.toLowerCase()}</option>
                      {filter.options.map((option) => (
                        <option key={option} value={option}>
                          {option}
                        </option>
                      ))}
                    </select>
                  </label>
                ))}
                {dateFilters.length > 1 ? (
                  <label className="space-y-1.5 text-xs font-bold text-slate-600">
                    Date field
                    <select
                      aria-label="Report date field"
                      value={activeDateField}
                      onChange={(event) => {
                        setResultDateField(event.target.value);
                        setResultPage(1);
                      }}
                      className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm"
                    >
                      {dateFilters.map((column) => (
                        <option key={column.key} value={column.key}>
                          {column.label}
                        </option>
                      ))}
                    </select>
                  </label>
                ) : null}
                {dateFilters.length ? (
                  <>
                    <label className="space-y-1.5 text-xs font-bold text-slate-600">
                      Date from
                      <Input
                        aria-label="Report date from"
                        type="date"
                        value={resultDateFrom}
                        max={resultDateTo || undefined}
                        onChange={(event) => {
                          setResultDateFrom(event.target.value);
                          setResultPage(1);
                        }}
                      />
                    </label>
                    <label className="space-y-1.5 text-xs font-bold text-slate-600">
                      Date to
                      <Input
                        aria-label="Report date to"
                        type="date"
                        value={resultDateTo}
                        min={resultDateFrom || undefined}
                        onChange={(event) => {
                          setResultDateTo(event.target.value);
                          setResultPage(1);
                        }}
                      />
                    </label>
                  </>
                ) : null}
                <div className="flex items-end">
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full"
                    disabled={!hasResultFilters}
                    onClick={clearResultFilters}
                  >
                    Clear all filters
                  </Button>
                </div>
              </div>
              {filteredRows.length && !shownColumns.length ? (
                <p role="status" className="p-4 text-sm text-slate-600">
                  No selected fields have data. Choose other columns or clear the filters.
                </p>
              ) : filteredRows.length ? (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        {shownColumns.map((column) => (
                          <TableHead key={column.key}>{column.label}</TableHead>
                        ))}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {visibleRows.map((row, index) => (
                        <TableRow key={`${currentResultPage}-${index}`}>
                          {shownColumns.map((column) => (
                            <TableCell key={column.key}>{row[column.key]}</TableCell>
                          ))}
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              ) : (
                <EmptyState
                  title="No matching records"
                  description="No generated records match the selected filters."
                />
              )}
              {filteredRows.length > resultPageSize ? (
                <div className="flex flex-col gap-3 border-t border-slate-200 p-4 text-sm sm:flex-row sm:items-center sm:justify-between">
                  <span className="text-slate-600">
                    Showing {(currentResultPage - 1) * resultPageSize + 1}–
                    {Math.min(currentResultPage * resultPageSize, filteredRows.length)} of{" "}
                    {filteredRows.length}
                  </span>
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={currentResultPage === 1}
                      onClick={() => setResultPage((current) => Math.max(1, current - 1))}
                    >
                      Previous
                    </Button>
                    <strong>
                      {currentResultPage} / {resultTotalPages}
                    </strong>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={currentResultPage === resultTotalPages}
                      onClick={() =>
                        setResultPage((current) => Math.min(resultTotalPages, current + 1))
                      }
                    >
                      Next
                    </Button>
                  </div>
                </div>
              ) : null}
            </>
          ) : (
            <EmptyState
              title="No records found"
              description="No records matched the selected campus and academic year."
            />
          )}
        </section>
      )}
    </div>
  );
}
