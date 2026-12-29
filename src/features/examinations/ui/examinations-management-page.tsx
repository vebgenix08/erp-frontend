import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Building2,
  CalendarDays,
  Check,
  CheckCircle2,
  CircleAlert,
  ClipboardList,
  FilePlus2,
  FileBarChart2,
  Filter,
  LockKeyhole,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  UsersRound,
} from "lucide-react";
import {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  listClasses,
  listPrograms,
  listSections,
} from "../../academic-structure/api/academic-structure.api";
import type {
  AcademicClass,
  Program,
  Section,
} from "../../academic-structure/model/academic-structure.types";
import { listSubjectOfferings } from "../../academic-planning/api/academic-planning.api";
import type { SubjectOffering } from "../../academic-planning/model/academic-planning.types";
import { listStudentPage } from "../../students/api/students.api";
import type { Student } from "../../students/model/student.types";
import { useSession } from "../../session/model/session-provider";
import { hasSessionPermission } from "../../session/api/session.api";
import { useSelectedAcademicYear } from "../../tenant-settings/model/selected-academic-year-provider";
import { useSelectedCampus } from "../../tenant-settings/model/selected-campus-provider";
import { Badge } from "../../../shared/ui/badge";
import { Button } from "../../../shared/ui/button";
import { Input } from "../../../shared/ui/input";
import { Label } from "../../../shared/ui/label";
import { Modal } from "../../../shared/ui/modal";
import { EmptyState, ErrorState, LoadingState } from "../../../shared/ui/page-state";
import { ServerPagination } from "../../../shared/ui/server-pagination";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../../../shared/ui/table";
import {
  amendExaminationRoster,
  deleteExaminationEvent,
  freezeExaminationRoster,
  getExaminationEvent,
  getExaminationRoster,
  listExaminationEvents,
  listExaminationSchemes,
  saveExaminationEvent,
  transitionExaminationEvent,
} from "../api/examinations.api";
import type {
  ExaminationEvent,
  ExaminationEventStatus,
  ExaminationEventType,
  ExaminationMode,
  ExaminationPaper,
  ExaminationScheme,
  ExaminationCandidate,
  ExaminationRosterWorkspace,
  SaveExaminationEventInput,
} from "../model/examinations.types";
import { formatExamDate, formatExamDateRange, formatExamDateTime } from "../model/date-format";
import { getExaminationStartAvailability } from "../model/event-start-window";
import { ExaminationSelect } from "./examination-select";

type OfferingOption = SubjectOffering & { classId?: string };
interface PaperForm {
  id: string;
  subjectOfferingId: string;
  schemeComponentId: string;
  examDate: string;
  startTime: string;
  durationMinutes: string;
  maximumMarks: string;
  passingMarks: string;
}
interface EventForm {
  id?: string;
  expectedVersion?: number;
  name: string;
  eventType: ExaminationEventType;
  mode: ExaminationMode;
  startDate: string;
  endDate: string;
  attendanceFrom: string;
  attendanceTo: string;
  examinationSchemeId: string;
  programIds: string[];
  classIds: string[];
  papers: PaperForm[];
}

const emptyPaper = (): PaperForm => ({
  id: crypto.randomUUID(),
  subjectOfferingId: "",
  schemeComponentId: "",
  examDate: "",
  startTime: "09:00",
  durationMinutes: "180",
  maximumMarks: "100",
  passingMarks: "35",
});
const emptyForm = (): EventForm => ({
  name: "",
  eventType: "INSTITUTION",
  mode: "ON_CAMPUS",
  startDate: "",
  endDate: "",
  attendanceFrom: "",
  attendanceTo: "",
  examinationSchemeId: "",
  programIds: [],
  classIds: [],
  papers: [emptyPaper()],
});
const statusVariant = (status: ExaminationEventStatus) =>
  status === "RESULTS_PUBLISHED" || status === "CLOSED"
    ? "success"
    : status === "CANCELLED"
      ? "destructive"
      : status === "DRAFT"
        ? "secondary"
        : "warning";
const statusLabel = (status: ExaminationEventStatus) =>
  status
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/\b\w/g, (letter) => letter.toUpperCase());

const eventTypes: Array<[ExaminationEventType, string]> = [
  ["INSTITUTION", "Institution examination"],
  ["BOARD", "Board examination"],
  ["UNIVERSITY", "University examination"],
  ["OTHER", "Other formal examination"],
];
const modes: Array<[ExaminationMode, string]> = [
  ["ON_CAMPUS", "On-campus"],
  ["ONLINE", "Online"],
  ["EXTERNAL", "External venue"],
];
const pageSize = 25;

export function ExaminationsManagementPage() {
  const navigate = useNavigate();
  const { eventId: routeEventId } = useParams();
  const { session } = useSession();
  const { selectedCampus, loading: campusLoading } = useSelectedCampus();
  const { selectedAcademicYear, loading: yearLoading } = useSelectedAcademicYear();
  const isInstitutionAdmin = ["TENANT_ADMIN", "ADMIN"].includes(session?.user.role ?? "");
  const canRead =
    isInstitutionAdmin ||
    hasSessionPermission(session, "academics.examination.read") ||
    hasSessionPermission(session, "academics.examination.manage");
  const canManage =
    isInstitutionAdmin || hasSessionPermission(session, "academics.examination.manage");
  const [events, setEvents] = useState<ExaminationEvent[]>([]);
  const [programs, setPrograms] = useState<Program[]>([]);
  const [classes, setClasses] = useState<AcademicClass[]>([]);
  const [sections, setSections] = useState<Section[]>([]);
  const [offerings, setOfferings] = useState<OfferingOption[]>([]);
  const [schemes, setSchemes] = useState<ExaminationScheme[]>([]);
  const [page, setPage] = useState(1);
  const [pageSizeState, setPageSizeState] = useState(pageSize);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | ExaminationEventStatus>("ALL");
  const [eventTypeFilter, setEventTypeFilter] = useState<"ALL" | ExaminationEventType>("ALL");
  const [modeFilter, setModeFilter] = useState<"ALL" | ExaminationMode>("ALL");
  const [classFilter, setClassFilter] = useState("");
  const [sectionFilter, setSectionFilter] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const deferredSearch = useDeferredValue(search.trim());
  const [selected, setSelected] = useState<ExaminationEvent | null>(null);
  const [clockNow, setClockNow] = useState(() => new Date());
  const startAvailability = selected
    ? getExaminationStartAvailability(selected.startDate, selected.endDate, clockNow)
    : null;
  const [rosterWorkspace, setRosterWorkspace] = useState<ExaminationRosterWorkspace | null>(null);
  const [rosterLoading, setRosterLoading] = useState(false);
  const [rosterError, setRosterError] = useState<string | null>(null);
  const [rosterPage, setRosterPage] = useState(1);
  const [rosterPageSize, setRosterPageSize] = useState(25);
  const [rosterSearch, setRosterSearch] = useState("");
  const [rosterStatus, setRosterStatus] = useState<"ACTIVE" | "WITHDRAWN" | "ALL">("ACTIVE");
  const [candidateToWithdraw, setCandidateToWithdraw] = useState<ExaminationCandidate | null>(null);
  const [amendReason, setAmendReason] = useState("");
  const [addCandidateOpen, setAddCandidateOpen] = useState(false);
  const [candidateSearch, setCandidateSearch] = useState("");
  const [candidateResults, setCandidateResults] = useState<Student[]>([]);
  const [candidateStudentId, setCandidateStudentId] = useState("");
  const [candidateSearchBusy, setCandidateSearchBusy] = useState(false);
  const [issues, setIssues] = useState<
    Array<{ code: string; message: string; paperId?: string | null }>
  >([]);
  const scheduleBlocked = issues.length > 0;
  const scheduleDescription = scheduleBlocked ? "examination-schedule-issues" : undefined;
  const [form, setForm] = useState<EventForm>(emptyForm);
  const [formOpen, setFormOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [openingEvent, setOpeningEvent] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const eventRequestId = useRef(0);
  const eventDetailRequestId = useRef(0);
  const [referencesFailed, setReferencesFailed] = useState(false);
  const [referencesLoading, setReferencesLoading] = useState(false);
  const referenceRequestId = useRef(0);
  const rosterRequestId = useRef(0);

  const classMap = useMemo(() => new Map(classes.map((item) => [item.id, item])), [classes]);
  const sectionMap = useMemo(() => new Map(sections.map((item) => [item.id, item])), [sections]);
  const availableFilterSections = useMemo(
    () => sections.filter((item) => item.classId === classFilter),
    [classFilter, sections],
  );
  const programMap = useMemo(() => new Map(programs.map((item) => [item.id, item])), [programs]);
  const offeringMap = useMemo(() => new Map(offerings.map((item) => [item.id, item])), [offerings]);
  const selectedFormScheme = useMemo(
    () => schemes.find((scheme) => scheme.id === form.examinationSchemeId),
    [form.examinationSchemeId, schemes],
  );
  const filteredClasses = useMemo(
    () => classes.filter((item) => form.programIds.includes(item.programId)),
    [classes, form.programIds],
  );
  const usableOfferings = useMemo(() => {
    return offerings.filter((offering) => {
      const section = offering.sectionId ? sectionMap.get(offering.sectionId) : undefined;
      const offeringClassId = section?.classId ?? offering.classId;
      return offeringClassId ? form.classIds.includes(offeringClassId) : false;
    });
  }, [form.classIds, offerings, sectionMap]);
  const [showFilters, setShowFilters] = useState(false);
  const hasActiveFilters = Boolean(
    search ||
      statusFilter !== "ALL" ||
      eventTypeFilter !== "ALL" ||
      modeFilter !== "ALL" ||
      classFilter ||
      sectionFilter ||
      dateFrom ||
      dateTo,
  );

  const loadEvents = useCallback(async () => {
    const requestId = ++eventRequestId.current;
    if (routeEventId) {
      setEvents([]);
      setTotal(0);
      setLoading(false);
      return;
    }
    if (dateFrom && dateTo && dateFrom > dateTo) {
      setEvents([]);
      setTotal(0);
      setError(null);
      setLoading(false);
      return;
    }
    if (!selectedCampus || !selectedAcademicYear) {
      setEvents([]);
      setTotal(0);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const result = await listExaminationEvents({
        campusId: selectedCampus.id,
        academicYearId: selectedAcademicYear.id,
        ...(statusFilter === "ALL" ? {} : { status: statusFilter }),
        ...(eventTypeFilter === "ALL" ? {} : { eventType: eventTypeFilter }),
        ...(modeFilter === "ALL" ? {} : { mode: modeFilter }),
        ...(classFilter ? { classId: classFilter } : {}),
        ...(sectionFilter ? { sectionId: sectionFilter } : {}),
        ...(dateFrom ? { dateFrom } : {}),
        ...(dateTo ? { dateTo } : {}),
        ...(deferredSearch ? { search: deferredSearch } : {}),
        page,
        pageSize: pageSizeState,
      });
      if (requestId !== eventRequestId.current) return;
      setEvents(result.items);
      setTotal(result.total);
    } catch (value) {
      if (requestId === eventRequestId.current)
        setError(value instanceof Error ? value.message : "Could not load examinations");
    } finally {
      if (requestId === eventRequestId.current) setLoading(false);
    }
  }, [
    classFilter,
    sectionFilter,
    dateFrom,
    dateTo,
    deferredSearch,
    eventTypeFilter,
    modeFilter,
    page,
    pageSizeState,
    routeEventId,
    selectedAcademicYear,
    selectedCampus,
    statusFilter,
  ]);

  const loadEventById = useCallback(
    async (id: string) => {
      const requestId = ++eventDetailRequestId.current;
      setSelected(null);
      setOpeningEvent(true);
      setError(null);
      setRosterWorkspace(null);
      setRosterError(null);
      setRosterLoading(false);
      setIssues([]);
      try {
        const workspace = await getExaminationEvent(id);
        if (requestId !== eventDetailRequestId.current) return;
        if (
          workspace.event.campusId !== selectedCampus?.id ||
          workspace.event.academicYearId !== selectedAcademicYear?.id
        ) {
          setError(
            "This examination belongs to another campus or academic year. Switch back or return to the examination list.",
          );
          return;
        }
        setSelected(workspace.event);
        setIssues(workspace.issues);
      } catch (value) {
        if (requestId === eventDetailRequestId.current)
          setError(value instanceof Error ? value.message : "Could not load examination details");
      } finally {
        if (requestId === eventDetailRequestId.current) setOpeningEvent(false);
      }
    },
    [selectedAcademicYear?.id, selectedCampus?.id],
  );

  const loadReferences = useCallback(async () => {
    const requestId = ++referenceRequestId.current;
    setReferencesFailed(false);
    setPrograms([]);
    setClasses([]);
    setSections([]);
    setSchemes([]);
    setOfferings([]);
    if (!selectedCampus || !selectedAcademicYear) return;
    setReferencesLoading(true);
    try {
      const [programRows, classRows, sectionRows, offeringRows, schemePage] = await Promise.all([
        listPrograms(selectedCampus.id),
        listClasses(selectedCampus.id),
        listSections(selectedCampus.id),
        listSubjectOfferings({
          campusId: selectedCampus.id,
          academicYearId: selectedAcademicYear.id,
          status: "ACTIVE",
        }),
        listExaminationSchemes({
          campusId: selectedCampus.id,
          academicYearId: selectedAcademicYear.id,
          status: "ACTIVE",
          page: 1,
          pageSize: 100,
        }),
      ]);
      if (requestId !== referenceRequestId.current) return;
      setPrograms(programRows.filter((item) => item.status === "ACTIVE"));
      setClasses(classRows.filter((item) => item.status === "ACTIVE"));
      setSections(sectionRows.filter((item) => item.status === "ACTIVE"));
      setOfferings(offeringRows.filter((item) => item.status === "ACTIVE") as OfferingOption[]);
      setSchemes(schemePage.items);
    } catch {
      if (requestId === referenceRequestId.current) setReferencesFailed(true);
    } finally {
      if (requestId === referenceRequestId.current) setReferencesLoading(false);
    }
  }, [selectedAcademicYear, selectedCampus]);

  const loadRoster = useCallback(async () => {
    const requestId = ++rosterRequestId.current;
    if (!selected?.id) {
      setRosterWorkspace(null);
      setRosterLoading(false);
      setRosterError(null);
      return;
    }
    setRosterLoading(true);
    setRosterError(null);
    try {
      const result = await getExaminationRoster({
        eventId: selected.id,
        ...(rosterSearch.trim() ? { search: rosterSearch.trim() } : {}),
        status: rosterStatus,
        page: rosterPage,
        pageSize: rosterPageSize,
      });
      if (requestId === rosterRequestId.current) setRosterWorkspace(result);
    } catch (value) {
      if (requestId === rosterRequestId.current)
        setRosterError(
          value instanceof Error ? value.message : "Could not load the candidate roster",
        );
    } finally {
      if (requestId === rosterRequestId.current) setRosterLoading(false);
    }
  }, [rosterPage, rosterPageSize, rosterSearch, rosterStatus, selected?.id]);

  useEffect(() => {
    void loadEvents();
  }, [loadEvents]);
  useEffect(() => {
    void loadReferences();
  }, [loadReferences]);
  useEffect(() => {
    void loadRoster();
  }, [loadRoster]);
  useEffect(() => {
    if (selected?.status !== "PUBLISHED") return;
    const clock = window.setInterval(() => setClockNow(new Date()), 60_000);
    return () => window.clearInterval(clock);
  }, [selected?.id, selected?.status]);
  useEffect(() => {
    setSelected(null);
    setFormOpen(false);
    setFormError(null);
    setClassFilter("");
    setSectionFilter("");
    setIssues([]);
    setRosterWorkspace(null);
    setRosterError(null);
    setRosterLoading(false);
  }, [selectedAcademicYear?.id, selectedCampus?.id]);
  useEffect(() => {
    setPage(1);
  }, [
    search,
    statusFilter,
    eventTypeFilter,
    modeFilter,
    classFilter,
    sectionFilter,
    dateFrom,
    dateTo,
    selectedCampus?.id,
    selectedAcademicYear?.id,
  ]);
  useEffect(() => {
    if (routeEventId && selectedCampus?.id && selectedAcademicYear?.id) {
      setRosterPage(1);
      setRosterSearch("");
      setRosterStatus("ACTIVE");
      void loadEventById(routeEventId);
      return;
    }
    eventDetailRequestId.current += 1;
    setSelected(null);
    setIssues([]);
    setRosterWorkspace(null);
    setRosterError(null);
    setOpeningEvent(false);
  }, [loadEventById, routeEventId, selectedCampus?.id, selectedAcademicYear?.id]);

  const openEvent = (event: ExaminationEvent) => {
    navigate("/admin/examinations/" + event.id);
  };

  const startCreate = () => {
    setSelected(null);
    setForm(emptyForm());
    setFormError(null);
    setFormOpen(true);
  };

  const startEdit = () => {
    if (!selected) return;
    setForm({
      id: selected.id,
      expectedVersion: selected.version,
      name: selected.name,
      eventType: selected.eventType,
      mode: selected.mode,
      startDate: selected.startDate,
      endDate: selected.endDate,
      attendanceFrom: selected.attendanceFrom ?? "",
      attendanceTo: selected.attendanceTo ?? "",
      examinationSchemeId: selected.examinationSchemeId ?? "",
      programIds: selected.programIds,
      classIds: selected.classIds,
      papers: selected.papers.map((paper) => ({
        id: paper.id,
        subjectOfferingId: paper.subjectOfferingId,
        schemeComponentId: paper.schemeComponentId ?? "",
        examDate: paper.examDate,
        startTime: paper.startTime,
        durationMinutes: String(paper.durationMinutes),
        maximumMarks: String(paper.maximumMarks),
        passingMarks: String(paper.passingMarks),
      })),
    });
    setFormError(null);
    setFormOpen(true);
  };

  const submitForm = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedCampus || !selectedAcademicYear) return;
    if (
      Boolean(form.attendanceFrom) !== Boolean(form.attendanceTo) ||
      form.attendanceFrom > form.attendanceTo
    ) {
      setFormError(
        "Choose the start and end of the teaching period in order, or leave both blank.",
      );
      return;
    }
    if (
      form.papers.some(
        (paper) =>
          paper.subjectOfferingId &&
          !usableOfferings.some((item) => item.id === paper.subjectOfferingId),
      )
    ) {
      setFormError("Select a subject from the chosen classes for every paper.");
      return;
    }
    if (
      form.papers.some(
        (paper, index) =>
          paper.subjectOfferingId &&
          form.papers
            .slice(0, index)
            .some(
              (other) =>
                paper.subjectOfferingId === other.subjectOfferingId &&
                paper.schemeComponentId === other.schemeComponentId,
            ),
      )
    ) {
      setFormError(
        "This subject and component are already scheduled for that class. Choose a different component or remove the duplicate paper.",
      );
      return;
    }
    if (!form.papers.length) {
      setFormError("Add at least one subject paper to this examination.");
      return;
    }
    if (form.papers.some((paper) => !paper.subjectOfferingId)) {
      setFormError("Choose a subject paper for every scheduled paper.");
      return;
    }
    if (
      form.papers.some(
        (paper) => Boolean(selectedFormScheme?.components.length) && !paper.schemeComponentId,
      )
    ) {
      setFormError("Choose a result component for every paper in this examination.");
      return;
    }
    setBusy(true);
    setFormError(null);
    const payload: SaveExaminationEventInput = {
      ...(form.id ? { id: form.id, expectedVersion: form.expectedVersion } : {}),
      campusId: selectedCampus.id,
      academicYearId: selectedAcademicYear.id,
      programIds: form.programIds,
      classIds: form.classIds,
      name: form.name.trim(),
      eventType: form.eventType,
      mode: form.mode,
      ...(form.examinationSchemeId ? { examinationSchemeId: form.examinationSchemeId } : {}),
      startDate: form.startDate,
      endDate: form.endDate,
      ...(form.attendanceFrom && form.attendanceTo
        ? { attendanceFrom: form.attendanceFrom, attendanceTo: form.attendanceTo }
        : {}),
      papers: form.papers.map((paper) => ({
        id: paper.id,
        subjectOfferingId: paper.subjectOfferingId,
        ...(paper.schemeComponentId ? { schemeComponentId: paper.schemeComponentId } : {}),
        examDate: paper.examDate,
        startTime: paper.startTime,
        durationMinutes: Number(paper.durationMinutes),
        maximumMarks: Number(paper.maximumMarks),
        passingMarks: Number(paper.passingMarks),
      })),
    };
    try {
      const saved = await saveExaminationEvent(payload);
      setFormOpen(false);
      setSuccess(form.id ? "Examination draft updated." : "Examination draft created.");
      await loadEvents();
      if (routeEventId === saved.id) {
        await loadEventById(saved.id);
      } else {
        navigate("/admin/examinations/" + saved.id);
      }
    } catch (value) {
      setFormError(value instanceof Error ? value.message : "Could not save this examination");
    } finally {
      setBusy(false);
    }
  };

  const runAction = async (
    action: "PLAN" | "VALIDATE" | "PUBLISH" | "START" | "COMPLETE_CONDUCT" | "CANCEL",
  ) => {
    if (!selected) return;
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      const updated = await transitionExaminationEvent({
        id: selected.id,
        action,
        expectedVersion: selected.version,
        ...(action === "CANCEL" ? { reason: cancelReason.trim() } : {}),
      });
      setSelected(updated);
      setCancelReason("");
      setSuccess(`Examination moved to ${statusLabel(updated.status)}.`);
      await loadEvents();
      await loadEventById(updated.id);
    } catch (value) {
      await loadEventById(selected.id);
      setError(
        value instanceof Error ? value.message : "This examination action could not be completed",
      );
    } finally {
      setBusy(false);
    }
  };

  const removeDraft = async () => {
    if (!selected || selected.status !== "DRAFT") return;
    setBusy(true);
    setError(null);
    try {
      await deleteExaminationEvent({ id: selected.id, expectedVersion: selected.version });
      setSelected(null);
      setSuccess("Draft examination deleted.");
      await loadEvents();
      navigate("/admin/examinations");
    } catch (value) {
      setError(value instanceof Error ? value.message : "Could not delete this draft");
    } finally {
      setBusy(false);
    }
  };

  const freezeRoster = async () => {
    if (!selected) return;
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      await freezeExaminationRoster({
        eventId: selected.id,
        expectedEventVersion: selected.version,
      });
      await loadRoster();
      setSuccess(
        "Candidate roster frozen from active enrolments. Later changes require an audited amendment.",
      );
    } catch (value) {
      setError(value instanceof Error ? value.message : "Could not freeze the candidate roster");
    } finally {
      setBusy(false);
    }
  };

  const searchCandidates = async () => {
    if (!selected || !selectedCampus || !selectedAcademicYear || !candidateSearch.trim()) return;
    setCandidateSearchBusy(true);
    setError(null);
    try {
      const result = await listStudentPage({
        campusId: selectedCampus.id,
        academicYearId: selectedAcademicYear.id,
        status: "ACTIVE",
        search: candidateSearch.trim(),
        page: 1,
        pageSize: 10,
        sortBy: "name",
        sortDirection: "ASC",
      });
      const withinEventScope = result.items.filter((student) => {
        const enrollment = student.enrollment;
        return (
          enrollment.campusId === selected.campusId &&
          enrollment.academicYearId === selected.academicYearId &&
          (!selected.classIds.length || selected.classIds.includes(enrollment.classId)) &&
          (!selected.programIds.length || selected.programIds.includes(enrollment.programId))
        );
      });
      setCandidateResults(withinEventScope);
      setCandidateStudentId("");
    } catch (value) {
      setError(value instanceof Error ? value.message : "Could not search active students");
    } finally {
      setCandidateSearchBusy(false);
    }
  };

  const submitRosterAmendment = async (action: "ADD" | "WITHDRAW") => {
    if (!selected || !rosterWorkspace?.roster || !amendReason.trim()) return;
    const candidateId = candidateToWithdraw?.id;
    if (action === "WITHDRAW" && !candidateId) return;
    if (action === "ADD" && !candidateStudentId) return;
    setBusy(true);
    setError(null);
    try {
      await amendExaminationRoster({
        eventId: selected.id,
        action,
        ...(action === "ADD" ? { studentId: candidateStudentId } : { candidateId: candidateId! }),
        expectedVersion: rosterWorkspace.roster.version,
        reason: amendReason.trim(),
      });
      setSuccess(
        action === "ADD"
          ? "Candidate added with an audit reason."
          : "Candidate withdrawn with an audit reason.",
      );
      setCandidateToWithdraw(null);
      setAddCandidateOpen(false);
      setCandidateSearch("");
      setCandidateResults([]);
      setCandidateStudentId("");
      setAmendReason("");
      await loadRoster();
    } catch (value) {
      setError(value instanceof Error ? value.message : "Could not amend the candidate roster");
      await loadRoster();
    } finally {
      setBusy(false);
    }
  };

  const toggleProgram = (programId: string) => {
    setForm((current) => {
      const nextPrograms = current.programIds.includes(programId)
        ? current.programIds.filter((id) => id !== programId)
        : [...current.programIds, programId];
      const allowedClassIds = new Set(
        classes.filter((item) => nextPrograms.includes(item.programId)).map((item) => item.id),
      );
      return {
        ...current,
        programIds: nextPrograms,
        ...(selectedFormScheme?.programId &&
        (nextPrograms.length !== 1 || nextPrograms[0] !== selectedFormScheme.programId)
          ? {
              examinationSchemeId: "",
              papers: current.papers.map((p) => ({ ...p, schemeComponentId: "" })),
            }
          : {}),
        classIds: current.classIds.filter((id) => allowedClassIds.has(id)),
      };
    });
  };

  const toggleClass = (classId: string) => {
    setForm((current) => ({
      ...current,
      classIds: current.classIds.includes(classId)
        ? current.classIds.filter((id) => id !== classId)
        : [...current.classIds, classId],
    }));
  };

  const marksFor = (component?: { maximumMarks: number; passingMarks: number }) =>
    component
      ? {
          maximumMarks: String(component.maximumMarks),
          passingMarks: String(component.passingMarks),
        }
      : {};
  const requiredPapers = usableOfferings.flatMap((offering) =>
    form.papers.some((p) => p.subjectOfferingId === offering.id)
      ? (selectedFormScheme?.components ?? [])
          .filter(
            (c) =>
              c.mandatory &&
              !form.papers.some(
                (p) => p.subjectOfferingId === offering.id && p.schemeComponentId === c.id,
              ),
          )
          .map((component) => ({ offering, component }))
      : [],
  );
  const offeringLabel = (o: OfferingOption) =>
    [
      o.subjectName,
      classMap.get(
        (o.sectionId ? sectionMap.get(o.sectionId)?.classId : undefined) ?? o.classId ?? "",
      )?.name,
      o.sectionId ? sectionMap.get(o.sectionId)?.name : null,
    ]
      .filter(Boolean)
      .join(" · ");
  const updatePaper = (index: number, field: keyof PaperForm, value: string) => {
    setForm((current) => ({
      ...current,
      papers: current.papers.map((paper, paperIndex) =>
        paperIndex === index
          ? {
              ...paper,
              [field]: value,
              ...(field === "schemeComponentId"
                ? marksFor(selectedFormScheme?.components.find((c) => c.id === value))
                : {}),
            }
          : paper,
      ),
    }));
  };

  if (campusLoading || yearLoading) return <LoadingState label="Loading examination management" />;
  if (!canRead && !canManage)
    return (
      <ErrorState message="Your account does not have access to formal examination management." />
    );
  if (!selectedCampus || !selectedAcademicYear)
    return (
      <EmptyState
        title="Select an academic context"
        description="Choose a campus and academic year to manage formal examinations."
      />
    );

  return (
    <section className="@container/exams min-w-0 space-y-5">
      {!routeEventId ? (
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-slate-900">Examination management</h1>
            <p className="mt-1 text-sm text-slate-500">
              {selectedCampus.name} · {selectedAcademicYear.name.replace(/^academic year\s*/i, "")}
            </p>
          </div>
          <div className="flex flex-wrap gap-2 @max-[35rem]/exams:grid @max-[35rem]/exams:w-full @max-[35rem]/exams:grid-cols-2 @max-[35rem]/exams:[&>button]:col-span-2 @max-[35rem]/exams:[&>button]:row-start-1 @max-[35rem]/exams:[&>a]:px-2">
            <Button asChild variant="outline">
              <Link to="/admin/examinations/reports" className="@max-[35rem]/exams:capitalize">
                <span className="@max-[35rem]/exams:hidden">Examination </span>reports
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link to="/admin/examinations/schemes" className="@max-[35rem]/exams:capitalize">
                <span className="@max-[35rem]/exams:hidden">Examination </span>schemes
              </Link>
            </Button>
            {canManage ? (
              <Button onClick={startCreate} disabled={referencesLoading || referencesFailed}>
                <Plus /> New examination
              </Button>
            ) : null}
          </div>
        </header>
      ) : (
        <Link
          to="/admin/examinations"
          className="inline-flex items-center gap-1 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft size={15} /> Back to examination management
        </Link>
      )}

      {referencesFailed && (
        <div
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950"
          role="alert"
        >
          <span>Could not load class and subject setup. Retry before editing a schedule.</span>
          <Button type="button" size="sm" variant="outline" onClick={() => void loadReferences()}>
            Retry setup
          </Button>
        </div>
      )}
      {error ? (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
        >
          {error}
        </div>
      ) : null}
      {success ? (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
        >
          {success}
        </div>
      ) : null}

      {!routeEventId ? (
        <>
          <div className="grid min-w-0 gap-3 rounded-xl border border-slate-200 bg-white p-3 grid-cols-2 sm:grid-cols-2 xl:grid-cols-4">
            <label className="col-span-2 grid min-w-0 gap-1.5 text-xs font-medium text-slate-600 sm:col-span-1">
              Search
              <Input
                className="h-10 min-w-0"
                aria-label="Search examinations"
                placeholder="Examination name"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </label>
            <Button
              type="button"
              variant="outline"
              className="col-span-2 justify-between sm:hidden"
              aria-expanded={showFilters}
              aria-controls="exam-options"
              onClick={() => setShowFilters((v) => !v)}
            >
              <span className="inline-flex items-center gap-2">
                <Filter />
                {showFilters ? "Hide filters" : "Filters"}
              </span>
              {hasActiveFilters && <span className="text-brand-700">Applied</span>}
            </Button>
            <div id="exam-options" className={showFilters ? "contents" : "hidden sm:contents"}>
              {" "}
              <label className="grid min-w-0 gap-1.5 text-xs font-medium text-slate-600">
                Status
                <ExaminationSelect
                  aria-label="Examination status"
                  className="w-full min-w-0"
                  compact
                  icon={<Filter size={15} />}
                  menuLabel="Examination status"
                  value={statusFilter}
                  onValueChange={(value) => setStatusFilter(value as typeof statusFilter)}
                  options={[
                    { value: "ALL", label: "All statuses" },
                    ...(
                      [
                        "DRAFT",
                        "PLANNED",
                        "VALIDATED",
                        "PUBLISHED",
                        "IN_PROGRESS",
                        "EVALUATION_PENDING",
                        "RESULTS_APPROVED",
                        "RESULTS_PUBLISHED",
                        "CLOSED",
                        "ARCHIVED",
                        "CANCELLED",
                      ] as ExaminationEventStatus[]
                    ).map((status) => ({ value: status, label: statusLabel(status) })),
                  ]}
                />
              </label>
              <label className="grid min-w-0 gap-1.5 text-xs font-medium text-slate-600">
                Examination type
                <ExaminationSelect
                  aria-label="Examination type"
                  className="w-full min-w-0"
                  compact
                  value={eventTypeFilter}
                  onValueChange={(value) => setEventTypeFilter(value as typeof eventTypeFilter)}
                  options={[
                    { value: "ALL", label: "All types" },
                    ...eventTypes.map(([value, label]) => ({ value, label })),
                  ]}
                />
              </label>
              <label className="grid min-w-0 gap-1.5 text-xs font-medium text-slate-600">
                Mode
                <ExaminationSelect
                  aria-label="Examination mode"
                  className="w-full min-w-0"
                  compact
                  value={modeFilter}
                  onValueChange={(value) => setModeFilter(value as typeof modeFilter)}
                  options={[
                    { value: "ALL", label: "All modes" },
                    ...modes.map(([value, label]) => ({ value, label })),
                  ]}
                />
              </label>
              <label className="grid min-w-0 gap-1.5 text-xs font-medium text-slate-600">
                Class
                <ExaminationSelect
                  aria-label="Examination class"
                  className="w-full min-w-0"
                  compact
                  value={classFilter || "ALL"}
                  onValueChange={(value) => {
                    setClassFilter(value === "ALL" ? "" : value);
                    setSectionFilter("");
                  }}
                  options={[
                    { value: "ALL", label: "All classes" },
                    ...classes.map((item) => ({
                      value: item.id,
                      label: item.name,
                    })),
                  ]}
                />
              </label>
              <label className="grid min-w-0 gap-1.5 text-xs font-medium text-slate-600">
                Section
                <ExaminationSelect
                  aria-label="Examination section"
                  className="w-full min-w-0"
                  compact
                  disabled={!classFilter}
                  value={sectionFilter || "ALL"}
                  placeholder={classFilter ? "Choose a section" : "Select a class first"}
                  onValueChange={(value) => setSectionFilter(value === "ALL" ? "" : value)}
                  options={[
                    { value: "ALL", label: "All sections" },
                    ...availableFilterSections.map((item) => ({
                      value: item.id,
                      label: item.name,
                    })),
                  ]}
                />
              </label>
              <label className="grid min-w-0 gap-1.5 text-xs font-medium text-slate-600">
                From
                <Input
                  aria-label="Examination date from"
                  className="h-10 min-w-0"
                  type="date"
                  max={dateTo || undefined}
                  value={dateFrom}
                  onChange={(event) => setDateFrom(event.target.value)}
                />
              </label>
              <label className="grid min-w-0 gap-1.5 text-xs font-medium text-slate-600">
                To
                <Input
                  aria-label="Examination date to"
                  className="h-10 min-w-0"
                  type="date"
                  min={dateFrom || undefined}
                  value={dateTo}
                  onChange={(event) => setDateTo(event.target.value)}
                />
              </label>
            </div>{" "}
            <div className="flex flex-wrap items-end gap-2 col-span-2 xl:col-span-4">
              {search ||
              statusFilter !== "ALL" ||
              eventTypeFilter !== "ALL" ||
              modeFilter !== "ALL" ||
              classFilter ||
              sectionFilter ||
              dateFrom ||
              dateTo ? (
                <Button
                  variant="outline"
                  onClick={() => {
                    setSearch("");
                    setStatusFilter("ALL");
                    setEventTypeFilter("ALL");
                    setModeFilter("ALL");
                    setClassFilter("");
                    setSectionFilter("");
                    setDateFrom("");
                    setDateTo("");
                    setPage(1);
                  }}
                >
                  Clear filters
                </Button>
              ) : null}
              <Button variant="outline" onClick={() => void loadEvents()} disabled={loading}>
                <RefreshCw /> Refresh
              </Button>
              <span className="ml-auto pb-2 text-xs text-slate-500">
                {total.toLocaleString()} examination{total === 1 ? "" : "s"}
              </span>
            </div>
          </div>
          {dateFrom && dateTo && dateFrom > dateTo ? (
            <p role="alert" className="text-sm text-rose-700">
              The end date must be on or after the start date.
            </p>
          ) : null}
          {loading && events.length ? (
            <p role="status" className="text-xs text-slate-500">
              Updating examinations…
            </p>
          ) : null}
          {loading && !events.length ? (
            <LoadingState label="Loading examinations" />
          ) : events.length ? (
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
              <Table className="exam-event-list sm:min-w-[900px]">
                <TableHeader>
                  <TableRow>
                    <TableHead>Examination</TableHead>
                    <TableHead>Type / mode</TableHead>
                    <TableHead>Schedule</TableHead>
                    <TableHead>Papers</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {events.map((event) => (
                    <TableRow key={event.id}>
                      <TableCell className="min-w-[220px]">
                        <button
                          type="button"
                          onClick={() => void openEvent(event)}
                          className="text-left font-semibold text-slate-900 hover:text-brand-700"
                        >
                          {event.name}
                        </button>
                        <div className="mt-1 text-xs text-slate-500">
                          {programNames(event.programIds, programMap, event.classIds, classMap)}
                        </div>
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        <div>{eventTypeLabel(event.eventType)}</div>
                        <div className="mt-1 text-xs text-slate-500">{modeLabel(event.mode)}</div>
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        {formatExamDateRange(event.startDate, event.endDate)}
                      </TableCell>
                      <TableCell>
                        {event.paperCount}
                        <span className="sm:hidden">
                          {" "}
                          {event.paperCount === 1 ? "paper" : "papers"}
                        </span>
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        <Badge variant={statusVariant(event.status)}>
                          {statusLabel(event.status)}
                        </Badge>
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-right">
                        <div className="inline-flex gap-2">
                          <Button asChild variant="outline" size="sm">
                            <Link to={`/examinations/events/${event.id}/report`}>
                              <FileBarChart2 /> Report
                            </Link>
                          </Button>
                          <Button variant="outline" size="sm" onClick={() => void openEvent(event)}>
                            Open <ArrowRight />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <ServerPagination
                page={page}
                pageSize={pageSizeState}
                total={total}
                onPageChange={setPage}
                onPageSizeChange={(size) => {
                  setPageSizeState(size);
                  setPage(1);
                }}
              />
            </div>
          ) : error ? (
            <ErrorState message={error} retry={() => void loadEvents()} />
          ) : (
            <EmptyState
              title={
                hasActiveFilters
                  ? "No examinations match these filters"
                  : "No formal examinations yet"
              }
              description={
                hasActiveFilters
                  ? "Clear or adjust the filters to see other examinations."
                  : "Create a draft, add paper sessions, validate conflicts, then publish the examination timetable."
              }
              action={
                canManage ? (
                  <Button onClick={startCreate} disabled={referencesLoading || referencesFailed}>
                    <FilePlus2 /> Create examination
                  </Button>
                ) : undefined
              }
            />
          )}
        </>
      ) : openingEvent && !selected ? (
        <LoadingState label="Loading examination details" />
      ) : null}

      {selected ? (
        <section
          className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 sm:p-6"
          aria-label="Examination details"
        >
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold text-slate-900">{selected.name}</h2>
                <Badge variant={statusVariant(selected.status)}>
                  {statusLabel(selected.status)}
                </Badge>
              </div>
              <p className="mt-1 text-sm text-slate-500">
                {eventTypeLabel(selected.eventType)} · {modeLabel(selected.mode)} ·{" "}
                {formatExamDateRange(selected.startDate, selected.endDate)}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button asChild variant="outline">
                <Link to={`/examinations/events/${selected.id}/report`}>
                  <FileBarChart2 /> Operations report
                </Link>
              </Button>
              {canManage && ["DRAFT", "PLANNED"].includes(selected.status) ? (
                <Button
                  variant="outline"
                  onClick={startEdit}
                  disabled={referencesLoading || referencesFailed}
                >
                  <Pencil /> Edit draft
                </Button>
              ) : null}
              {canManage && selected.status === "DRAFT" ? (
                <Button variant="destructive" onClick={() => void removeDraft()} disabled={busy}>
                  <Trash2 /> Delete draft
                </Button>
              ) : null}
              {canManage && selected.status === "DRAFT" ? (
                <Button onClick={() => void runAction("PLAN")} disabled={busy}>
                  <CalendarDays /> Plan
                </Button>
              ) : null}
              {canManage && selected.status === "PLANNED" ? (
                <Button onClick={() => void runAction("VALIDATE")} disabled={busy}>
                  <Check /> Validate schedule
                </Button>
              ) : null}
              {canManage &&
              selected.status === "VALIDATED" &&
              !rosterLoading &&
              !rosterError &&
              !rosterWorkspace?.roster ? (
                <Button onClick={() => void freezeRoster()} disabled={busy}>
                  <ClipboardList /> Freeze candidate roster
                </Button>
              ) : null}
              {canManage && selected.status === "VALIDATED" && rosterWorkspace?.roster ? (
                <Button
                  onClick={() => void runAction("PUBLISH")}
                  disabled={busy || rosterLoading || Boolean(rosterError) || scheduleBlocked}
                  aria-describedby={scheduleDescription}
                >
                  <LockKeyhole /> Publish timetable
                </Button>
              ) : null}
              {canManage && selected.status === "PUBLISHED" ? (
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    onClick={() => void runAction("START")}
                    disabled={busy || scheduleBlocked || !startAvailability?.available}
                    aria-describedby={scheduleDescription}
                  >
                    <ArrowRight /> Start examination
                  </Button>
                  {!scheduleBlocked && startAvailability && !startAvailability.available ? (
                    <span className="text-xs text-slate-500" role="note">
                      {startAvailability.message}
                    </span>
                  ) : null}
                </div>
              ) : null}
              {canManage && selected.status === "IN_PROGRESS" ? (
                <Button onClick={() => void runAction("COMPLETE_CONDUCT")} disabled={busy}>
                  <CheckCircle2 /> Complete conduct
                </Button>
              ) : null}
              {["EVALUATION_PENDING", "RESULTS_APPROVED", "RESULTS_PUBLISHED", "CLOSED"].includes(
                selected.status,
              ) ? (
                <Button asChild variant="outline">
                  <Link to={`/examinations/events/${selected.id}/results`}>
                    <ClipboardList /> Results and approvals
                  </Link>
                </Button>
              ) : null}
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 p-3 text-sm text-slate-700">
            <div className="min-w-0">
              <p className="font-semibold text-slate-900">
                {selected.papers.length} scheduled papers
              </p>
              <p className="mt-1 text-xs">
                {selected.attendanceFrom && selected.attendanceTo
                  ? "Teaching attendance · " +
                    formatExamDateRange(selected.attendanceFrom, selected.attendanceTo)
                  : "No teaching attendance period selected"}
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                const el = document.getElementById("exam-papers");
                el?.focus();
                el?.scrollIntoView({ block: "start" });
              }}
            >
              Go to papers
              <ArrowRight />
            </Button>
          </div>
          {issues.length ? (
            <div
              id="examination-schedule-issues"
              className="rounded-xl border border-amber-200 bg-amber-50 p-3"
            >
              <h3 className="flex items-center gap-2 text-sm font-semibold text-amber-900">
                <CircleAlert size={16} className="shrink-0" /> Schedule needs attention
              </h3>
              {["VALIDATED", "PUBLISHED"].includes(selected.status) ? (
                <p className="mt-1 text-sm text-amber-900">
                  {selected.status === "PUBLISHED"
                    ? "Resolve the schedule issues before starting the examination."
                    : "Resolve the schedule issues before publishing the timetable."}
                </p>
              ) : null}
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-amber-900">
                {issues.map((issue, index) => {
                  const paper = issue.paperId
                    ? selected.papers.find((item) => item.id === issue.paperId)
                    : null;
                  const group = [paper?.subjectName, paper?.className, paper?.sectionName]
                    .filter(Boolean)
                    .join(" · ");
                  return (
                    <li key={issue.code + "-" + index}>
                      {group ? <strong>{group} — </strong> : null}
                      {group ? issue.message.replace(/^Paper \d+: add /, "Add ") : issue.message}
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : (
            <p className="flex items-center gap-2 text-sm text-emerald-700">
              <Check size={16} /> No paper schedule conflicts found.
            </p>
          )}
          <div className="space-y-3 border-t border-slate-100 pt-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <ClipboardList size={16} /> Candidate roster
                </h3>
                {rosterWorkspace?.roster ? (
                  <>
                    <p className="mt-1 text-xs text-slate-500">
                      {rosterWorkspace.roster.candidateCount} active candidates · version{" "}
                      {rosterWorkspace.roster.version} · frozen{" "}
                      {formatExamDate(rosterWorkspace.roster.frozenAt.slice(0, 10))}
                    </p>
                    {rosterLoading ? (
                      <p role="status" className="mt-1 text-xs text-slate-500">
                        Refreshing the candidate roster…
                      </p>
                    ) : null}
                    {rosterError ? (
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-rose-700">
                        <span role="alert">
                          Could not confirm the current roster. Retry before publishing.
                        </span>
                        <Button variant="outline" size="sm" onClick={() => void loadRoster()}>
                          <RefreshCw /> Retry
                        </Button>
                      </div>
                    ) : null}
                  </>
                ) : rosterLoading ? (
                  <p role="status" className="mt-1 text-xs text-slate-500">
                    Loading the candidate roster snapshot…
                  </p>
                ) : rosterError ? (
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-rose-700">
                    <span role="alert">
                      Could not confirm the candidate roster. Retry before freezing or publishing.
                    </span>
                    <Button variant="outline" size="sm" onClick={() => void loadRoster()}>
                      <RefreshCw /> Retry
                    </Button>
                  </div>
                ) : (
                  <p className="mt-1 text-xs text-slate-500">
                    Not frozen. Publishing is blocked until the active-enrolment snapshot is
                    confirmed.
                  </p>
                )}
              </div>
              {canManage &&
              rosterWorkspace?.roster &&
              ["VALIDATED", "PUBLISHED"].includes(selected.status) ? (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setAmendReason("");
                    setAddCandidateOpen(true);
                  }}
                  disabled={busy}
                >
                  <Plus /> Add candidate
                </Button>
              ) : null}
            </div>
            {rosterWorkspace?.roster ? (
              <>
                <div className="flex flex-wrap gap-2">
                  <Input
                    aria-label="Search candidates"
                    className="min-w-56 flex-1"
                    placeholder="Search name, register number, or roll number"
                    value={rosterSearch}
                    onChange={(event) => {
                      setRosterSearch(event.target.value);
                      setRosterPage(1);
                    }}
                  />
                  <ExaminationSelect
                    aria-label="Candidate status"
                    className="min-w-48"
                    compact
                    icon={<UsersRound size={15} />}
                    menuLabel="Candidate roster"
                    value={rosterStatus}
                    onValueChange={(value) => {
                      setRosterStatus(value as typeof rosterStatus);
                      setRosterPage(1);
                    }}
                    options={[
                      { value: "ACTIVE", label: "Active candidates" },
                      { value: "WITHDRAWN", label: "Withdrawn candidates" },
                      { value: "ALL", label: "All candidates" },
                    ]}
                  />
                </div>
                {rosterWorkspace.candidates.items.length ? (
                  <div className="overflow-x-auto rounded-lg border border-slate-200">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Candidate</TableHead>
                          <TableHead>Class / section</TableHead>
                          <TableHead>Roll no.</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead className="text-right">Action</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {rosterWorkspace.candidates.items.map((candidate) => (
                          <TableRow key={candidate.id}>
                            <TableCell className="font-medium">
                              {candidate.studentName}
                              <div className="text-xs text-slate-500">
                                {candidate.registrationNumber}
                              </div>
                            </TableCell>
                            <TableCell>
                              {classMap.get(candidate.classId)?.name ?? "Class"}
                              {candidate.sectionId
                                ? ` · ${sectionMap.get(candidate.sectionId)?.name ?? "Section"}`
                                : ""}
                            </TableCell>
                            <TableCell>{candidate.rollNumber || "—"}</TableCell>
                            <TableCell>
                              <Badge
                                variant={candidate.status === "ACTIVE" ? "success" : "secondary"}
                              >
                                {candidate.status === "ACTIVE" ? "Active" : "Withdrawn"}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-right">
                              {canManage &&
                              candidate.status === "ACTIVE" &&
                              ["VALIDATED", "PUBLISHED"].includes(selected.status) ? (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => {
                                    setCandidateToWithdraw(candidate);
                                    setAmendReason("");
                                  }}
                                  disabled={busy}
                                >
                                  Withdraw
                                </Button>
                              ) : null}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                    <ServerPagination
                      page={rosterWorkspace.candidates.page}
                      pageSize={rosterWorkspace.candidates.pageSize}
                      total={rosterWorkspace.candidates.total}
                      onPageChange={setRosterPage}
                      onPageSizeChange={(size) => {
                        setRosterPageSize(size);
                        setRosterPage(1);
                      }}
                    />
                  </div>
                ) : (
                  <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-500">
                    No active candidates match this search.
                  </p>
                )}
              </>
            ) : null}
          </div>
          <div>
            <h3
              id="exam-papers"
              tabIndex={-1}
              className="mb-2 flex scroll-mt-6 items-center gap-2 text-sm font-semibold text-slate-900"
            >
              <ClipboardList size={16} /> Papers and sessions ({selected.papers.length})
            </h3>
            {selected.papers.length ? (
              <div className="overflow-x-auto rounded-lg border border-slate-200">
                <Table className="min-w-[900px]">
                  <TableHeader>
                    <TableRow>
                      <TableHead>Subject</TableHead>
                      <TableHead>Class / section</TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead>Start</TableHead>
                      <TableHead>Duration</TableHead>
                      <TableHead>Marks</TableHead>
                      <TableHead>Staff and logistics</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {selected.papers.map((paper) => (
                      <TableRow key={paper.id}>
                        <TableCell className="font-medium">
                          {paper.subjectName ??
                            offeringMap.get(paper.subjectOfferingId)?.subjectName ??
                            "Subject offering"}
                          {paper.schemeComponentId && (
                            <span className="block text-xs font-normal text-slate-500">
                              {
                                schemes
                                  .find((s) => s.id === selected.examinationSchemeId)
                                  ?.components.find((c) => c.id === paper.schemeComponentId)?.name
                              }
                            </span>
                          )}
                        </TableCell>
                        <TableCell>
                          {offeringScope(paper, offeringMap, sectionMap, classMap)}
                        </TableCell>
                        <TableCell className="whitespace-nowrap">
                          {formatExamDate(paper.examDate)}
                        </TableCell>
                        <TableCell className="whitespace-nowrap">
                          {formatTime(paper.startTime)}
                        </TableCell>
                        <TableCell className="whitespace-nowrap">
                          {paper.durationMinutes} min
                        </TableCell>
                        <TableCell>
                          {paper.maximumMarks} max · {paper.passingMarks} pass
                        </TableCell>
                        <TableCell>
                          {selected.status === "IN_PROGRESS" ? (
                            <Button asChild size="sm" variant="outline">
                              <Link
                                to={`/examinations/events/${selected.id}/papers/${paper.id}/attendance`}
                              >
                                Record attendance
                              </Link>
                            </Button>
                          ) : ["VALIDATED", "PUBLISHED"].includes(selected.status) ? (
                            <Button asChild size="sm" variant="outline">
                              <Link
                                to={`/admin/examinations/${selected.id}/papers/${paper.id}/logistics`}
                              >
                                {selected.mode === "ON_CAMPUS" ? "Plan seating" : "Assign staff"}
                              </Link>
                            </Button>
                          ) : selected.status === "EVALUATION_PENDING" ? (
                            <Link
                              className="text-sm font-medium text-brand-700 hover:underline"
                              to={`/examinations/events/${selected.id}/papers/${paper.id}/marks`}
                            >
                              Enter and review marks
                            </Link>
                          ) : ["RESULTS_APPROVED", "RESULTS_PUBLISHED", "CLOSED"].includes(
                              selected.status,
                            ) ? (
                            <Link
                              className="text-sm font-medium text-brand-700 hover:underline"
                              to={`/examinations/events/${selected.id}/papers/${paper.id}/marks`}
                            >
                              View marks sheet
                            </Link>
                          ) : (
                            <span className="text-xs text-slate-500">Validate schedule first</span>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            ) : (
              <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-500">
                No papers added yet. Edit the draft to configure papers.
              </p>
            )}
          </div>
          {canManage && ["DRAFT", "PLANNED", "VALIDATED", "PUBLISHED"].includes(selected.status) ? (
            <div className="flex flex-wrap items-end gap-2 border-t border-slate-100 pt-3">
              <div className="min-w-60 flex-1">
                <Label htmlFor="exam-cancel-reason">Cancellation reason</Label>
                <Input
                  id="exam-cancel-reason"
                  value={cancelReason}
                  onChange={(event) => setCancelReason(event.target.value)}
                  maxLength={300}
                  placeholder="Required to cancel an examination"
                />
              </div>
              <Button
                variant="destructive"
                disabled={busy || !cancelReason.trim()}
                onClick={() => void runAction("CANCEL")}
              >
                Cancel examination
              </Button>
            </div>
          ) : null}
          <details className="border-t border-slate-100 pt-3">
            <summary className="cursor-pointer text-sm font-semibold text-slate-700">
              Change history
            </summary>
            <ol className="mt-3 space-y-2">
              {[...selected.history].reverse().map((item) => (
                <li key={`${item.version}-${item.action}`} className="text-xs text-slate-600">
                  <strong>{item.action.replaceAll("_", " ")}</strong> · version {item.version} ·{" "}
                  {formatExamDateTime(item.occurredAt)}
                  {item.reason ? ` · ${item.reason}` : ""}
                </li>
              ))}
            </ol>
          </details>
        </section>
      ) : null}

      <Modal
        open={formOpen}
        onClose={() => !busy && setFormOpen(false)}
        title={form.id ? "Edit examination draft" : "Create formal examination"}
        description="Set the examination scope and paper schedule. Saving keeps this as a draft; it does not publish a timetable."
        className="sm:max-w-4xl"
      >
        <form onSubmit={(event) => void submitForm(event)} className="space-y-5">
          {formError ? (
            <div
              role="alert"
              className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700"
            >
              {formError}
            </div>
          ) : null}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Label htmlFor="exam-name">Examination name</Label>
              <Input
                id="exam-name"
                required
                maxLength={120}
                value={form.name}
                onChange={(event) =>
                  setForm((current) => ({ ...current, name: event.target.value }))
                }
                placeholder="Example: Semester 1 Examination"
              />
            </div>
            <div>
              <Label htmlFor="exam-type">Examination authority</Label>
              <ExaminationSelect
                id="exam-type"
                className="w-full"
                icon={<Building2 size={16} />}
                menuLabel="Examination authority"
                value={form.eventType}
                onValueChange={(value) =>
                  setForm((current) => ({
                    ...current,
                    eventType: value as ExaminationEventType,
                  }))
                }
                options={eventTypes.map(([value, label]) => ({ value, label }))}
              />
            </div>
            <div>
              <Label htmlFor="exam-mode">Conduct mode</Label>
              <ExaminationSelect
                id="exam-mode"
                className="w-full"
                icon={<CalendarDays size={16} />}
                menuLabel="Conduct mode"
                value={form.mode}
                onValueChange={(value) =>
                  setForm((current) => ({
                    ...current,
                    mode: value as ExaminationMode,
                  }))
                }
                options={modes.map(([value, label]) => ({ value, label }))}
              />
            </div>
            <div className="min-w-0 sm:col-span-2">
              <Label htmlFor="exam-scheme">Result scheme</Label>
              <ExaminationSelect
                id="exam-scheme"
                className="w-full"
                icon={<BookOpen size={16} />}
                menuLabel="Result calculation scheme"
                placeholder="Choose an active result scheme"
                value={form.examinationSchemeId}
                onValueChange={(value) =>
                  setForm((current) => {
                    const selectedScheme = schemes.find((scheme) => scheme.id === value);
                    const automaticComponent =
                      selectedScheme?.components.length === 1
                        ? (selectedScheme.components[0]?.id ?? "")
                        : "";
                    return {
                      ...current,
                      examinationSchemeId: value,
                      papers: current.papers.map((paper) => ({
                        ...paper,
                        schemeComponentId: automaticComponent,
                        ...marksFor(
                          selectedScheme?.components.find((c) => c.id === automaticComponent),
                        ),
                      })),
                    };
                  })
                }
                options={[
                  { value: "", label: "Choose an active result scheme" },
                  ...schemes
                    .filter(
                      (scheme) =>
                        !scheme.programId ||
                        (form.programIds.length === 1 && form.programIds[0] === scheme.programId),
                    )
                    .map((scheme) => ({
                      value: scheme.id,
                      label: `${scheme.name}${scheme.programId ? ` · ${programMap.get(scheme.programId)?.name ?? "Programme"}` : " · Campus default"}`,
                    })),
                ]}
              />
              <p className="mt-1 text-xs text-slate-500">
                An active scheme is required before validating or publishing.{" "}
                <Link
                  className="font-medium text-brand-700 underline"
                  to="/admin/examinations/schemes"
                >
                  Configure a scheme
                </Link>
              </p>
            </div>
            <div>
              <Label htmlFor="exam-start">First examination date</Label>
              <Input
                id="exam-start"
                type="date"
                required
                value={form.startDate}
                onChange={(event) =>
                  setForm((current) => ({ ...current, startDate: event.target.value }))
                }
              />
            </div>
            <div>
              <Label htmlFor="exam-end">Last examination date</Label>
              <Input
                id="exam-end"
                type="date"
                required
                min={form.startDate || undefined}
                value={form.endDate}
                onChange={(event) =>
                  setForm((current) => ({ ...current, endDate: event.target.value }))
                }
              />
            </div>
          </div>
          <fieldset className="rounded-xl border border-slate-200 p-3">
            <legend className="px-1 text-sm font-semibold text-slate-800">
              Teaching attendance (optional)
            </legend>
            <p className="text-xs leading-5 text-slate-600">
              Choose the teaching period for the marksheet. Only submitted classes count. Exam-day
              attendance is recorded separately.
            </p>
            <div className="mt-2 grid gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="taught-from">First teaching day</Label>
                <Input
                  id="taught-from"
                  type="date"
                  required={!!form.attendanceTo}
                  max={form.attendanceTo || undefined}
                  value={form.attendanceFrom}
                  onChange={(ev) =>
                    setForm((previous) => ({ ...previous, attendanceFrom: ev.target.value }))
                  }
                />
              </div>
              <div>
                <Label htmlFor="taught-to">Last teaching day</Label>
                <Input
                  id="taught-to"
                  type="date"
                  required={!!form.attendanceFrom}
                  min={form.attendanceFrom || undefined}
                  value={form.attendanceTo}
                  onChange={(ev) =>
                    setForm((previous) => ({ ...previous, attendanceTo: ev.target.value }))
                  }
                />
              </div>
            </div>
          </fieldset>
          <fieldset className="space-y-3 rounded-xl border border-slate-200 p-3">
            <legend className="px-1 text-sm font-semibold text-slate-800">
              Programmes and classes
            </legend>
            {programs.length ? (
              <div className="grid gap-2 sm:grid-cols-2">
                {programs.map((program) => (
                  <label
                    key={program.id}
                    className="flex items-start gap-2 rounded-lg bg-slate-50 p-2 text-sm"
                  >
                    <input
                      type="checkbox"
                      checked={form.programIds.includes(program.id)}
                      onChange={() => toggleProgram(program.id)}
                    />
                    <span>
                      <span className="font-medium">{program.name}</span>
                      <span className="block text-xs text-slate-500">{program.code}</span>
                    </span>
                  </label>
                ))}
              </div>
            ) : (
              <p className="text-sm text-amber-700">No active programme exists at this campus.</p>
            )}
            {filteredClasses.length ? (
              <div className="grid gap-2 border-t border-slate-100 pt-3 sm:grid-cols-2">
                {filteredClasses.map((item) => (
                  <label key={item.id} className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={form.classIds.includes(item.id)}
                      onChange={() => toggleClass(item.id)}
                    />
                    <span>{item.name}</span>
                  </label>
                ))}
              </div>
            ) : (
              <p className="border-t border-slate-100 pt-3 text-xs text-slate-500">
                Choose programme(s) to narrow the class selection. At least one programme or class
                is required.
              </p>
            )}
          </fieldset>

          <fieldset className="space-y-3 rounded-xl border border-slate-200 p-3">
            <legend className="px-1 text-sm font-semibold text-slate-800">Paper schedule</legend>
            {!form.classIds.length ? (
              <p className="text-sm text-slate-500">
                Select class(es) to show their active subject offerings.
              </p>
            ) : null}
            {form.papers.map((paper, index) => (
              <div key={paper.id} className="grid gap-3 rounded-lg bg-slate-50 p-3 sm:grid-cols-12">
                <div className="min-w-0 sm:col-span-6">
                  <Label htmlFor={`paper-subject-${index}`}>Subject paper</Label>
                  <ExaminationSelect
                    id={`paper-subject-${index}`}
                    required
                    className="w-full"
                    icon={<BookOpen size={16} />}
                    menuLabel="Available subject papers"
                    placeholder="Select subject offering"
                    value={paper.subjectOfferingId}
                    onValueChange={(value) => updatePaper(index, "subjectOfferingId", value)}
                    options={[
                      { value: "", label: "Select subject offering" },
                      ...usableOfferings.map((offering) => ({
                        value: offering.id,
                        label: offeringLabel(offering),
                      })),
                    ]}
                  />
                </div>
                <div className="min-w-0 sm:col-span-6">
                  <Label htmlFor={`paper-component-${index}`}>Result component</Label>
                  <ExaminationSelect
                    key={form.examinationSchemeId || "unassigned"}
                    id={`paper-component-${index}`}
                    required={Boolean(selectedFormScheme?.components.length)}
                    disabled={!selectedFormScheme?.components.length}
                    className="w-full"
                    icon={<ClipboardList size={16} />}
                    menuLabel="Result scheme component"
                    placeholder="Choose component"
                    value={paper.schemeComponentId}
                    onValueChange={(value) => {
                      if (value || (selectedFormScheme?.components.length ?? 0) > 1)
                        updatePaper(index, "schemeComponentId", value);
                    }}
                    options={[
                      ...(selectedFormScheme?.components ?? []).map((component) => ({
                        value: component.id,
                        disabled:
                          !!paper.subjectOfferingId &&
                          form.papers.some(
                            (other, n) =>
                              n !== index &&
                              paper.subjectOfferingId === other.subjectOfferingId &&
                              component.id === other.schemeComponentId,
                          ),
                        label: `${component.name} · ${component.maximumMarks} marks`,
                      })),
                    ]}
                  />
                  <p className="mt-1 text-xs text-slate-500">
                    Select a component to fill in its marks.
                  </p>
                </div>
                <div className="min-w-0 sm:col-span-3">
                  <Label htmlFor={`paper-date-${index}`}>Date</Label>
                  <Input
                    id={`paper-date-${index}`}
                    type="date"
                    required
                    min={form.startDate || undefined}
                    max={form.endDate || undefined}
                    value={paper.examDate}
                    onChange={(event) => updatePaper(index, "examDate", event.target.value)}
                  />
                </div>
                <div className="min-w-0 sm:col-span-3">
                  <Label htmlFor={`paper-start-${index}`}>Start time</Label>
                  <Input
                    id={`paper-start-${index}`}
                    type="time"
                    required
                    value={paper.startTime}
                    onChange={(event) => updatePaper(index, "startTime", event.target.value)}
                  />
                </div>
                <div className="min-w-0 sm:col-span-2">
                  <Label htmlFor={`paper-duration-${index}`}>Minutes</Label>
                  <Input
                    id={`paper-duration-${index}`}
                    type="number"
                    required
                    min={1}
                    max={1440}
                    value={paper.durationMinutes}
                    onChange={(event) => updatePaper(index, "durationMinutes", event.target.value)}
                  />
                </div>
                <div className="min-w-0 sm:col-span-2">
                  <Label htmlFor={`paper-max-${index}`}>Maximum marks</Label>
                  <Input
                    id={`paper-max-${index}`}
                    type="number"
                    required
                    min={1}
                    step="0.01"
                    value={paper.maximumMarks}
                    onChange={(event) => updatePaper(index, "maximumMarks", event.target.value)}
                  />
                </div>
                <div className="min-w-0 sm:col-span-2">
                  <Label htmlFor={`paper-pass-${index}`}>Passing marks</Label>
                  <Input
                    id={`paper-pass-${index}`}
                    type="number"
                    required
                    min={0}
                    step="0.01"
                    value={paper.passingMarks}
                    onChange={(event) => updatePaper(index, "passingMarks", event.target.value)}
                  />
                </div>
                <div className="flex items-end justify-end sm:col-span-12">
                  <Button
                    type="button"
                    variant="ghost"
                    disabled={form.papers.length === 1}
                    onClick={() =>
                      setForm((current) => ({
                        ...current,
                        papers: current.papers.filter((_, paperIndex) => paperIndex !== index),
                      }))
                    }
                  >
                    <Trash2 /> Remove paper
                  </Button>
                </div>
              </div>
            ))}
            <Button
              type="button"
              variant="outline"
              onClick={() =>
                setForm((current) => ({
                  ...current,
                  papers: [
                    ...current.papers,
                    {
                      ...emptyPaper(),
                      examDate: current.startDate,
                      ...(selectedFormScheme?.components.length === 1
                        ? {
                            schemeComponentId: selectedFormScheme.components[0]!.id,
                            ...marksFor(selectedFormScheme.components[0]),
                          }
                        : {}),
                    },
                  ],
                }))
              }
            >
              <Plus /> Add paper
            </Button>
            {requiredPapers.length > 0 && (
              <div className="rounded-lg bg-amber-50 p-3 text-sm text-amber-950">
                <strong>Required components still to schedule</strong>
                {requiredPapers.map(({ offering, component }) => (
                  <div
                    className="mt-2 flex flex-wrap items-center justify-between gap-2"
                    key={offering.id + component.id}
                  >
                    <span>
                      {offeringLabel(offering)} · {component.name}
                    </span>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        setForm((current) => {
                          const index = current.papers.findIndex(
                            (p) => p.subjectOfferingId === offering.id && !p.schemeComponentId,
                          );
                          const next = {
                            subjectOfferingId: offering.id,
                            schemeComponentId: component.id,
                            ...marksFor(component),
                          };
                          return {
                            ...current,
                            papers:
                              index >= 0
                                ? current.papers.map((p, i) =>
                                    i === index ? { ...p, ...next } : p,
                                  )
                                : [
                                    ...current.papers,
                                    { ...emptyPaper(), examDate: current.startDate, ...next },
                                  ],
                          };
                        })
                      }
                    >
                      <Plus />
                      Add {component.name}
                    </Button>
                  </div>
                ))}
              </div>
            )}
            {!usableOfferings.length && form.classIds.length ? (
              <p className="text-xs text-amber-700">
                No active subject offerings are mapped to the selected classes for this academic
                year. Complete academic subject mapping before adding papers.
              </p>
            ) : null}
          </fieldset>
          <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => setFormOpen(false)}
              disabled={busy}
            >
              Close
            </Button>
            <Button type="submit" disabled={busy || !canManage}>
              {busy ? "Saving…" : "Save draft"}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={addCandidateOpen}
        onClose={() => !busy && setAddCandidateOpen(false)}
        title="Add candidate to frozen roster"
        description="Choose an active student within this examination scope. The reason and change are recorded in the roster history."
      >
        <div className="space-y-4">
          <div className="flex gap-2">
            <Input
              aria-label="Find active student"
              placeholder="Student name, admission or registration number"
              value={candidateSearch}
              onChange={(event) => setCandidateSearch(event.target.value)}
            />
            <Button
              type="button"
              variant="outline"
              onClick={() => void searchCandidates()}
              disabled={candidateSearchBusy || !candidateSearch.trim()}
            >
              {candidateSearchBusy ? "Searching…" : "Search"}
            </Button>
          </div>
          {candidateResults.length ? (
            <div className="max-h-52 space-y-1 overflow-y-auto rounded-lg border border-slate-200 p-2">
              {candidateResults.map((student) => {
                const enrollment = student.enrollment;
                const scope = [
                  classMap.get(enrollment.classId)?.name,
                  enrollment.sectionId ? sectionMap.get(enrollment.sectionId)?.name : undefined,
                ]
                  .filter(Boolean)
                  .join(" · ");
                return (
                  <label
                    key={student.id}
                    className={`flex cursor-pointer items-center gap-3 rounded-md p-2 text-sm ${candidateStudentId === student.id ? "bg-blue-50" : "hover:bg-slate-50"}`}
                  >
                    <input
                      type="radio"
                      name="exam-candidate"
                      checked={candidateStudentId === student.id}
                      onChange={() => setCandidateStudentId(student.id)}
                    />
                    <span>
                      <strong>{student.name}</strong>
                      <span className="ml-2 text-xs text-slate-500">
                        {student.enrollment.rollNumber
                          ? `Roll ${student.enrollment.rollNumber} · `
                          : ""}
                        {scope || "Class not set"}
                      </span>
                    </span>
                  </label>
                );
              })}
            </div>
          ) : null}
          <div>
            <Label htmlFor="candidate-amend-reason">Reason for roster amendment</Label>
            <Input
              id="candidate-amend-reason"
              required
              maxLength={300}
              value={amendReason}
              onChange={(event) => setAmendReason(event.target.value)}
              placeholder="Explain why this candidate is being added"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setAddCandidateOpen(false)}
              disabled={busy}
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={() => void submitRosterAmendment("ADD")}
              disabled={busy || !candidateStudentId || !amendReason.trim()}
            >
              {busy ? "Adding…" : "Add candidate"}
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        open={Boolean(candidateToWithdraw)}
        onClose={() => !busy && setCandidateToWithdraw(null)}
        title="Withdraw examination candidate"
        {...(candidateToWithdraw
          ? {
              description: `${candidateToWithdraw.studentName} will be retained in the roster audit as withdrawn.`,
            }
          : {})}
      >
        <div className="space-y-4">
          <div>
            <Label htmlFor="candidate-withdraw-reason">Reason for withdrawal</Label>
            <Input
              id="candidate-withdraw-reason"
              required
              maxLength={300}
              value={amendReason}
              onChange={(event) => setAmendReason(event.target.value)}
              placeholder="Explain why this candidate is being withdrawn"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setCandidateToWithdraw(null)} disabled={busy}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => void submitRosterAmendment("WITHDRAW")}
              disabled={busy || !amendReason.trim()}
            >
              {busy ? "Withdrawing…" : "Withdraw candidate"}
            </Button>
          </div>
        </div>
      </Modal>
    </section>
  );
}

function eventTypeLabel(value: ExaminationEventType) {
  return eventTypes.find(([key]) => key === value)?.[1] ?? "Formal examination";
}
function modeLabel(value: ExaminationMode) {
  return modes.find(([key]) => key === value)?.[1] ?? value;
}
function programNames(
  programIds: string[],
  programs: Map<string, Program>,
  classIds: string[],
  classes: Map<string, AcademicClass>,
) {
  const names = [
    ...new Set(
      [
        ...programIds.map((id) => programs.get(id)?.name),
        ...classIds.map((id) => classes.get(id)?.name),
      ].filter(Boolean),
    ),
  ];
  return names.length ? names.join(" · ") : "Programme/class details";
}
function offeringScope(
  paper: ExaminationPaper,
  offerings: Map<string, OfferingOption>,
  sections: Map<string, Section>,
  classes: Map<string, AcademicClass>,
) {
  const offering = offerings.get(paper.subjectOfferingId);
  const section = offering?.sectionId ? sections.get(offering.sectionId) : undefined;
  const classId = section?.classId ?? offering?.classId;
  const className = classId ? classes.get(classId)?.name : undefined;
  return [className, section?.name].filter(Boolean).join(" · ") || "—";
}
function formatTime(value: string) {
  const [hourValue, minuteValue] = value.split(":").map(Number);
  if (!Number.isFinite(hourValue) || !Number.isFinite(minuteValue)) return value;
  return new Date(2000, 0, 1, hourValue, minuteValue).toLocaleTimeString("en-IN", {
    hour: "numeric",
    minute: "2-digit",
  });
}
