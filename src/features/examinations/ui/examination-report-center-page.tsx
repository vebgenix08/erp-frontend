import { useReportColumns } from "../../../shared/ui/report-columns";
import { formatAppDate } from "../../../shared/lib/date-format";
import {
  CalendarDays,
  ChevronDown,
  ChevronRight,
  Download,
  FileBarChart2,
  FileSpreadsheet,
  Filter,
  Printer,
  Search,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { hasSessionPermission } from "../../session/api/session.api";
import { useSession } from "../../session/model/session-provider";
import { useSelectedAcademicYear } from "../../tenant-settings/model/selected-academic-year-provider";
import { useSelectedCampus } from "../../tenant-settings/model/selected-campus-provider";
import { listClasses, listSections } from "../../academic-structure/api/academic-structure.api";
import {
  exportRowsToExcel,
  exportRowsToCsv,
  exportRowsToPdf,
} from "../../../shared/lib/tabular-export";
import { Badge } from "../../../shared/ui/badge";
import { Button } from "../../../shared/ui/button";
import { Input } from "../../../shared/ui/input";
import { EmptyState, ErrorState, LoadingState } from "../../../shared/ui/page-state";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../../../shared/ui/table";
import {
  generateExaminationOperationsReport,
  getExaminationAttendance,
  getExaminationEvent,
  getExaminationLogistics,
  getExaminationMarks,
  getExaminationResults,
  getExaminationRoster,
  listExaminationResultRunHistory,
  listExaminationEvents,
} from "../api/examinations.api";
import type { ExaminationEvent } from "../model/examinations.types";
import { formatExamDate, formatExamDateRange, formatExamDateTime } from "../model/date-format";
import { formatClockTime } from "../../../shared/lib/time-format";
import { ExaminationSelect } from "./examination-select";

type ReportRow = Record<string, string | number> & {
  __classId?: string;
  __sectionId?: string;
};
type ReportCategory = "Operations" | "Academic" | "Results" | "Governance";
interface ReportDefinition {
  id: string;
  category: ReportCategory;
  name: string;
  description: string;
  needsEvent?: boolean;
}
interface GeneratedReport {
  definition: ReportDefinition;
  rows: ReportRow[];
  generatedAt: Date;
  eventName?: string;
  resultVersion?: number;
  resultRunStatus?: string;
  columnLabels?: Record<string, string>;
}
type EventSummary = Pick<
  ExaminationEvent,
  | "id"
  | "name"
  | "eventType"
  | "mode"
  | "startDate"
  | "endDate"
  | "paperCount"
  | "status"
  | "classIds"
>;

const statusKeys = [
  "status",
  "attendance",
  "result",
  "markStatus",
  "markSheet",
  "seatingCurrent",
  "hallTicketStatus",
  "eventStatus",
  "resultStatus",
  "releaseStatus",
  "toStatus",
];

const reportDefinitions: ReportDefinition[] = [
  {
    id: "examination-schedule",
    category: "Operations",
    name: "Examination Schedule",
    description: "Events scheduled for the selected campus and academic year.",
  },
  {
    id: "paper-schedule",
    category: "Operations",
    name: "Paper / Session Schedule",
    description: "Paper dates, times, subjects and marks for one examination.",
    needsEvent: true,
  },
  {
    id: "schedule-validation",
    category: "Operations",
    name: "Schedule Validation and Conflicts",
    description: "Setup and paper-time conflicts found by the examination validator.",
    needsEvent: true,
  },
  {
    id: "operations-readiness",
    category: "Operations",
    name: "Examination Readiness",
    description: "Roster, attendance, marks, room, seating and approval readiness.",
    needsEvent: true,
  },
  {
    id: "room-allocation",
    category: "Operations",
    name: "Room Allocation and Capacity",
    description: "Assigned rooms, capacity, candidate count and seating status.",
    needsEvent: true,
  },
  {
    id: "capacity-plan",
    category: "Operations",
    name: "Examination Capacity Plan",
    description: "Candidate demand compared with assigned room capacity for each paper.",
    needsEvent: true,
  },
  {
    id: "room-utilization",
    category: "Operations",
    name: "Room Utilization",
    description: "Seat utilization from the current generated seating plan.",
    needsEvent: true,
  },
  {
    id: "invigilation-roster",
    category: "Operations",
    name: "Invigilation Roster",
    description: "Invigilators assigned to each paper and room.",
    needsEvent: true,
  },
  {
    id: "hall-ticket-readiness",
    category: "Operations",
    name: "Hall Ticket Readiness",
    description: "Candidate and current seating-plan readiness before hall tickets are printed.",
    needsEvent: true,
  },
  {
    id: "seating-arrangement",
    category: "Operations",
    name: "Seating Arrangement",
    description: "Candidate seat assignments for the current seating generation.",
    needsEvent: true,
  },
  {
    id: "candidate-register",
    category: "Operations",
    name: "Candidate Register",
    description: "Frozen examination candidates with their academic placement.",
    needsEvent: true,
  },
  {
    id: "student-attendance",
    category: "Operations",
    name: "Student Exam Attendance",
    description: "Candidate attendance by paper, including absent and late entries.",
    needsEvent: true,
  },
  {
    id: "attendance-reconciliation",
    category: "Operations",
    name: "Attendance Reconciliation",
    description: "Present, absent, late and unrecorded candidates by paper and class.",
    needsEvent: true,
  },
  {
    id: "marks-completion",
    category: "Academic",
    name: "Marks Entry Completion by Subject",
    description: "Recorded and missing marks by subject, with the assigned evaluator names.",
    needsEvent: true,
  },
  {
    id: "missing-marks",
    category: "Academic",
    name: "Missing Marks",
    description: "Candidates without a recorded mark for each paper.",
    needsEvent: true,
  },
  {
    id: "pending-evaluation",
    category: "Academic",
    name: "Pending Evaluation",
    description: "Paper mark sheets that still need marking or review.",
    needsEvent: true,
  },
  {
    id: "returned-marksheets",
    category: "Academic",
    name: "Returned Mark Sheets",
    description: "Evaluation sheets returned for correction, with reviewer notes.",
    needsEvent: true,
  },
  {
    id: "subject-results",
    category: "Results",
    name: "Subject Result Report",
    description: "Student outcomes by subject for the selected examination.",
    needsEvent: true,
  },
  {
    id: "class-results",
    category: "Results",
    name: "Class Result Summary",
    description: "Candidate counts, pass/fail totals and average by class and section.",
    needsEvent: true,
  },
  {
    id: "pass-fail",
    category: "Results",
    name: "Pass / Fail Report",
    description: "Candidate result status, percentage and grade.",
    needsEvent: true,
  },
  {
    id: "grade-distribution",
    category: "Results",
    name: "Grade Distribution",
    description: "Published or calculated outcomes grouped by grade and result status.",
    needsEvent: true,
  },
  {
    id: "class-distribution",
    category: "Results",
    name: "Class Result Distribution",
    description: "Pass, fail and grade counts by class and section.",
    needsEvent: true,
  },
  {
    id: "student-progress",
    category: "Results",
    name: "Student Examination Progress",
    description: "Published overall outcomes and subject progression for each candidate.",
    needsEvent: true,
  },
  {
    id: "subject-distribution",
    category: "Results",
    name: "Subject Result Distribution",
    description: "Pass, fail and grade counts by subject.",
    needsEvent: true,
  },
  {
    id: "term-report-card",
    category: "Results",
    name: "Examination Report Card Data",
    description:
      "Subject marks, teaching attendance and grades by student. For a printable marksheet, open a student's examination result.",
    needsEvent: true,
  },
  {
    id: "credit-statement",
    category: "Results",
    name: "Credit and Grade Statement",
    description: "Published subject credits, grades and grade points where configured.",
    needsEvent: true,
  },
  {
    id: "annual-performance",
    category: "Results",
    name: "Academic-Year Examination Performance",
    description: "Published result records across examinations in the selected academic year.",
    needsEvent: false,
  },
  {
    id: "published-release-register",
    category: "Results",
    name: "Published Result Release Register",
    description: "Examinations with results released in the selected campus and academic year.",
    needsEvent: false,
  },
  {
    id: "result-processing",
    category: "Results",
    name: "Result Processing Status",
    description: "Latest result version, calculation and approval progress.",
    needsEvent: true,
  },
  {
    id: "result-publication",
    category: "Results",
    name: "Result Publication Status",
    description: "Publication state and release timestamp for the selected examination.",
    needsEvent: true,
  },
  {
    id: "corrections",
    category: "Results",
    name: "Revaluation and Correction Cases",
    description: "Correction requests, decisions and application status.",
    needsEvent: true,
  },
  {
    id: "event-history",
    category: "Governance",
    name: "Examination Audit History",
    description: "Recorded examination lifecycle changes, actor and timestamp.",
    needsEvent: true,
  },
  {
    id: "result-approvals",
    category: "Governance",
    name: "Latest Result Approval Steps",
    description: "Approval steps and decisions for the latest result version.",
    needsEvent: true,
  },
  {
    id: "result-version-history",
    category: "Governance",
    name: "Result Version History",
    description: "Stored result versions with calculation, approval and publication states.",
    needsEvent: true,
  },
  {
    id: "policy-exceptions",
    category: "Governance",
    name: "Schedule and Setup Issues",
    description: "Validation issues returned by the examination setup workflow.",
    needsEvent: true,
  },
  {
    id: "delayed-submissions",
    category: "Governance",
    name: "Delayed Evaluation Submissions",
    description:
      "Mark sheets still incomplete after the paper date; no institution-specific SLA assumed.",
    needsEvent: true,
  },
];

const categories: ReportCategory[] = ["Operations", "Academic", "Results", "Governance"];
const statusText = (value: unknown) =>
  String(value ?? "Not recorded")
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
const localDateValue = (value: Date) =>
  `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, "0")}-${String(value.getDate()).padStart(2, "0")}`;
const text = (value: unknown) =>
  value === undefined || value === null || value === "" ? "—" : String(value);
const classSection = (
  classId: string | undefined,
  sectionId: string | null | undefined,
  classNames: Map<string, string>,
  sectionNames: Map<string, string>,
) =>
  [
    classId ? classNames.get(classId) : undefined,
    sectionId ? sectionNames.get(sectionId) : undefined,
  ]
    .filter(Boolean)
    .join(" · ") || "Not assigned";
const withScope = (
  row: ReportRow,
  classId?: string | null,
  sectionId?: string | null,
): ReportRow => ({
  ...row,
  ...(classId ? { __classId: classId } : {}),
  ...(sectionId ? { __sectionId: sectionId } : {}),
});

async function allPages<T>(loader: (page: number) => Promise<{ items: T[]; totalPages: number }>) {
  const first = await loader(1);
  const rows = [...first.items];
  for (let page = 2; page <= first.totalPages; page += 1) {
    const next = await loader(page);
    rows.push(...next.items);
  }
  return rows;
}

async function appendPages<T>(
  first: { items: T[]; totalPages: number },
  loader: (page: number) => Promise<{ items: T[] }>,
) {
  const rows = [...first.items];
  for (let page = 2; page <= first.totalPages; page += 1) {
    rows.push(...(await loader(page)).items);
  }
  return rows;
}

async function listYearEvents(campusId: string, academicYearId: string) {
  return allPages((page) =>
    listExaminationEvents({ campusId, academicYearId, page, pageSize: 100 }),
  );
}

const reportFileName = (report: GeneratedReport) =>
  `examination-${report.definition.id}-${new Date().toISOString().slice(0, 10)}`;

export function ExaminationReportCenterPage() {
  const { session } = useSession();
  const canRead = hasSessionPermission(session, "academics.examination.read");
  const canReviewResults =
    hasSessionPermission(session, "academics.examination.manage") ||
    hasSessionPermission(session, "academics.marks.approve");
  const { selectedCampus } = useSelectedCampus();
  const { selectedAcademicYear } = useSelectedAcademicYear();
  const generation = useRef(0);
  const [events, setEvents] = useState<EventSummary[]>([]);
  const [classes, setClasses] = useState<Array<{ id: string; name: string }>>([]);
  const [sections, setSections] = useState<Array<{ id: string; classId: string; name: string }>>(
    [],
  );
  const [eventId, setEventId] = useState("");
  const [reportId, setReportId] = useState(reportDefinitions[0]!.id);
  const [generated, setGenerated] = useState<GeneratedReport | null>(null);
  const [catalogueSearch, setCatalogueSearch] = useState("");
  const [openCategories, setOpenCategories] = useState<Set<ReportCategory>>(() => new Set());
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [classFilter, setClassFilter] = useState("");
  const [sectionFilter, setSectionFilter] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [loadingEvents, setLoadingEvents] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reportNotice, setReportNotice] = useState<string | null>(null);
  const [exporting, setExporting] = useState<"Excel" | "CSV" | "PDF" | null>(null);
  const [exportNotice, setExportNotice] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    generation.current++;
    setGenerating(false);
    setLoadingEvents(false);
    setClassFilter("");
    setSectionFilter("");
    setDateFrom("");
    setDateTo("");
    setError(null);
    setReportNotice(null);
    setExportNotice(null);
    setExportError(null);
    setClasses([]);
    setSections([]);
    setEvents([]);
    setEventId("");
    setGenerated(null);
    if (!selectedCampus?.id || !selectedAcademicYear?.id || !canRead) return;
    setLoadingEvents(true);
    void Promise.all([
      listYearEvents(selectedCampus.id, selectedAcademicYear.id),
      listClasses(selectedCampus.id),
      listSections(selectedCampus.id),
    ])
      .then(([records, classRecords, sectionRecords]) => {
        if (!active) return;
        setEvents(records);
        setEventId(records[0]?.id ?? "");
        setClasses(classRecords.filter((record) => record.status === "ACTIVE"));
        setSections(sectionRecords.filter((record) => record.status === "ACTIVE"));
      })
      .catch((value) => {
        if (active)
          setError(value instanceof Error ? value.message : "Could not load examinations");
      })
      .finally(() => {
        if (active) setLoadingEvents(false);
      });
    return () => {
      active = false;
    };
  }, [canRead, selectedAcademicYear?.id, selectedCampus?.id]);

  const selectedDefinition =
    reportDefinitions.find((definition) => definition.id === reportId) ?? reportDefinitions[0]!;
  const availableReportSections = sections.filter((section) => section.classId === classFilter);
  const visibleDefinitions = reportDefinitions.filter(
    (definition) =>
      canReviewResults ||
      ![
        "result-approvals",
        "result-version-history",
        "corrections",
        "delayed-submissions",
      ].includes(definition.id),
  );
  const filteredDefinitions = visibleDefinitions.filter((definition) => {
    const needle = catalogueSearch
      .trim()
      .toLocaleLowerCase()
      .replace(/time\s*table/g, "schedule")
      .replace(/mark\s*sheet(s)?/g, "report card");
    return (
      !needle ||
      definition.name.toLocaleLowerCase().includes(needle) ||
      definition.name.toLocaleLowerCase().includes(catalogueSearch.trim().toLocaleLowerCase()) ||
      definition.description.toLocaleLowerCase().includes(needle) ||
      definition.category.toLocaleLowerCase().includes(needle)
    );
  });
  const renderReportRow = (definition: ReportDefinition, showCategory = false) => (
    <div
      key={definition.id}
      className="grid min-w-0 gap-3 px-4 py-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:pl-8"
    >
      <div className="min-w-0">
        {showCategory ? (
          <Badge variant="secondary" className="mb-1">
            {definition.category}
          </Badge>
        ) : null}
        <h3 className="break-words text-sm font-medium text-slate-800">{definition.name}</h3>
        <p className="mt-0.5 break-words text-xs leading-5 text-slate-500">
          {definition.description}
        </p>
      </div>
      <Button
        className="w-full sm:w-auto"
        size="sm"
        variant={generated?.definition.id === definition.id ? "default" : "outline"}
        disabled={generating || loadingEvents || (definition.needsEvent && !eventId)}
        onClick={() => void generate(definition)}
      >
        {generating && reportId === definition.id ? (
          <span className="animate-spin">◌</span>
        ) : (
          <FileBarChart2 size={15} />
        )}
        {generated?.definition.id === definition.id ? "Regenerate" : "Generate"}
      </Button>
    </div>
  );
  const statusOptions = useMemo(() => {
    const values = new Set<string>();
    for (const row of generated?.rows ?? []) {
      for (const key of statusKeys) {
        const value = row[key];
        if (typeof value === "string" && value.trim() && !["—", "-"].includes(value.trim()))
          values.add(value.trim());
      }
    }
    return Array.from(values)
      .sort((a, b) => a.localeCompare(b))
      .map((value) => ({ value, label: value }));
  }, [generated]);
  const visibleRows = useMemo(() => {
    if (!generated) return [];
    const needle = search.trim().toLocaleLowerCase();
    const dateKeys = [
      "date",
      "examDate",
      "examinationDates",
      "starts",
      "ends",
      "requestedAt",
      "calculatedAt",
      "returnedAt",
      "approvedAt",
      "publishedAt",
      "actedAt",
      "occurredAt",
    ];
    const rowDate = (row: ReportRow) => {
      for (const key of dateKeys) {
        const value = row[key];
        if (typeof value !== "string") continue;
        const iso = /^(\d{4}-\d{2}-\d{2})/.exec(value);
        if (iso) return iso[1]!;
        const monthText = /^(\d{1,2}) ([A-Za-z]{3,4}) (\d{4})/.exec(value);
        const slashDate = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(value);
        if (monthText) {
          const month = new Date(`${monthText[2]} 1, 2000`).getMonth() + 1;
          return `${monthText[3]}-${String(month).padStart(2, "0")}-${monthText[1]!.padStart(2, "0")}`;
        }
        if (slashDate)
          return `${slashDate[3]}-${slashDate[2]!.padStart(2, "0")}-${slashDate[1]!.padStart(2, "0")}`;
        const parsed = new Date(value);
        if (Number.isFinite(parsed.getTime())) {
          const localDate = [
            parsed.getFullYear(),
            String(parsed.getMonth() + 1).padStart(2, "0"),
            String(parsed.getDate()).padStart(2, "0"),
          ];
          return localDate.join("-");
        }
      }
      return "";
    };
    return generated.rows.filter((row) => {
      if (
        needle &&
        !Object.entries(row)
          .filter(([key]) => !key.startsWith("__"))
          .some(([, value]) => String(value).toLocaleLowerCase().includes(needle))
      )
        return false;
      if (classFilter && row.__classId !== classFilter) return false;
      // Event-level reports apply to the selected class as a whole. They have no
      // section-specific row, so a section filter retains that class-level record.
      if (sectionFilter && row.__sectionId && row.__sectionId !== sectionFilter) return false;
      if (
        statusFilter !== "ALL" &&
        !statusKeys.some((key) => String(row[key] ?? "").trim() === statusFilter)
      )
        return false;
      const date = rowDate(row);
      if ((dateFrom || dateTo) && !date) return false;
      const end = typeof row.ends === "string" ? rowDate({ date: row.ends }) : "";
      if (dateFrom && date && (end || date) < dateFrom) return false;
      if (dateTo && date && date > dateTo) return false;
      return true;
    });
  }, [classFilter, dateFrom, dateTo, generated, search, sectionFilter, statusFilter]);
  const columns = useMemo(
    () =>
      Array.from(
        new Set(
          (visibleRows.length ? visibleRows : (generated?.rows ?? [])).flatMap((row) =>
            Object.keys(row),
          ),
        ),
      ).filter((key) => !key.startsWith("__")),
    [generated, visibleRows],
  );

  const generate = async (definition: ReportDefinition) => {
    if (!selectedCampus || !selectedAcademicYear || (definition.needsEvent && !eventId)) return;
    const classNames = new Map(classes.map((record) => [record.id, record.name]));
    const sectionNames = new Map(sections.map((record) => [record.id, record.name]));
    const activeGeneration = ++generation.current;
    setDateFrom("");
    setDateTo("");
    setClassFilter("");
    setSectionFilter("");
    setExportNotice(null);
    setExportError(null);
    setReportId(definition.id);
    setGenerated(null);
    setSearch("");
    setStatusFilter("ALL");
    setError(null);
    setReportNotice(null);
    setGenerating(true);
    try {
      let rows: ReportRow[] = [];
      let resultVersion: number | undefined;
      let columnLabels: Record<string, string> | undefined;
      if (definition.id === "examination-schedule") {
        const records = await listYearEvents(selectedCampus.id, selectedAcademicYear.id);
        rows = records.flatMap((event) => {
          const row = {
            examination: event.name,
            type: statusText(event.eventType),
            mode: statusText(event.mode),
            starts: formatExamDate(event.startDate),
            ends: formatExamDate(event.endDate),
            papers: event.paperCount,
            status: statusText(event.status),
          };
          return event.classIds.length
            ? event.classIds.map((classId) =>
                withScope(
                  {
                    ...row,
                    class: classNames.get(classId) ?? "Class unavailable",
                    section: "All sections",
                  },
                  classId,
                ),
              )
            : [row];
        });
      } else if (definition.id === "published-release-register") {
        const records = await listYearEvents(selectedCampus.id, selectedAcademicYear.id);
        rows = records
          .filter((event) => event.status === "RESULTS_PUBLISHED")
          .flatMap((event) => {
            const row = {
              examination: event.name,
              type: statusText(event.eventType),
              mode: statusText(event.mode),
              examinationDates: formatExamDateRange(event.startDate, event.endDate),
              papers: event.paperCount,
              releaseStatus: "Published",
            };
            return event.classIds.length
              ? event.classIds.map((classId) =>
                  withScope(
                    {
                      ...row,
                      class: classNames.get(classId) ?? "Class unavailable",
                      section: "All sections",
                    },
                    classId,
                  ),
                )
              : [row];
          });
      } else if (definition.id === "annual-performance") {
        const records = await listYearEvents(selectedCampus.id, selectedAcademicYear.id);
        const published = records.filter((event) => event.status === "RESULTS_PUBLISHED");
        const performance = await Promise.all(
          published.map(async (summary) => {
            const [first, rosterFirst] = await Promise.all([
              getExaminationResults({ eventId: summary.id, page: 1, pageSize: 100 }),
              getExaminationRoster({ eventId: summary.id, page: 1, pageSize: 100 }),
            ]);
            const [resultPages, roster] = await Promise.all([
              appendPages(first.results, (page) =>
                getExaminationResults({ eventId: summary.id, page, pageSize: 100 }).then(
                  (value) => value.results,
                ),
              ),
              appendPages(rosterFirst.candidates, (page) =>
                getExaminationRoster({ eventId: summary.id, page, pageSize: 100 }).then(
                  (value) => value.candidates,
                ),
              ),
            ]);
            const candidateById = new Map(roster.map((candidate) => [candidate.id, candidate]));
            return resultPages.map((result) => {
              const candidate = candidateById.get(result.candidateId);
              return withScope(
                {
                  candidate: result.studentName,
                  classSection: classSection(
                    candidate?.classId,
                    candidate?.sectionId,
                    classNames,
                    sectionNames,
                  ),
                  examination: summary.name,
                  date: formatExamDate(summary.startDate),
                  examinationDates: formatExamDateRange(summary.startDate, summary.endDate),
                  resultVersion: first.run?.resultVersion ?? "—",
                  percentage: result.percentage ?? "—",
                  grade: text(result.grade),
                  result: statusText(result.status),
                  resultStatus: "Published",
                },
                candidate?.classId,
                candidate?.sectionId,
              );
            });
          }),
        );
        rows = performance.flat();
      } else {
        const workspace = await getExaminationEvent(eventId);
        const event = workspace.event as ExaminationEvent;
        const eventName = event.name;
        let resultRunStatus: string | undefined;
        const needsOperations = [
          "operations-readiness",
          "marks-completion",
          "pending-evaluation",
        ].includes(definition.id);
        const operations = needsOperations
          ? await generateExaminationOperationsReport(event.id)
          : null;
        const operationPapers = new Map(
          (operations?.papers ?? []).map((paper) => [paper.paperId, paper]),
        );
        const operationsReport = operations;
        const paperById = new Map(event.papers.map((paper) => [paper.id, paper]));
        const paperName = (paperId: string) =>
          operationPapers.get(paperId)?.subjectName ??
          paperById.get(paperId)?.subjectName ??
          "Subject";
        const scopeForPaper = (paperId: string) => {
          const paper = paperById.get(paperId);
          return { classId: paper?.classId, sectionId: paper?.sectionId };
        };
        const scopedPaper = (row: ReportRow, paperId: string) => {
          const scope = scopeForPaper(paperId);
          return withScope(row, scope.classId, scope.sectionId);
        };

        if (definition.id === "paper-schedule") {
          rows = event.papers.map((paper) =>
            scopedPaper(
              {
                paper: paperName(paper.id),
                date: formatExamDate(paper.examDate),
                starts: formatClockTime(paper.startTime),
                duration: `${paper.durationMinutes} minutes`,
                maximumMarks: paper.maximumMarks,
                passingMarks: paper.passingMarks,
              },
              paper.id,
            ),
          );
        } else if (definition.id === "schedule-validation") {
          rows = workspace.issues.map((issue) => ({
            issue: issue.message,
            paper: issue.paperId ? paperName(issue.paperId) : "Examination",
            status: "Needs review",
          }));
          if (!rows.length)
            rows = [{ issue: "No schedule or setup conflicts were reported.", status: "Clear" }];
        } else if (
          definition.id === "operations-readiness" ||
          definition.id === "marks-completion"
        ) {
          const evaluatorNames = new Map<string, string[]>();
          if (definition.id === "marks-completion") {
            const logistics = await Promise.all(
              event.papers.map(async (paper) => {
                const first = await getExaminationLogistics({
                  eventId: event.id,
                  paperId: paper.id,
                  page: 1,
                  pageSize: 1,
                  includeStaff: true,
                  evaluatorPage: 1,
                  evaluatorPageSize: 100,
                });
                const evaluators = await allPages(async (evaluatorPage) => {
                  const page =
                    evaluatorPage === 1
                      ? first
                      : await getExaminationLogistics({
                          eventId: event.id,
                          paperId: paper.id,
                          page: 1,
                          pageSize: 1,
                          includeStaff: true,
                          evaluatorPage,
                          evaluatorPageSize: 100,
                        });
                  return {
                    items: page.availableEvaluators.items,
                    totalPages: page.availableEvaluators.totalPages,
                  };
                });
                return [
                  paper.id,
                  (first.plan?.evaluatorEmployeeIds ?? [])
                    .map((id) => evaluators.find((item) => item.id === id)?.fullName)
                    .filter((name): name is string => Boolean(name)),
                ] as const;
              }),
            );
            for (const [paperId, names] of logistics) evaluatorNames.set(paperId, names);
          }
          rows = operationsReport!.papers.map((paper) => ({
            paper: paper.subjectName,
            examDate: formatExamDate(paper.examDate),
            candidates: paper.candidateCount,
            attendanceRecorded: paper.attendanceRecorded,
            attendanceMissing: paper.attendanceMissing,
            marksRecorded: paper.marksRecorded,
            marksMissing: paper.marksMissing,
            markSheet: statusText(paper.markSheetStatus),
            status: paper.marksMissing === 0 ? "Complete" : "Pending",
            rooms: paper.assignedRooms,
            roomCapacity: paper.roomCapacity,
            seats: `${paper.seatingAssigned}/${paper.candidateCount}`,
            seatingCurrent: paper.seatingCurrent ? "Current" : "Needs update",
            evaluators:
              definition.id === "marks-completion"
                ? evaluatorNames.get(paper.paperId)?.join(", ") || "Not assigned"
                : paper.evaluators,
          }));
          if (activeGeneration === generation.current && definition.id === "operations-readiness")
            setReportNotice(
              `Attendance ${operationsReport!.summary.attendanceRecorded}/${operationsReport!.summary.attendanceExpected}; marks ${operationsReport!.summary.marksRecorded}/${operationsReport!.summary.marksExpected}; result ${statusText(operationsReport!.summary.resultStatus)}.`,
            );
        } else if (
          [
            "room-allocation",
            "capacity-plan",
            "room-utilization",
            "invigilation-roster",
            "hall-ticket-readiness",
            "seating-arrangement",
          ].includes(definition.id)
        ) {
          const workspaces = await Promise.all(
            event.papers.map((paper) =>
              getExaminationLogistics({
                eventId: event.id,
                paperId: paper.id,
                page: 1,
                pageSize: 100,
                includeStaff: definition.id === "invigilation-roster",
                staffPage: 1,
                staffPageSize: 100,
              }),
            ),
          );
          if (definition.id === "capacity-plan") {
            rows = workspaces.flatMap((workspace) => {
              const roomById = new Map(workspace.rooms.map((room) => [room.id, room]));
              const assigned = workspace.plan?.roomIds ?? [];
              const assignedCapacity = assigned.reduce(
                (total, roomId) => total + (roomById.get(roomId)?.capacity ?? 0),
                0,
              );
              return [
                {
                  paper: paperName(workspace.paperId),
                  examDate: formatExamDate(
                    paperById.get(workspace.paperId)?.examDate ?? event.startDate,
                  ),
                  candidates: workspace.activeCandidateCount,
                  assignedRooms: assigned.length,
                  assignedCapacity,
                  spareSeats: Math.max(0, assignedCapacity - workspace.activeCandidateCount),
                  shortfall: Math.max(0, workspace.activeCandidateCount - assignedCapacity),
                  status:
                    assignedCapacity >= workspace.activeCandidateCount
                      ? assigned.length
                        ? "Capacity covered"
                        : "No rooms assigned"
                      : "Capacity shortfall",
                },
              ];
            });
          } else if (definition.id === "room-utilization") {
            const utilizationRows = await Promise.all(
              workspaces.map(async (workspace) => {
                const assignedIds = workspace.plan?.roomIds ?? [];
                if (!assignedIds.length)
                  return [
                    {
                      paper: paperName(workspace.paperId),
                      room: "No rooms assigned",
                      capacity: 0,
                      seatsUsed: 0,
                      utilization: "Not available",
                      status: "No seating plan",
                    },
                  ];
                const seats = workspace.seatingCurrent
                  ? await appendPages(workspace.seats, (page) =>
                      getExaminationLogistics({
                        eventId: event.id,
                        paperId: workspace.paperId,
                        page,
                        pageSize: 100,
                        includeStaff: false,
                      }).then((next) => next.seats),
                    )
                  : [];
                const roomById = new Map(workspace.rooms.map((room) => [room.id, room]));
                return assignedIds.map((roomId) => {
                  const room = roomById.get(roomId);
                  const seatsUsed = seats.filter((seat) => seat.roomId === roomId).length;
                  const capacity = room?.capacity ?? 0;
                  return {
                    paper: paperName(workspace.paperId),
                    room: room ? `${room.code} · ${room.name}` : "Unavailable room",
                    capacity,
                    seatsUsed: workspace.seatingCurrent ? seatsUsed : "Not generated",
                    utilization:
                      workspace.seatingCurrent && capacity
                        ? `${Math.round((seatsUsed / capacity) * 100)}%`
                        : "Not available",
                    status: workspace.seatingCurrent ? "Current seating" : "No current seating",
                  };
                });
              }),
            );
            rows = utilizationRows.flat();
          } else if (definition.id === "invigilation-roster") {
            const rosterRows = await Promise.all(
              workspaces.map(async (workspace) => {
                if (!workspace.plan?.invigilatorEmployeeIds.length)
                  return [
                    {
                      paper: paperName(workspace.paperId),
                      examDate: formatExamDate(
                        paperById.get(workspace.paperId)?.examDate ?? event.startDate,
                      ),
                      rooms: (workspace.plan?.roomIds ?? [])
                        .map((roomId) => {
                          const room = workspace.rooms.find((item) => item.id === roomId);
                          return room ? `${room.code} · ${room.name}` : "Unavailable room";
                        })
                        .join(", "),
                      invigilator: "Not assigned",
                      status: "Needs assignment",
                    },
                  ];
                const staff = await allPages(async (staffPage) => {
                  const page =
                    staffPage === 1
                      ? workspace
                      : await getExaminationLogistics({
                          eventId: event.id,
                          paperId: workspace.paperId,
                          page: 1,
                          pageSize: 1,
                          includeStaff: true,
                          staffPage,
                          staffPageSize: 100,
                        });
                  return {
                    items: page.availableStaff.items,
                    totalPages: page.availableStaff.totalPages,
                  };
                });
                const staffById = new Map(staff.map((member) => [member.id, member]));
                const rooms = (workspace.plan?.roomIds ?? [])
                  .map((roomId) => {
                    const room = workspace.rooms.find((item) => item.id === roomId);
                    return room ? `${room.code} · ${room.name}` : "Unavailable room";
                  })
                  .join(", ");
                return workspace.plan!.invigilatorEmployeeIds.map((employeeId) => ({
                  paper: paperName(workspace.paperId),
                  examDate: formatExamDate(
                    paperById.get(workspace.paperId)?.examDate ?? event.startDate,
                  ),
                  rooms,
                  invigilator: staffById.get(employeeId)?.fullName ?? "Staff record unavailable",
                  status: "Assigned",
                }));
              }),
            );
            rows = rosterRows.flat();
          } else if (
            definition.id === "room-allocation" ||
            definition.id === "hall-ticket-readiness"
          ) {
            rows = workspaces.flatMap<ReportRow>((workspace) => {
              if (definition.id === "hall-ticket-readiness")
                return [
                  {
                    paper: paperName(workspace.paperId),
                    candidates: workspace.activeCandidateCount,
                    seatsAssigned: workspace.seats.total,
                    seatingCurrent: workspace.seatingCurrent ? "Ready" : "Not ready",
                    hallTicketStatus: workspace.seatingCurrent
                      ? "Ready to print"
                      : "Blocked: generate current seating",
                  },
                ];
              const rooms = new Map(workspace.rooms.map((room) => [room.id, room]));
              const assigned = workspace.plan?.roomIds ?? [];
              if (!assigned.length)
                return [
                  {
                    paper: paperName(workspace.paperId),
                    date: paperById.get(workspace.paperId)?.examDate
                      ? formatExamDate(paperById.get(workspace.paperId)!.examDate)
                      : "—",
                    room: "Not assigned",
                    capacity: 0,
                    candidates: workspace.activeCandidateCount,
                    seating: workspace.seatingCurrent ? "Current" : "Not generated",
                  },
                ];
              return assigned.map((roomId) => {
                const room = rooms.get(roomId);
                return {
                  paper: paperName(workspace.paperId),
                  date: paperById.get(workspace.paperId)?.examDate
                    ? formatExamDate(paperById.get(workspace.paperId)!.examDate)
                    : "—",
                  room: room ? `${room.code} · ${room.name}` : "Unavailable room",
                  capacity: room?.capacity ?? 0,
                  candidates: workspace.activeCandidateCount,
                  seating: workspace.seatingCurrent ? "Current" : "Not generated",
                };
              });
            });
          } else {
            rows = await Promise.all(
              workspaces.map(async (workspace) => {
                const seats = await appendPages(workspace.seats, (page) =>
                  getExaminationLogistics({
                    eventId: event.id,
                    paperId: workspace.paperId,
                    page,
                    pageSize: 100,
                    includeStaff: false,
                  }).then((next) => next.seats),
                );
                const subject = paperName(workspace.paperId);
                if (!seats.length)
                  return [
                    {
                      paper: subject,
                      candidate: "—",
                      room: "—",
                      seat: "—",
                      status: "No current seating plan",
                    },
                  ];
                return seats.map((seat) =>
                  withScope(
                    {
                      paper: subject,
                      candidate: seat.studentName,
                      classSection: classSection(
                        seat.classId,
                        seat.sectionId,
                        classNames,
                        sectionNames,
                      ),
                      room: `${seat.roomCode} · ${seat.roomName}`,
                      seat: seat.seatLabel,
                      status: workspace.seatingCurrent ? "Current" : "Stale plan",
                    },
                    seat.classId,
                    seat.sectionId,
                  ),
                );
              }),
            ).then((groups) => groups.flat());
          }
        } else if (definition.id === "candidate-register") {
          const candidates = await allPages((page) =>
            getExaminationRoster({ eventId: event.id, page, pageSize: 100 }).then(
              (value) => value.candidates,
            ),
          );
          rows = candidates.map((candidate) =>
            withScope(
              {
                candidate: candidate.studentName,
                registrationNumber: candidate.registrationNumber,
                rollNumber: text(candidate.rollNumber),
                classSection: classSection(
                  candidate.classId,
                  candidate.sectionId,
                  classNames,
                  sectionNames,
                ),
                status: statusText(candidate.status),
              },
              candidate.classId,
              candidate.sectionId,
            ),
          );
        } else if (
          definition.id === "student-attendance" ||
          definition.id === "attendance-reconciliation"
        ) {
          const attendance = await Promise.all(
            event.papers.map(async (paper) => {
              const candidates = await allPages((page) =>
                getExaminationAttendance({
                  eventId: event.id,
                  paperId: paper.id,
                  page,
                  pageSize: 100,
                }).then((value) => value.candidates),
              );
              const subject = paperName(paper.id);
              return candidates.map((candidate) =>
                withScope(
                  {
                    paper: subject,
                    examDate: formatExamDate(paper.examDate),
                    candidate: candidate.studentName,
                    rollNumber: text(candidate.rollNumber),
                    classSection: classSection(
                      candidate.classId,
                      candidate.sectionId,
                      classNames,
                      sectionNames,
                    ),
                    attendance: statusText(candidate.attendance?.status),
                    lateMinutes: candidate.attendance?.lateMinutes ?? 0,
                    room: text(candidate.roomCode),
                    seat: text(candidate.seatLabel),
                  },
                  candidate.classId,
                  candidate.sectionId,
                ),
              );
            }),
          );
          const detailed = attendance.flat();
          if (definition.id === "student-attendance") {
            rows = detailed;
          } else {
            const groups = new Map<
              string,
              {
                paper: string;
                classSection: string;
                __classId?: string;
                __sectionId?: string;
                candidates: number;
                present: number;
                absent: number;
                late: number;
                other: number;
                unrecorded: number;
              }
            >();
            for (const candidate of detailed) {
              const key = `${candidate.paper}|${candidate.__classId ?? ""}|${candidate.__sectionId ?? ""}`;
              const group = groups.get(key) ?? {
                paper: String(candidate.paper),
                classSection: String(candidate.classSection),
                ...(candidate.__classId ? { __classId: String(candidate.__classId) } : {}),
                ...(candidate.__sectionId ? { __sectionId: String(candidate.__sectionId) } : {}),
                candidates: 0,
                present: 0,
                absent: 0,
                late: 0,
                other: 0,
                unrecorded: 0,
              };
              group.candidates += 1;
              const status = String(candidate.attendance).toLowerCase();
              if (status === "present") group.present += 1;
              else if (status === "absent") group.absent += 1;
              else if (status === "late") group.late += 1;
              else if (status === "not recorded") group.unrecorded += 1;
              else group.other += 1;
              groups.set(key, group);
            }
            rows = [...groups.values()].map((group) => ({
              ...group,
              status: group.unrecorded ? "Pending" : "Reconciled",
            }));
          }
        } else if (
          [
            "missing-marks",
            "pending-evaluation",
            "returned-marksheets",
            "delayed-submissions",
          ].includes(definition.id)
        ) {
          const rosterById =
            definition.id === "missing-marks"
              ? new Map(
                  (
                    await allPages((page) =>
                      getExaminationRoster({ eventId: event.id, page, pageSize: 100 }).then(
                        (value) => value.candidates,
                      ),
                    )
                  ).map((candidate) => [candidate.id, candidate]),
                )
              : new Map();
          const marksByPaper = await Promise.all(
            event.papers.map(async (paper) => ({
              paper,
              workspace: await getExaminationMarks({
                eventId: event.id,
                paperId: paper.id,
                page: 1,
                pageSize: 100,
              }),
            })),
          );
          if (definition.id === "missing-marks") {
            const laterPages = await Promise.all(
              marksByPaper.map(async ({ paper, workspace }) => {
                const candidates = await appendPages(workspace.candidates, (page) =>
                  getExaminationMarks({
                    eventId: event.id,
                    paperId: paper.id,
                    page,
                    pageSize: 100,
                  }).then((value) => value.candidates),
                );
                return candidates
                  .filter((candidate) => !candidate.mark)
                  .map((candidate) =>
                    withScope(
                      {
                        paper: paperName(paper.id),
                        candidate: candidate.studentName,
                        rollNumber: text(candidate.rollNumber),
                        attendance: statusText(candidate.attendanceStatus),
                        markStatus: "Missing",
                      },
                      rosterById.get(candidate.id)?.classId,
                      rosterById.get(candidate.id)?.sectionId,
                    ),
                  );
              }),
            );
            rows = laterPages.flat();
          } else if (definition.id === "returned-marksheets") {
            rows = marksByPaper
              .filter(({ workspace }) => workspace.sheet?.status === "RETURNED")
              .map(({ paper, workspace }) => ({
                paper: paperName(paper.id),
                examDate: formatExamDate(paper.examDate),
                evaluators: workspace.sheet?.evaluatorEmployeeIds.length ?? 0,
                candidateCount: workspace.sheet?.candidateCount ?? workspace.summary.candidateCount,
                recordedCount: workspace.sheet?.recordedCount ?? workspace.summary.enteredCount,
                returnedAt: workspace.sheet?.history
                  .filter((item) => item.action === "RETURNED")
                  .at(-1)?.occurredAt
                  ? formatExamDateTime(
                      workspace.sheet.history.filter((item) => item.action === "RETURNED").at(-1)!
                        .occurredAt,
                    )
                  : "Not recorded",
                reviewerNote: text(workspace.sheet?.reviewReason),
                status: "Returned",
              }));
          } else if (definition.id === "delayed-submissions") {
            const today = localDateValue(new Date());
            rows = marksByPaper
              .filter(
                ({ paper, workspace }) =>
                  paper.examDate < today &&
                  (workspace.summary.missingCount > 0 || workspace.sheet?.status !== "APPROVED"),
              )
              .map(({ paper, workspace }) => ({
                paper: paperName(paper.id),
                examDate: formatExamDate(paper.examDate),
                candidates: workspace.summary.candidateCount,
                marksMissing: workspace.summary.missingCount,
                markSheet: statusText(workspace.sheet?.status ?? "NOT_STARTED"),
                followUp: "Scheduled paper date has passed",
                status: "Delayed",
              }));
          } else {
            rows = operationsReport!.papers
              .filter((paper) => paper.marksMissing > 0 || paper.markSheetStatus !== "APPROVED")
              .map((paper) => ({
                paper: paper.subjectName,
                date: formatExamDate(paper.examDate),
                candidates: paper.candidateCount,
                marksRecorded: paper.marksRecorded,
                marksMissing: paper.marksMissing,
                markSheet: statusText(paper.markSheetStatus),
                action: paper.marksMissing ? "Complete marking" : "Complete review",
              }));
          }
        } else if (
          [
            "subject-results",
            "class-results",
            "pass-fail",
            "grade-distribution",
            "class-distribution",
            "subject-distribution",
            "student-progress",
            "term-report-card",
            "credit-statement",
          ].includes(definition.id)
        ) {
          const [firstResults, roster] = await Promise.all([
            getExaminationResults({ eventId: event.id, page: 1, pageSize: 100 }),
            allPages((page) =>
              getExaminationRoster({ eventId: event.id, page, pageSize: 100 }).then(
                (value) => value.candidates,
              ),
            ),
          ]);
          resultVersion = firstResults.run?.resultVersion;
          resultRunStatus = firstResults.run?.status;
          const resultPages = await appendPages(firstResults.results, (page) =>
            getExaminationResults({ eventId: event.id, page, pageSize: 100 }).then(
              (value) => value.results,
            ),
          );
          const candidateById = new Map(roster.map((candidate) => [candidate.id, candidate]));
          if (definition.id === "subject-results") {
            rows = resultPages.flatMap((result) =>
              result.subjects.map((subject) => {
                const candidate = candidateById.get(result.candidateId);
                return withScope(
                  {
                    candidate: result.studentName,
                    classSection: classSection(
                      candidate?.classId,
                      candidate?.sectionId,
                      classNames,
                      sectionNames,
                    ),
                    subject: subject.subjectName,
                    marksPercent: subject.percentage ?? "—",
                    grade: text(subject.grade),
                    result: statusText(subject.status),
                  },
                  candidate?.classId,
                  candidate?.sectionId,
                );
              }),
            );
          } else if (definition.id === "term-report-card") {
            const labels: Record<string, string> = {
              totalMarks: "Raw marks",
              maximumMarks: "Raw maximum",
              percentage: "Scheme score (%)",
              classesHeld: "Classes held",
              classesAttended: "Classes attended",
              attendancePeriod: "Teaching period",
            };
            rows = resultPages.flatMap((result) =>
              result.subjects.map((subject) => {
                const candidate = candidateById.get(result.candidateId);
                const row: ReportRow = {
                  student: result.studentName,
                  registrationNumber: result.registrationNumber,
                  ...(result.rollNumber ? { rollNumber: result.rollNumber } : {}),
                  classSection: classSection(
                    candidate?.classId,
                    candidate?.sectionId,
                    classNames,
                    sectionNames,
                  ),
                  subject: subject.subjectName,
                  classesHeld: subject.classesHeld ?? "—",
                  classesAttended: subject.classesAttended ?? "—",
                  attendancePeriod:
                    result.attendanceFrom && result.attendanceTo
                      ? formatAppDate(result.attendanceFrom) +
                        " – " +
                        formatAppDate(result.attendanceTo)
                      : "—",
                  totalMarks:
                    subject.components.length &&
                    subject.components.every((c) => c.status === "SCORED" && c.score != null)
                      ? subject.components.reduce(
                          (sum, component) => sum + (component.score ?? 0),
                          0,
                        )
                      : "—",
                  maximumMarks: subject.components.reduce(
                    (sum, component) => sum + component.maximumMarks,
                    0,
                  ),
                  percentage: subject.percentage ?? "—",
                  ...(subject.credits == null ? {} : { credits: subject.credits }),
                  ...(subject.gradePoint == null ? {} : { gradePoint: subject.gradePoint }),
                  grade: text(subject.grade),
                  result: statusText(subject.status),
                };
                for (const component of subject.components) {
                  const baseKey = `component_${component.componentCode
                    .trim()
                    .toLowerCase()
                    .replaceAll(/[^a-z0-9]+/g, "_")}`;
                  let key = baseKey;
                  let suffix = 2;
                  const displayName = component.componentName + " / " + component.maximumMarks;
                  while (key in labels && labels[key] !== displayName) {
                    key = `${baseKey}_${suffix}`;
                    suffix += 1;
                  }
                  labels[key] = `${component.componentName} / ${component.maximumMarks}`;
                  row[key] =
                    component.status === "SCORED"
                      ? (component.score ?? "—")
                      : statusText(component.status);
                }
                return withScope(row, candidate?.classId, candidate?.sectionId);
              }),
            );
            columnLabels = labels;
          } else if (definition.id === "credit-statement") {
            rows = resultPages.flatMap((result) =>
              result.subjects.map((subject) => {
                const candidate = candidateById.get(result.candidateId);
                return withScope(
                  {
                    candidate: result.studentName,
                    classSection: classSection(
                      candidate?.classId,
                      candidate?.sectionId,
                      classNames,
                      sectionNames,
                    ),
                    subject: subject.subjectName,
                    credits: subject.credits ?? "—",
                    marksPercent: subject.percentage ?? "—",
                    grade: text(subject.grade),
                    gradePoints: subject.gradePoint ?? "—",
                    result: statusText(subject.status),
                  },
                  candidate?.classId,
                  candidate?.sectionId,
                );
              }),
            );
          } else if (definition.id === "student-progress") {
            rows = resultPages.map((result) => {
              const candidate = candidateById.get(result.candidateId);
              return withScope(
                {
                  candidate: result.studentName,
                  classSection: classSection(
                    candidate?.classId,
                    candidate?.sectionId,
                    classNames,
                    sectionNames,
                  ),
                  subjectsCompleted: result.subjects.length,
                  percentage: result.percentage ?? "—",
                  grade: text(result.grade),
                  result: statusText(result.status),
                },
                candidate?.classId,
                candidate?.sectionId,
              );
            });
          } else if (definition.id === "pass-fail") {
            rows = resultPages.map((result) => {
              const candidate = candidateById.get(result.candidateId);
              return withScope(
                {
                  candidate: result.studentName,
                  classSection: classSection(
                    candidate?.classId,
                    candidate?.sectionId,
                    classNames,
                    sectionNames,
                  ),
                  rollNumber: text(result.rollNumber),
                  percentage: result.percentage ?? "—",
                  grade: text(result.grade),
                  result: statusText(result.status),
                },
                candidate?.classId,
                candidate?.sectionId,
              );
            });
          } else if (definition.id === "grade-distribution") {
            const counts = new Map<
              string,
              {
                group: string;
                candidates: number;
                classId?: string | undefined;
                sectionId?: string | null | undefined;
              }
            >();
            for (const result of resultPages) {
              const candidate = candidateById.get(result.candidateId);
              const group = `${text(result.grade)} · ${statusText(result.status)}`;
              const key = `${candidate?.classId ?? ""}|${candidate?.sectionId ?? ""}|${group}`;
              const current = counts.get(key) ?? {
                group,
                candidates: 0,
                classId: candidate?.classId,
                sectionId: candidate?.sectionId,
              };
              current.candidates += 1;
              counts.set(key, current);
            }
            rows = [...counts.values()].map((item) =>
              withScope(
                { gradeAndResult: item.group, candidates: item.candidates },
                item.classId,
                item.sectionId,
              ),
            );
          } else if (definition.id === "class-distribution") {
            const counts = new Map<
              string,
              {
                group: string;
                candidates: number;
                classId?: string | undefined;
                sectionId?: string | null | undefined;
              }
            >();
            for (const result of resultPages) {
              const candidate = candidateById.get(result.candidateId);
              const scope = classSection(
                candidate?.classId,
                candidate?.sectionId,
                classNames,
                sectionNames,
              );
              const group = `${scope} · ${text(result.grade)} · ${statusText(result.status)}`;
              const key = `${candidate?.classId ?? ""}|${candidate?.sectionId ?? ""}|${group}`;
              const current = counts.get(key) ?? {
                group,
                candidates: 0,
                classId: candidate?.classId,
                sectionId: candidate?.sectionId,
              };
              current.candidates += 1;
              counts.set(key, current);
            }
            rows = [...counts.values()].map((item) =>
              withScope(
                { group: item.group, candidates: item.candidates },
                item.classId,
                item.sectionId,
              ),
            );
          } else if (definition.id === "subject-distribution") {
            const counts = new Map<
              string,
              {
                group: string;
                candidates: number;
                classId?: string | undefined;
                sectionId?: string | null | undefined;
              }
            >();
            for (const result of resultPages) {
              const candidate = candidateById.get(result.candidateId);
              for (const subject of result.subjects) {
                const scope = classSection(
                  candidate?.classId,
                  candidate?.sectionId,
                  classNames,
                  sectionNames,
                );
                const group = `${scope} · ${subject.subjectName} · ${text(subject.grade)} · ${statusText(subject.status)}`;
                const key = `${candidate?.classId ?? ""}|${candidate?.sectionId ?? ""}|${group}`;
                const current = counts.get(key) ?? {
                  group,
                  candidates: 0,
                  classId: candidate?.classId,
                  sectionId: candidate?.sectionId,
                };
                current.candidates += 1;
                counts.set(key, current);
              }
            }
            rows = [...counts.values()].map((item) =>
              withScope(
                { group: item.group, candidates: item.candidates },
                item.classId,
                item.sectionId,
              ),
            );
          } else {
            const counts = new Map<
              string,
              {
                candidates: number;
                passed: number;
                failed: number;
                average: number;
                classId?: string | undefined;
                sectionId?: string | null | undefined;
                classSection: string;
              }
            >();
            for (const result of resultPages) {
              const candidate = candidateById.get(result.candidateId);
              const scope = classSection(
                candidate?.classId,
                candidate?.sectionId,
                classNames,
                sectionNames,
              );
              const key = `${candidate?.classId ?? ""}|${candidate?.sectionId ?? ""}`;
              const current = counts.get(key) ?? {
                candidates: 0,
                passed: 0,
                failed: 0,
                average: 0,
                classId: candidate?.classId,
                sectionId: candidate?.sectionId,
                classSection: scope,
              };
              current.candidates += 1;
              if (result.status === "PASS") current.passed += 1;
              if (result.status === "FAIL") current.failed += 1;
              current.average += result.percentage ?? 0;
              counts.set(key, current);
            }
            rows = [...counts.values()].map((summary) =>
              withScope(
                {
                  classSection: summary.classSection,
                  candidates: summary.candidates,
                  passed: summary.passed,
                  failed: summary.failed,
                  averagePercentage: summary.candidates
                    ? Number((summary.average / summary.candidates).toFixed(2))
                    : 0,
                },
                summary.classId,
                summary.sectionId,
              ),
            );
          }
        } else if (
          [
            "result-processing",
            "result-publication",
            "result-approvals",
            "result-version-history",
            "corrections",
          ].includes(definition.id)
        ) {
          if (definition.id === "result-version-history") {
            const history = await allPages((page) =>
              listExaminationResultRunHistory({ eventId: event.id, page, pageSize: 100 }),
            );
            rows = history.map((run) => ({
              version: run.resultVersion,
              status: statusText(run.status),
              candidates: run.candidateCount,
              passed: run.passedCount,
              failed: run.failedCount,
              withheld: run.withheldCount,
              calculatedAt: formatExamDateTime(run.calculatedAt),
              approvedAt: run.approvedAt ? formatExamDateTime(run.approvedAt) : "—",
              publishedAt: run.publishedAt ? formatExamDateTime(run.publishedAt) : "—",
              reason: text(run.reason),
            }));
          } else {
            const workspace = await getExaminationResults({
              eventId: event.id,
              page: 1,
              pageSize: 1,
            });
            if (definition.id === "corrections") {
              rows = workspace.corrections.map((item) => ({
                candidate: item.studentName,
                paper: paperName(item.paperId),
                requestedAt: formatExamDateTime(item.requestedAt),
                reason: item.reason,
                status: statusText(item.status),
                decisionReason: text(item.decisionReason),
              }));
            } else if (definition.id === "result-approvals") {
              rows = workspace.approvals.map((item) => ({
                resultVersion: item.resultVersion,
                sequence: item.sequence,
                approverRole: statusText(item.role),
                status: statusText(item.status),
                actor: item.actorId ? "Recorded user" : "Pending",
                actedAt: item.actedAt ? formatExamDateTime(item.actedAt) : "Pending",
                reason: text(item.reason),
              }));
            } else if (definition.id === "result-publication") {
              rows = [
                {
                  examination: event.name,
                  eventStatus: statusText(event.status),
                  resultStatus: statusText(workspace.run?.status),
                  resultVersion: workspace.run?.resultVersion ?? 0,
                  publishedAt: workspace.run?.publishedAt
                    ? formatExamDateTime(workspace.run.publishedAt)
                    : "Not published",
                  candidates: workspace.run?.candidateCount ?? 0,
                },
              ];
            } else {
              rows = [
                {
                  examination: event.name,
                  eventStatus: statusText(event.status),
                  resultStatus: statusText(workspace.run?.status),
                  resultVersion: workspace.run?.resultVersion ?? 0,
                  candidates: workspace.run?.candidateCount ?? 0,
                  passed: workspace.run?.passedCount ?? 0,
                  failed: workspace.run?.failedCount ?? 0,
                  withheld: workspace.run?.withheldCount ?? 0,
                  pendingApprovals: workspace.approvals.filter((item) => item.status === "PENDING")
                    .length,
                  calculatedAt: workspace.run?.calculatedAt
                    ? formatExamDateTime(workspace.run.calculatedAt)
                    : "Not calculated",
                },
              ];
            }
          }
        } else if (definition.id === "event-history") {
          rows = event.history.map((entry) => ({
            version: entry.version,
            action: statusText(entry.action),
            from: statusText(entry.fromStatus),
            to: statusText(entry.toStatus),
            actor: entry.actorId ? "Recorded user" : "System",
            occurredAt: formatExamDateTime(entry.occurredAt),
            reason: text(entry.reason),
          }));
        } else if (definition.id === "policy-exceptions") {
          rows = workspace.issues.map((issue) => ({
            code: statusText(issue.code),
            issue: issue.message,
            paper: issue.paperId ? paperName(issue.paperId) : "Examination",
          }));
        }
        if (activeGeneration !== generation.current) return;
        setGenerated({
          definition,
          rows,
          generatedAt: new Date(),
          eventName,
          ...(columnLabels ? { columnLabels } : {}),
          ...(resultVersion === undefined ? {} : { resultVersion }),
          ...(resultRunStatus === undefined ? {} : { resultRunStatus }),
        });
        return;
      }
      if (activeGeneration !== generation.current) return;
      setGenerated({
        definition,
        rows,
        generatedAt: new Date(),
        ...(resultVersion === undefined ? {} : { resultVersion }),
      });
    } catch (value) {
      if (activeGeneration !== generation.current) return;
      setError(
        value instanceof Error ? value.message : "Could not generate this examination report",
      );
    } finally {
      if (activeGeneration === generation.current) setGenerating(false);
    }
  };

  const {
    selected: shownColumns,
    exportColumns,
    picker,
  } = useReportColumns(
    generated?.definition.id ?? "",
    columns.map((key) => ({
      key,
      label:
        generated?.columnLabels?.[key] ??
        key.replaceAll(/([A-Z])/g, " $1").replace(/^./, (letter) => letter.toUpperCase()),
    })),
    visibleRows,
  );
  const context = generated
    ? {
        title: generated.definition.name,
        generatedAt: generated.generatedAt,
        scope: [
          selectedCampus?.name,
          selectedAcademicYear?.name,
          generated.eventName,
          generated.resultVersion != null
            ? "Version " +
              generated.resultVersion +
              " " +
              statusText(generated.resultRunStatus ?? "")
            : "",
          classes.find((c) => c.id === classFilter)?.name,
          sections.find((c) => c.id === sectionFilter)?.name,
          statusFilter !== "ALL" ? statusFilter : "",
          dateFrom ? "From " + formatExamDate(dateFrom) : "",
          dateTo ? "To " + formatExamDate(dateTo) : "",
        ]
          .filter(Boolean)
          .join(" · "),
      }
    : undefined;
  const runExport = async (
    format: "Excel" | "CSV" | "PDF",
    exportFile: (rows: ReportRow[]) => void | Promise<void>,
  ) => {
    if (!generated || !visibleRows.length || exporting) return;
    const rows = visibleRows;
    setExporting(format);
    setExportNotice(null);
    setExportError(null);
    try {
      await exportFile(rows);
      setExportNotice(
        `${format} export requested for ${rows.length.toLocaleString("en-IN")} filtered record${rows.length === 1 ? "" : "s"}.`,
      );
    } catch (value) {
      setExportError(
        value instanceof Error ? value.message : `Could not export the ${format} report.`,
      );
    } finally {
      setExporting(null);
    }
  };

  if (!canRead)
    return (
      <EmptyState
        title="Examination reports are not assigned"
        description="Ask your administrator to grant examination read access. Report data follows your campus permissions."
      />
    );
  if (!selectedCampus || !selectedAcademicYear)
    return (
      <EmptyState
        title="Select a campus and academic year"
        description="Reports use the current workspace scope."
      />
    );

  return (
    <main
      className="mx-auto w-full min-w-0 max-w-[1500px] space-y-5 p-4 sm:p-6"
      aria-label="Examination reports"
    >
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link to="/admin/examinations" className="text-sm text-slate-500 hover:text-slate-900">
            ← Examination management
          </Link>
          <h1 className="mt-2 flex items-center gap-2 text-xl font-bold text-slate-900">
            <FileBarChart2 size={21} /> Examination Reports
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {selectedCampus.name} · {selectedAcademicYear.name.replace(/^academic year\s*/i, "")}
          </p>
        </div>
        <Badge variant="secondary">{visibleDefinitions.length} report types</Badge>
      </header>

      <section className="min-w-0 rounded-xl border border-slate-200 bg-white p-4">
        <label className="grid min-w-0 gap-1.5 text-sm font-medium text-slate-700">
          Examination
          <ExaminationSelect
            aria-label="Select examination"
            className="w-full min-w-0 max-w-full"
            icon={<CalendarDays size={16} />}
            menuLabel="Examination schedule"
            placeholder="No examinations available"
            value={eventId}
            onValueChange={(value) => {
              generation.current++;
              setGenerating(false);
              setReportNotice(null);
              setError(null);
              setEventId(value);
              setGenerated(null);
              setExportNotice(null);
              setExportError(null);
            }}
            disabled={loadingEvents || events.length === 0}
            options={
              events.length
                ? events.map((event) => ({
                    value: event.id,
                    label: `${event.name} · ${formatExamDateRange(event.startDate, event.endDate)}`,
                  }))
                : [{ value: "", label: "No examinations available", disabled: true }]
            }
          />
        </label>
        <p className="mt-2 break-words text-sm text-slate-500">
          {loadingEvents
            ? "Loading examination list…"
            : `${events.length} examination${events.length === 1 ? "" : "s"} in this academic year`}
        </p>
      </section>

      {error ? <ErrorState message={error} /> : null}
      {loadingEvents ? <LoadingState label="Loading examinations" /> : null}

      <section
        className="min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white"
        aria-label="Report catalogue"
      >
        <header className="border-b border-slate-200 px-4 py-3">
          <h2 className="font-semibold text-slate-900">Available reports</h2>
          <p className="mt-1 text-xs leading-5 text-slate-500">
            Choose a report, then select Generate to load its records.
          </p>
        </header>
        <div className="grid min-w-0 gap-2 border-b border-slate-200 p-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
          <label className="grid min-w-0 gap-1.5 text-xs font-medium text-slate-600">
            Search reports
            <Input
              aria-label="Search reports"
              className="h-10 min-w-0"
              value={catalogueSearch}
              onChange={(change) => setCatalogueSearch(change.target.value)}
              placeholder="Name, category, or purpose"
            />
          </label>
          <p className="pb-2 text-xs text-slate-500">
            {filteredDefinitions.length} of {visibleDefinitions.length} report types
          </p>
        </div>
        {catalogueSearch.trim() ? (
          filteredDefinitions.length ? (
            <div className="divide-y divide-slate-100">
              {filteredDefinitions.map((definition) => renderReportRow(definition, true))}
            </div>
          ) : (
            <div className="p-6">
              <EmptyState
                title="No reports match this search"
                description="Try another report name, category, or keyword."
              />
            </div>
          )
        ) : (
          <div className="divide-y divide-slate-200">
            {categories.map((category) => {
              const definitions = visibleDefinitions.filter((item) => item.category === category);
              if (!definitions.length) return null;
              const expanded = openCategories.has(category);
              return (
                <section key={category}>
                  <button
                    type="button"
                    aria-expanded={expanded}
                    aria-controls={"report-category-" + category.toLowerCase()}
                    onClick={() =>
                      setOpenCategories((current) => {
                        const next = new Set(current);
                        if (next.has(category)) next.delete(category);
                        else next.add(category);
                        return next;
                      })
                    }
                    className="flex w-full min-w-0 items-center gap-2 px-4 py-3 text-left font-medium text-slate-800 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500"
                  >
                    {expanded ? (
                      <ChevronDown size={17} className="shrink-0 text-slate-500" />
                    ) : (
                      <ChevronRight size={17} className="shrink-0 text-slate-500" />
                    )}
                    <span className="min-w-0 flex-1 break-words">{category}</span>
                    <span className="shrink-0 text-xs font-normal text-slate-500">
                      {definitions.length} reports
                    </span>
                  </button>
                  {expanded ? (
                    <div
                      id={"report-category-" + category.toLowerCase()}
                      className="divide-y divide-slate-100 border-t border-slate-100"
                    >
                      {definitions.map((definition) => renderReportRow(definition))}
                    </div>
                  ) : null}
                </section>
              );
            })}
          </div>
        )}
      </section>

      {generating ? <LoadingState label={`Generating ${selectedDefinition.name}`} /> : null}
      {generated ? (
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <header className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 p-4">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">{generated.definition.name}</h2>
              <p className="mt-1 text-sm text-slate-600">{generated.definition.description}</p>
              <p className="mt-1 text-sm text-slate-500">
                {[generated.eventName, selectedCampus.name, selectedAcademicYear.name]
                  .filter(Boolean)
                  .join(" · ")}{" "}
                · Generated {formatExamDateTime(generated.generatedAt)}
              </p>
              {generated.resultVersion !== undefined ? (
                <p className="mt-1 text-xs font-medium text-slate-600">
                  Result version {generated.resultVersion}
                  {generated.resultRunStatus ? ` · ${statusText(generated.resultRunStatus)}` : ""}
                </p>
              ) : null}
              {reportNotice ? <p className="mt-1 text-sm text-slate-700">{reportNotice}</p> : null}
              <p className="mt-1 text-xs text-slate-500">
                {generated.rows.length} record{generated.rows.length === 1 ? "" : "s"}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {picker}
              <Button
                variant="outline"
                size="sm"
                disabled={!visibleRows.length || !exportColumns.length || exporting !== null}
                onClick={() =>
                  void runExport("Excel", (rows) =>
                    exportRowsToExcel(
                      reportFileName(generated),
                      "Examination report",
                      exportColumns,
                      rows,
                      context,
                    ),
                  )
                }
              >
                <FileSpreadsheet size={15} />
                {exporting === "Excel" ? "Preparing Excel…" : "Excel"}
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={!visibleRows.length || !exportColumns.length || exporting !== null}
                onClick={() =>
                  void runExport("CSV", (rows) =>
                    exportRowsToCsv(reportFileName(generated), exportColumns, rows),
                  )
                }
              >
                <Download size={15} /> {exporting === "CSV" ? "Preparing CSV…" : "CSV"}
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={!visibleRows.length || !exportColumns.length || exporting !== null}
                onClick={() =>
                  void runExport("PDF", (rows) =>
                    exportRowsToPdf(
                      reportFileName(generated),
                      generated.definition.name,
                      exportColumns,
                      rows,
                      context,
                    ),
                  )
                }
              >
                <Printer size={15} /> {exporting === "PDF" ? "Preparing PDF…" : "PDF"}
              </Button>
            </div>
          </header>
          {exportNotice ? (
            <p
              role="status"
              aria-live="polite"
              className="border-b border-emerald-100 bg-emerald-50 px-4 py-2 text-sm text-emerald-800"
            >
              {exportNotice}
            </p>
          ) : null}
          {exportError ? (
            <p
              role="alert"
              className="border-b border-rose-100 bg-rose-50 px-4 py-2 text-sm text-rose-700"
            >
              {exportError}
            </p>
          ) : null}
          <div className="grid min-w-0 gap-3 border-b border-slate-100 p-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,3fr)]">
            <label className="grid min-w-0 gap-1.5 text-xs font-medium text-slate-600">
              Search report rows
              <div className="relative min-w-0">
                <Search
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                  size={16}
                />
                <Input
                  aria-label="Search generated report"
                  className="h-10 min-w-0 pl-9"
                  value={search}
                  onChange={(change) => setSearch(change.target.value)}
                  placeholder="Search this report"
                />
              </div>
            </label>
            <div className="grid min-w-0 gap-2 sm:grid-cols-2 xl:grid-cols-5">
              <label className="grid min-w-0 gap-1.5 text-xs font-medium text-slate-600">
                Status
                <ExaminationSelect
                  aria-label="Filter report status"
                  className="w-full min-w-0"
                  compact
                  icon={<Filter size={15} />}
                  menuLabel="Report row status"
                  value={statusFilter}
                  onValueChange={setStatusFilter}
                  disabled={!statusOptions.length}
                  options={[{ value: "ALL", label: "All statuses" }, ...statusOptions]}
                />
              </label>
              <label className="grid min-w-0 gap-1.5 text-xs font-medium text-slate-600">
                From
                <Input
                  aria-label="Report date from"
                  max={dateTo || undefined}
                  type="date"
                  className="h-10 min-w-0"
                  value={dateFrom}
                  onChange={(change) => setDateFrom(change.target.value)}
                />
              </label>
              <label className="grid min-w-0 gap-1.5 text-xs font-medium text-slate-600">
                To
                <Input
                  aria-label="Report date to"
                  min={dateFrom || undefined}
                  type="date"
                  className="h-10 min-w-0"
                  value={dateTo}
                  onChange={(change) => setDateTo(change.target.value)}
                />
              </label>
              <label className="grid min-w-0 gap-1.5 text-xs font-medium text-slate-600">
                Class
                <ExaminationSelect
                  aria-label="Filter report class"
                  className="w-full min-w-0"
                  compact
                  value={classFilter || "ALL"}
                  onValueChange={(value) => {
                    setClassFilter(value === "ALL" ? "" : value);
                    setSectionFilter("");
                  }}
                  options={[
                    { value: "ALL", label: "All classes" },
                    ...classes.map((item) => ({ value: item.id, label: item.name })),
                  ]}
                />
              </label>
              <label className="grid min-w-0 gap-1.5 text-xs font-medium text-slate-600">
                Section
                <ExaminationSelect
                  aria-label="Filter report section"
                  className="w-full min-w-0"
                  compact
                  disabled={!classFilter}
                  value={sectionFilter || "ALL"}
                  placeholder={classFilter ? "Choose a section" : "Select a class first"}
                  onValueChange={(value) => setSectionFilter(value === "ALL" ? "" : value)}
                  options={[
                    { value: "ALL", label: "All sections" },
                    ...availableReportSections.map((item) => ({
                      value: item.id,
                      label: item.name,
                    })),
                  ]}
                />
              </label>
            </div>
            <p className="text-xs text-slate-500 lg:col-span-2">
              Showing {visibleRows.length} of {generated.rows.length} records
            </p>
          </div>
          {visibleRows.length && !shownColumns.length ? (
            <p role="status" className="p-4 text-sm text-slate-600">
              No selected fields have data. Choose other columns or clear the filters.
            </p>
          ) : visibleRows.length ? (
            <div className="overflow-x-auto">
              <Table className="min-w-max">
                <TableHeader>
                  <TableRow>
                    {shownColumns.map(({ key, label }) => (
                      <TableHead key={key} className="whitespace-nowrap">
                        {label}
                      </TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visibleRows.map((row, index) => (
                    <TableRow key={`${generated.definition.id}-${index}`}>
                      {shownColumns.map(({ key }) => (
                        <TableCell
                          key={key}
                          className="max-w-[360px] whitespace-normal break-words align-top"
                        >
                          {text(row[key])}
                        </TableCell>
                      ))}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : (
            <div className="p-6">
              <EmptyState
                title={
                  generated.definition.id === "term-report-card" && !generated.rows.length
                    ? "No marksheets available"
                    : "No matching records"
                }
                description={
                  generated.definition.id === "term-report-card" && !generated.rows.length
                    ? "Choose an examination with calculated results. Students and parents see only published results."
                    : "This report has no records for the selected examination and filters."
                }
              />
            </div>
          )}
        </section>
      ) : null}
      {!generated && !generating && !loadingEvents && !error ? (
        <EmptyState
          title="Generate an examination report"
          description="Select an examination, expand a report group and choose Generate. No report data is built until you request it."
        />
      ) : null}
    </main>
  );
}
