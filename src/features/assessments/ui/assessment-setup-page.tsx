import { CalendarClock, CheckCircle2, Edit3, LockKeyhole, Plus, Trash2 } from "lucide-react";
import {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { listClasses, listSections } from "../../academic-structure/api/academic-structure.api";
import type {
  AcademicClass,
  Section,
} from "../../academic-structure/model/academic-structure.types";
import {
  listSubjectBatches,
  listSubjectOfferings,
  listSubjectPlans,
} from "../../academic-planning/api/academic-planning.api";
import type {
  SubjectBatch,
  SubjectOffering,
  SubjectPlan,
} from "../../academic-planning/model/academic-planning.types";
import { useSelectedAcademicYear } from "../../tenant-settings/model/selected-academic-year-provider";
import { useSelectedCampus } from "../../tenant-settings/model/selected-campus-provider";
import { Badge } from "../../../shared/ui/badge";
import { Button } from "../../../shared/ui/button";
import { Input } from "../../../shared/ui/input";
import { Label } from "../../../shared/ui/label";
import { Modal } from "../../../shared/ui/modal";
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
  deleteAssessmentDefinition,
  listAssessmentDefinitionPage,
  saveAssessmentDefinition,
  setAssessmentDefinitionStatus,
} from "../api/assessments.api";
import type {
  AssessmentDefinition,
  AssessmentDeliveryMode,
  AssessmentGradeBand,
  AssessmentRubricCriterion,
  AssessmentKind,
  AssessmentScoringMode,
  SaveAssessmentDefinitionInput,
} from "../model/assessment.types";

interface AssessmentForm {
  id?: string;
  expectedVersion?: number;
  classId: string;
  subjectOfferingId: string;
  name: string;
  assessmentKind: AssessmentKind;
  assessmentDate: string;
  attendanceWindowStart: string;
  attendanceWindowEnd: string;
  maximumMarks: string;
  passMarks: string;
  weightage: string;
  decimalPlaces: string;
  deliveryMode: AssessmentDeliveryMode;
  scoringMode: AssessmentScoringMode;
  commentsEnabled: boolean;
  moderationRequired: boolean;
  gradeScale: AssessmentGradeBand[];
  rubricCriteria: AssessmentRubricCriterion[];
  sequence: string;
}

const percentageBands = (
  rows: Array<[string, string, number, number, number?]>,
): AssessmentGradeBand[] =>
  rows.map(([code, label, minimumPercentage, maximumPercentage, gradePoint]) => ({
    code,
    label,
    minimumPercentage,
    maximumPercentage,
    ...(gradePoint !== undefined ? { gradePoint } : {}),
  }));

const gradingPresets = {
  SCHOOL: {
    passPercentage: 35,
    decimalPlaces: "0",
    gradeScale: percentageBands([
      ["A1", "Outstanding", 91, 100],
      ["A2", "Excellent", 81, 90.99],
      ["B1", "Very good", 71, 80.99],
      ["B2", "Good", 61, 70.99],
      ["C1", "Satisfactory", 51, 60.99],
      ["C2", "Developing", 41, 50.99],
      ["D", "Basic", 35, 40.99],
      ["E", "Needs improvement", 0, 34.99],
    ]),
  },
  PU: {
    passPercentage: 35,
    decimalPlaces: "0",
    gradeScale: percentageBands([
      ["DIST", "Distinction", 85, 100],
      ["I", "First class", 60, 84.99],
      ["II", "Second class", 50, 59.99],
      ["PASS", "Pass", 35, 49.99],
      ["FAIL", "Not passed", 0, 34.99],
    ]),
  },
  DEGREE: {
    passPercentage: 40,
    decimalPlaces: "1",
    gradeScale: percentageBands([
      ["O", "Outstanding", 90, 100, 10],
      ["A+", "Excellent", 80, 89.99, 9],
      ["A", "Very good", 70, 79.99, 8],
      ["B+", "Good", 60, 69.99, 7],
      ["B", "Above average", 55, 59.99, 6],
      ["C", "Average", 50, 54.99, 5],
      ["P", "Pass", 40, 49.99, 4],
      ["F", "Fail", 0, 39.99, 0],
    ]),
  },
};

const emptyForm = (): AssessmentForm => ({
  classId: "",
  subjectOfferingId: "",
  name: "",
  assessmentKind: "INSTITUTION_TEST",
  assessmentDate: "",
  attendanceWindowStart: "",
  attendanceWindowEnd: "",
  maximumMarks: "",
  passMarks: "",
  weightage: "100",
  decimalPlaces: "0",
  deliveryMode: "OFFLINE",
  scoringMode: "MARKS",
  commentsEnabled: true,
  moderationRequired: true,
  gradeScale: [],
  rubricCriteria: [],
  sequence: "",
});

const pageSize = 25;
const assessmentFilterStorageKey = "assessment-setup:filters";
const storedAssessmentFilters = () => {
  try {
    return JSON.parse(localStorage.getItem(assessmentFilterStorageKey) ?? "{}") as Record<
      string,
      string
    >;
  } catch {
    return {};
  }
};

export function AssessmentSetupPage() {
  const { selectedCampus, loading: campusLoading } = useSelectedCampus();
  const { selectedAcademicYear, loading: yearLoading } = useSelectedAcademicYear();
  const [items, setItems] = useState<AssessmentDefinition[]>([]);
  const [classes, setClasses] = useState<AcademicClass[]>([]);
  const [subjectOfferings, setSubjectOfferings] = useState<SubjectOffering[]>([]);
  const [subjectPlans, setSubjectPlans] = useState<SubjectPlan[]>([]);
  const [subjectBatches, setSubjectBatches] = useState<SubjectBatch[]>([]);
  const [sections, setSections] = useState<Section[]>([]);
  const [scopeLoading, setScopeLoading] = useState(false);
  const [scopeError, setScopeError] = useState<string | null>(null);
  const [initialFilters] = useState(storedAssessmentFilters);
  const [status, setStatus] = useState<"ALL" | AssessmentDefinition["status"]>(() =>
    ["DRAFT", "OPEN", "CLOSED"].includes(initialFilters.status ?? "")
      ? (initialFilters.status as AssessmentDefinition["status"])
      : "ALL",
  );
  const [classFilter, setClassFilter] = useState(initialFilters.classId ?? "");
  const [kindFilter, setKindFilter] = useState<"ALL" | AssessmentKind>(() =>
    initialFilters.assessmentKind === "EXAMINATION" ||
    initialFilters.assessmentKind === "INSTITUTION_TEST"
      ? initialFilters.assessmentKind
      : "ALL",
  );
  const [deliveryFilter, setDeliveryFilter] = useState<"ALL" | AssessmentDeliveryMode>(() =>
    ["ONLINE", "OFFLINE", "EXTERNAL"].includes(initialFilters.deliveryMode ?? "")
      ? (initialFilters.deliveryMode as AssessmentDeliveryMode)
      : "ALL",
  );
  const [dateFrom, setDateFrom] = useState(initialFilters.dateFrom ?? "");
  const [dateTo, setDateTo] = useState(initialFilters.dateTo ?? "");
  const [search, setSearch] = useState(initialFilters.search ?? "");
  const deferredSearch = useDeferredValue(search.trim());
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [form, setForm] = useState<AssessmentForm>(emptyForm);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [initialized, setInitialized] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const loadRequest = useRef(0);
  const scopeRequest = useRef(0);

  const load = useCallback(async () => {
    const requestId = ++loadRequest.current;
    if (!selectedCampus || !selectedAcademicYear) {
      setItems([]);
      setClasses([]);
      setLoading(false);
      setInitialized(true);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [definitionPage, classRows] = await Promise.all([
        listAssessmentDefinitionPage({
          academicYearId: selectedAcademicYear.id,
          campusId: selectedCampus.id,
          ...(classFilter ? { classId: classFilter } : {}),
          ...(status !== "ALL" ? { status } : {}),
          ...(kindFilter !== "ALL" ? { assessmentKind: kindFilter } : {}),
          ...(deliveryFilter !== "ALL" ? { deliveryMode: deliveryFilter } : {}),
          ...(dateFrom ? { dateFrom } : {}),
          ...(dateTo ? { dateTo } : {}),
          ...(deferredSearch ? { search: deferredSearch } : {}),
          page,
          pageSize,
        }),
        listClasses(selectedCampus.id),
      ]);
      if (requestId === loadRequest.current) {
        setItems(definitionPage.items);
        setTotal(definitionPage.total);
        setTotalPages(definitionPage.totalPages);
        setClasses(classRows.filter((item) => item.status === "ACTIVE"));
      }
    } catch (value) {
      if (requestId === loadRequest.current) {
        setError(value instanceof Error ? value.message : "Unable to load tests and exams");
      }
    } finally {
      if (requestId === loadRequest.current) {
        setLoading(false);
        setInitialized(true);
      }
    }
  }, [
    classFilter,
    dateFrom,
    dateTo,
    deferredSearch,
    deliveryFilter,
    kindFilter,
    page,
    selectedAcademicYear,
    selectedCampus,
    status,
  ]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (
      !open ||
      form.assessmentKind !== "INSTITUTION_TEST" ||
      !selectedCampus ||
      !selectedAcademicYear
    )
      return;
    const requestId = ++scopeRequest.current;
    setScopeLoading(true);
    setScopeError(null);
    void Promise.all([
      listSubjectOfferings({
        campusId: selectedCampus.id,
        academicYearId: selectedAcademicYear.id,
        status: "ACTIVE",
      }),
      listSubjectPlans({
        campusId: selectedCampus.id,
        academicYearId: selectedAcademicYear.id,
        status: "ACTIVE",
      }),
      listSubjectBatches({
        campusId: selectedCampus.id,
        academicYearId: selectedAcademicYear.id,
        status: "ACTIVE",
      }),
      listSections(selectedCampus.id),
    ])
      .then(([offerings, plans, batches, sectionRows]) => {
        if (requestId !== scopeRequest.current) return;
        setSubjectOfferings(offerings.filter((item) => item.status === "ACTIVE"));
        setSubjectPlans(plans.filter((item) => item.status === "ACTIVE"));
        setSubjectBatches(batches.filter((item) => item.status === "ACTIVE"));
        setSections(sectionRows.filter((item) => item.status === "ACTIVE"));
      })
      .catch((value: unknown) => {
        if (requestId === scopeRequest.current) {
          setScopeError(value instanceof Error ? value.message : "Unable to load class subjects");
        }
      })
      .finally(() => {
        if (requestId === scopeRequest.current) setScopeLoading(false);
      });
    return () => {
      scopeRequest.current += 1;
    };
  }, [form.assessmentKind, open, selectedAcademicYear, selectedCampus]);

  useEffect(() => {
    localStorage.setItem(
      assessmentFilterStorageKey,
      JSON.stringify({
        search,
        classId: classFilter,
        status,
        assessmentKind: kindFilter,
        deliveryMode: deliveryFilter,
        dateFrom,
        dateTo,
      }),
    );
  }, [classFilter, dateFrom, dateTo, deliveryFilter, kindFilter, search, status]);

  const classNames = useMemo(() => new Map(classes.map((item) => [item.id, item.name])), [classes]);
  const subjectOfferingOptions = useMemo(() => {
    if (!form.classId) return [];
    const planById = new Map(subjectPlans.map((item) => [item.id, item]));
    const sectionById = new Map(sections.map((item) => [item.id, item]));
    const batchById = new Map(subjectBatches.map((item) => [item.id, item]));
    const matching = subjectOfferings
      .filter((offering) => {
        const plan = planById.get(offering.subjectPlanId);
        if (!plan || plan.academicLevelId !== form.classId) return false;
        if (offering.sectionId) {
          return sectionById.get(offering.sectionId)?.classId === form.classId;
        }
        if (offering.subjectBatchId) {
          return batchById.get(offering.subjectBatchId)?.academicLevelId === form.classId;
        }
        return true;
      })
      .map((offering) => {
        const sectionName = offering.sectionId
          ? sectionById.get(offering.sectionId)?.name
          : undefined;
        const batchName = offering.subjectBatchId
          ? batchById.get(offering.subjectBatchId)?.name
          : undefined;
        return {
          offering,
          label: [offering.subjectName, sectionName ?? batchName ?? "Course level"]
            .filter(Boolean)
            .join(" · "),
        };
      })
      .sort((left, right) => left.label.localeCompare(right.label));
    const labelCounts = new Map<string, number>();
    matching.forEach(({ label }) => labelCounts.set(label, (labelCounts.get(label) ?? 0) + 1));
    const labelIndices = new Map<string, number>();
    return matching.map(({ offering, label }) => {
      const duplicate = (labelCounts.get(label) ?? 0) > 1;
      const index = (labelIndices.get(label) ?? 0) + 1;
      labelIndices.set(label, index);
      return {
        offering,
        label: duplicate ? `${label} · Offering ${index}` : label,
      };
    });
  }, [form.classId, sections, subjectBatches, subjectOfferings, subjectPlans]);
  const hasFilters = Boolean(
    search ||
      classFilter ||
      status !== "ALL" ||
      kindFilter !== "ALL" ||
      deliveryFilter !== "ALL" ||
      dateFrom ||
      dateTo,
  );
  const clearFilters = () => {
    setSearch("");
    setClassFilter("");
    setStatus("ALL");
    setKindFilter("ALL");
    setDeliveryFilter("ALL");
    setDateFrom("");
    setDateTo("");
    setPage(1);
  };
  function edit(item: AssessmentDefinition) {
    setFormError(null);
    setForm({
      id: item.id,
      expectedVersion: item.version,
      classId: item.classId ?? "",
      subjectOfferingId: item.subjectOfferingId ?? "",
      name: item.name,
      assessmentKind: item.assessmentKind,
      assessmentDate: item.assessmentDate,
      attendanceWindowStart: item.attendanceWindowStart,
      attendanceWindowEnd: item.attendanceWindowEnd,
      maximumMarks: String(item.maximumMarks),
      passMarks: String(item.passMarks),
      weightage: String(item.weightage),
      decimalPlaces: String(item.decimalPlaces),
      deliveryMode: item.deliveryMode,
      scoringMode: item.scoringMode,
      commentsEnabled: item.commentsEnabled,
      moderationRequired: item.moderationRequired,
      gradeScale: item.gradeScale.map((band) => ({ ...band })),
      rubricCriteria: item.rubricCriteria.map((criterion) => ({ ...criterion })),
      sequence: String(item.sequence),
    });
    setOpen(true);
  }

  function applyPreset(key: keyof typeof gradingPresets) {
    const preset = gradingPresets[key];
    setForm((current) => {
      const maximum = Number(current.maximumMarks || 100);
      return {
        ...current,
        passMarks: String((maximum * preset.passPercentage) / 100),
        decimalPlaces: preset.decimalPlaces,
        gradeScale: preset.gradeScale.map((band) => ({ ...band })),
      };
    });
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!selectedCampus || !selectedAcademicYear) return;
    if (form.assessmentKind === "INSTITUTION_TEST" && !form.classId) {
      setFormError("Select a class or course level for this institution test.");
      return;
    }
    if (form.assessmentKind === "INSTITUTION_TEST" && !form.subjectOfferingId) {
      setFormError("Select the subject and section or course group for this institution test.");
      return;
    }
    setBusy(true);
    setFormError(null);
    try {
      const input: SaveAssessmentDefinitionInput = {
        ...(form.id ? { id: form.id } : {}),
        ...(form.expectedVersion ? { expectedVersion: form.expectedVersion } : {}),
        campusId: selectedCampus.id,
        academicYearId: selectedAcademicYear.id,
        ...(form.classId ? { classId: form.classId } : {}),
        ...(form.subjectOfferingId ? { subjectOfferingId: form.subjectOfferingId } : {}),
        name: form.name.trim(),
        assessmentKind: form.assessmentKind,
        assessmentDate: form.assessmentDate,
        attendanceWindowStart: form.attendanceWindowStart,
        attendanceWindowEnd: form.attendanceWindowEnd,
        maximumMarks: Number(form.maximumMarks),
        passMarks: Number(form.passMarks || 0),
        weightage: Number(form.weightage || 100),
        decimalPlaces: Number(form.decimalPlaces),
        deliveryMode: form.deliveryMode,
        scoringMode: form.scoringMode,
        commentsEnabled: form.commentsEnabled,
        moderationRequired: form.moderationRequired,
        gradeScale: form.gradeScale,
        rubricCriteria: form.scoringMode === "RUBRIC" ? form.rubricCriteria : [],
        sequence: Number(form.sequence),
      };
      const saved = await saveAssessmentDefinition(input);
      setItems((current) =>
        [...current.filter((item) => item.id !== saved.id), saved].sort(
          (left, right) =>
            left.sequence - right.sequence ||
            left.assessmentDate.localeCompare(right.assessmentDate),
        ),
      );
      setClassFilter("");
      setStatus("ALL");
      setKindFilter("ALL");
      setDeliveryFilter("ALL");
      setDateFrom("");
      setDateTo("");
      setSearch(saved.name);
      setPage(1);
      setSuccess(`“${saved.name}” was saved as a draft and is shown below.`);
      setOpen(false);
      setForm(emptyForm());
      await load();
    } catch (value) {
      setFormError(value instanceof Error ? value.message : "Unable to save this test or exam");
    } finally {
      setBusy(false);
    }
  }

  async function changeStatus(item: AssessmentDefinition, nextStatus: "OPEN" | "CLOSED") {
    setBusy(true);
    setError(null);
    try {
      await setAssessmentDefinitionStatus({
        id: item.id,
        status: nextStatus,
        expectedVersion: item.version,
      });
      setSuccess(
        nextStatus === "OPEN"
          ? `“${item.name}” is open for marks entry.`
          : `“${item.name}” is closed for marks entry.`,
      );
      await load();
    } catch (value) {
      setError(value instanceof Error ? value.message : "Unable to update this test or exam");
    } finally {
      setBusy(false);
    }
  }

  async function removeDraft(item: AssessmentDefinition) {
    if (!window.confirm(`Delete the draft “${item.name}”? This cannot be undone.`)) return;
    setBusy(true);
    setError(null);
    try {
      await deleteAssessmentDefinition({ id: item.id, expectedVersion: item.version });
      setSuccess(`“${item.name}” was deleted.`);
      await load();
    } catch (value) {
      setError(value instanceof Error ? value.message : "Unable to delete this draft");
    } finally {
      setBusy(false);
    }
  }

  if (campusLoading || yearLoading || (loading && !initialized))
    return <LoadingState label="Loading tests and exams" />;
  if (!selectedCampus || !selectedAcademicYear)
    return (
      <EmptyState
        title="Select the operating context"
        description="Choose a campus and academic year before adding a test or exam."
      />
    );
  if (error && !items.length) return <ErrorState message={error} retry={() => void load()} />;

  return (
    <div className="space-y-5">
      <header className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-950">Examinations & Institution Tests</h1>
          <p className="mt-1 text-sm text-slate-500">
            Create the examination or test, confirm its class and marking rules, then release it for
            marks entry. Assignments and coursework remain in the teacher workspace.
          </p>
          <p className="mt-1 text-xs font-semibold text-slate-600">
            {selectedCampus.name} · {selectedAcademicYear.name}
          </p>
        </div>
        <Button
          onClick={() => {
            setForm({ ...emptyForm(), sequence: String(total + 1) });
            setFormError(null);
            setOpen(true);
          }}
        >
          <Plus />
          Create examination or test
        </Button>
      </header>

      <section className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Draft setup</p>
          <strong className="mt-2 block text-2xl text-slate-950">
            {items.filter((item) => item.status === "DRAFT").length}
          </strong>
          <p className="mt-1 text-xs text-slate-500">Can still be edited</p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
            Marks entry open
          </p>
          <strong className="mt-2 block text-2xl text-slate-950">
            {items.filter((item) => item.status === "OPEN").length}
          </strong>
          <p className="mt-1 text-xs text-slate-500">Teachers can enter assigned marks</p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
            Marks entry closed
          </p>
          <strong className="mt-2 block text-2xl text-slate-950">
            {items.filter((item) => item.status === "CLOSED").length}
          </strong>
          <p className="mt-1 text-xs text-slate-500">No further marks can be entered</p>
        </div>
      </section>

      {error ? (
        <div
          role="alert"
          className="rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700"
        >
          {error}
        </div>
      ) : null}

      {success ? (
        <div
          role="status"
          className="flex flex-col gap-3 rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800 sm:flex-row sm:items-center sm:justify-between"
        >
          <span>{success}</span>
          {search ? (
            <Button size="sm" variant="outline" onClick={() => setSearch("")}>
              Show all tests and exams
            </Button>
          ) : null}
        </div>
      ) : null}

      <section className="rounded-lg border border-slate-200 bg-white">
        <div className="grid gap-3 border-b border-slate-200 p-4 md:grid-cols-2 xl:grid-cols-4">
          <label>
            <span className="mb-1.5 block text-xs font-bold text-slate-600">
              Search examinations and tests
            </span>
            <Input
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              placeholder="Examination or test name"
            />
          </label>
          <label>
            <span className="mb-1.5 block text-xs font-bold text-slate-600">Record type</span>
            <select
              aria-label="Examination or test type"
              value={kindFilter}
              onChange={(event) => {
                setKindFilter(event.target.value as typeof kindFilter);
                setPage(1);
              }}
              className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm"
            >
              <option value="ALL">All examinations and tests</option>
              <option value="EXAMINATION">Examinations</option>
              <option value="INSTITUTION_TEST">Institution tests</option>
            </select>
          </label>
          <label>
            <span className="mb-1.5 block text-xs font-bold text-slate-600">Delivery</span>
            <select
              aria-label="Delivery mode"
              value={deliveryFilter}
              onChange={(event) => {
                setDeliveryFilter(event.target.value as typeof deliveryFilter);
                setPage(1);
              }}
              className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm"
            >
              <option value="ALL">All delivery modes</option>
              <option value="OFFLINE">On-campus</option>
              <option value="ONLINE">Online</option>
              <option value="EXTERNAL">External examination</option>
            </select>
          </label>
          <label>
            <span className="mb-1.5 block text-xs font-bold text-slate-600">Class</span>
            <select
              value={classFilter}
              onChange={(event) => {
                setClassFilter(event.target.value);
                setPage(1);
              }}
              className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm"
            >
              <option value="">All classes</option>
              {classes.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="mb-1.5 block text-xs font-bold text-slate-600">Status</span>
            <select
              value={status}
              onChange={(event) => {
                setStatus(event.target.value as typeof status);
                setPage(1);
              }}
              className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm"
            >
              <option value="ALL">All statuses</option>
              <option value="DRAFT">Draft</option>
              <option value="OPEN">Open</option>
              <option value="CLOSED">Closed</option>
            </select>
          </label>
          <label>
            <span className="mb-1.5 block text-xs font-bold text-slate-600">Date from</span>
            <Input
              aria-label="Examination date from"
              type="date"
              value={dateFrom}
              max={dateTo || undefined}
              onChange={(event) => {
                setDateFrom(event.target.value);
                setPage(1);
              }}
            />
          </label>
          <label>
            <span className="mb-1.5 block text-xs font-bold text-slate-600">Date to</span>
            <Input
              aria-label="Examination date to"
              type="date"
              value={dateTo}
              min={dateFrom || undefined}
              onChange={(event) => {
                setDateTo(event.target.value);
                setPage(1);
              }}
            />
          </label>
          <div className="flex items-end">
            <Button
              type="button"
              variant="outline"
              className="w-full"
              disabled={!hasFilters}
              onClick={clearFilters}
            >
              Clear all filters
            </Button>
          </div>
        </div>
        {loading ? (
          <div
            className="border-b border-slate-200 bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-600"
            role="status"
          >
            Updating filtered results…
          </div>
        ) : null}
        {items.length ? (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Examination or test</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Class</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Delivery</TableHead>
                  <TableHead>Total / pass marks</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead aria-label="Actions" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell>
                      <strong className="text-slate-950">{item.name}</strong>
                    </TableCell>
                    <TableCell>
                      {item.assessmentKind === "EXAMINATION" ? "Examination" : "Institution test"}
                    </TableCell>
                    <TableCell>
                      {item.classId
                        ? (classNames.get(item.classId) ?? "Unavailable class")
                        : "All classes"}
                    </TableCell>
                    <TableCell>{formatDate(item.assessmentDate)}</TableCell>
                    <TableCell>
                      {item.deliveryMode === "ONLINE"
                        ? "Online"
                        : item.deliveryMode === "EXTERNAL"
                          ? "External"
                          : "On-campus"}
                    </TableCell>
                    <TableCell>
                      {item.maximumMarks} / {item.passMarks}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          item.status === "OPEN"
                            ? "warning"
                            : item.status === "CLOSED"
                              ? "secondary"
                              : "blue"
                        }
                      >
                        {item.status === "DRAFT"
                          ? "Draft setup"
                          : item.status === "OPEN"
                            ? "Marks entry open"
                            : "Marks entry closed"}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        {item.status === "DRAFT" ? (
                          <Button
                            size="sm"
                            variant="ghost"
                            title="Delete draft"
                            aria-label={`Delete ${item.name}`}
                            onClick={() => void removeDraft(item)}
                            disabled={busy}
                            className="text-red-700 hover:bg-red-50 hover:text-red-800"
                          >
                            <Trash2 /> Delete draft
                          </Button>
                        ) : null}
                        {item.status === "DRAFT" ? (
                          <Button
                            size="sm"
                            variant="outline"
                            title="Edit draft"
                            aria-label={`Edit ${item.name}`}
                            onClick={() => edit(item)}
                            disabled={busy}
                          >
                            <Edit3 /> Edit setup
                          </Button>
                        ) : null}
                        {item.status === "DRAFT" ? (
                          <Button
                            size="sm"
                            variant="outline"
                            title="Open marks entry"
                            aria-label={`Open ${item.name}`}
                            onClick={() => void changeStatus(item, "OPEN")}
                            disabled={busy}
                          >
                            <CheckCircle2 /> Start marks entry
                          </Button>
                        ) : null}
                        {item.status === "OPEN" ? (
                          <Button
                            size="sm"
                            variant="outline"
                            title="Close marks entry"
                            aria-label={`Close ${item.name}`}
                            onClick={() => void changeStatus(item, "CLOSED")}
                            disabled={busy}
                          >
                            <LockKeyhole /> Close marks entry
                          </Button>
                        ) : null}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        ) : (
          <EmptyState
            title="No examinations or tests found"
            description="Create one, or change the search and filters."
          />
        )}
        {total ? (
          <div className="flex items-center justify-between gap-3 border-t border-slate-200 px-4 py-3 text-sm text-slate-600">
            <span>
              Showing {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, total)} of {total}
            </span>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={() => setPage((current) => current - 1)}
                disabled={page <= 1 || loading}
              >
                Previous
              </Button>
              <span className="font-semibold">
                Page {page} of {totalPages}
              </span>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setPage((current) => current + 1)}
                disabled={page >= totalPages || loading}
              >
                Next
              </Button>
            </div>
          </div>
        ) : null}
      </section>

      <Modal
        open={open}
        className="max-w-5xl"
        title={form.id ? "Edit draft setup" : "Create examination or test"}
        description="Complete the required setup. Saving keeps it as a draft until you start marks entry."
        onClose={() => {
          if (!busy) setOpen(false);
        }}
      >
        <form onSubmit={(event) => void submit(event)} className="space-y-4">
          {formError ? (
            <div
              role="alert"
              className="rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700"
            >
              {formError}
            </div>
          ) : null}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="assessment-kind">What are you creating?</Label>
              <select
                id="assessment-kind"
                value={form.assessmentKind}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    assessmentKind: event.target.value as AssessmentKind,
                    subjectOfferingId:
                      event.target.value === "EXAMINATION" ? "" : current.subjectOfferingId,
                  }))
                }
                className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm"
              >
                <option value="INSTITUTION_TEST">Institution test</option>
                <option value="EXAMINATION">Examination</option>
              </select>
              <p className="text-xs text-slate-500">
                Choose Examination for formal on-campus, online, board or university examinations.
                Choose Institution test for centrally managed class, unit, monthly or internal
                tests.
              </p>
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="assessment-name">Examination or test name</Label>
              <Input
                id="assessment-name"
                required
                value={form.name}
                onChange={(event) =>
                  setForm((current) => ({ ...current, name: event.target.value }))
                }
                placeholder="Test 1"
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="assessment-class">Class / course level</Label>
              <select
                id="assessment-class"
                value={form.classId}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    classId: event.target.value,
                    subjectOfferingId: "",
                  }))
                }
                className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm"
                required={form.assessmentKind === "INSTITUTION_TEST"}
              >
                <option value="">
                  {form.assessmentKind === "INSTITUTION_TEST"
                    ? "Select a class or course level"
                    : "All classes"}
                </option>
                {classes.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </div>
            {form.assessmentKind === "INSTITUTION_TEST" ? (
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="assessment-subject-offering">
                  Subject and section / course group
                </Label>
                <select
                  id="assessment-subject-offering"
                  value={form.subjectOfferingId}
                  required
                  disabled={!form.classId || scopeLoading || Boolean(scopeError)}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      subjectOfferingId: event.target.value,
                    }))
                  }
                  className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm disabled:bg-slate-50"
                >
                  <option value="">
                    {scopeLoading
                      ? "Loading subjects…"
                      : form.classId
                        ? "Select a subject offering"
                        : "Select a class or course level first"}
                  </option>
                  {subjectOfferingOptions.map(({ offering, label }) => (
                    <option key={offering.id} value={offering.id}>
                      {label}
                    </option>
                  ))}
                </select>
                <p className="text-xs text-slate-500">
                  Marks entry is limited to teachers assigned to this subject offering.
                </p>
                {scopeError ? (
                  <p role="alert" className="text-sm font-medium text-rose-700">
                    {scopeError}
                  </p>
                ) : null}
                {!scopeLoading &&
                !scopeError &&
                form.classId &&
                subjectOfferingOptions.length === 0 ? (
                  <p className="text-sm font-medium text-amber-700">
                    No active subject offerings are configured for this class or course level.
                    Complete its subject setup first.
                  </p>
                ) : null}
              </div>
            ) : null}
            <div className="space-y-1.5">
              <Label htmlFor="assessment-delivery-mode">Delivery mode</Label>
              <select
                id="assessment-delivery-mode"
                value={form.deliveryMode}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    deliveryMode: event.target.value as AssessmentDeliveryMode,
                  }))
                }
                className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm"
              >
                <option value="OFFLINE">On-campus</option>
                <option value="ONLINE">Online</option>
                <option value="EXTERNAL">External examination</option>
              </select>
              <p className="text-xs text-slate-500">
                On-campus is conducted at the institution, Online is attempted in the ERP, and
                External tracks an examination conducted by a board, university, or other body.
              </p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="assessment-date">Scheduled date</Label>
              <Input
                id="assessment-date"
                required
                type="date"
                value={form.assessmentDate}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    assessmentDate: event.target.value,
                    attendanceWindowStart: current.attendanceWindowStart || event.target.value,
                    attendanceWindowEnd: current.attendanceWindowEnd || event.target.value,
                  }))
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="maximum-marks">Total marks</Label>
              <Input
                id="maximum-marks"
                required
                type="text"
                inputMode="decimal"
                value={form.maximumMarks}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    maximumMarks: event.target.value.replace(/[^0-9.]/g, ""),
                  }))
                }
                placeholder="100"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pass-marks">Marks needed to pass</Label>
              <Input
                id="pass-marks"
                required
                type="text"
                inputMode="decimal"
                value={form.passMarks}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    passMarks: event.target.value.replace(/[^0-9.]/g, ""),
                  }))
                }
                placeholder="35"
              />
            </div>
          </div>

          <details className="rounded-lg border border-slate-200 bg-slate-50">
            <summary className="cursor-pointer px-4 py-3 text-sm font-bold text-slate-800">
              Optional grading and approval settings
              <span className="ml-2 text-xs font-normal text-slate-500">
                Change these only when your institution requires them
              </span>
            </summary>
            <div className="grid gap-4 border-t border-slate-200 p-4 sm:grid-cols-2">
              <div className="space-y-2 rounded-lg border border-slate-200 bg-white p-3 sm:col-span-2">
                <p className="text-xs font-bold text-slate-700">Use a grading pattern</p>
                <p className="text-xs text-slate-500">
                  This fills the pass mark and grade ranges. You can change them before saving.
                </p>
                <div className="flex flex-wrap gap-2">
                  {(["SCHOOL", "PU", "DEGREE"] as const).map((key) => (
                    <Button
                      key={key}
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => applyPreset(key)}
                    >
                      {key === "SCHOOL" ? "School" : key === "PU" ? "PU college" : "Degree college"}
                    </Button>
                  ))}
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="attendance-start">Count attendance from</Label>
                <Input
                  id="attendance-start"
                  required
                  type="date"
                  value={form.attendanceWindowStart}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      attendanceWindowStart: event.target.value,
                    }))
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="attendance-end">Count attendance until</Label>
                <Input
                  id="attendance-end"
                  required
                  type="date"
                  value={form.attendanceWindowEnd}
                  onChange={(event) =>
                    setForm((current) => ({ ...current, attendanceWindowEnd: event.target.value }))
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="assessment-order">List position</Label>
                <Input
                  id="assessment-order"
                  required
                  type="text"
                  inputMode="numeric"
                  value={form.sequence}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      sequence: event.target.value.replace(/[^0-9]/g, ""),
                    }))
                  }
                  placeholder="1"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="assessment-weightage">Contribution to final result (%)</Label>
                <Input
                  id="assessment-weightage"
                  required
                  type="text"
                  inputMode="decimal"
                  value={form.weightage}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      weightage: event.target.value.replace(/[^0-9.]/g, ""),
                    }))
                  }
                  placeholder="100"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="scoring-mode">How teachers enter marks</Label>
                <select
                  id="scoring-mode"
                  value={form.scoringMode}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      scoringMode: event.target.value as AssessmentScoringMode,
                    }))
                  }
                  className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm"
                >
                  <option value="MARKS">Enter one total mark</option>
                  <option value="RUBRIC">Enter marks by criteria</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="decimal-places">Mark precision</Label>
                <select
                  id="decimal-places"
                  value={form.decimalPlaces}
                  onChange={(event) =>
                    setForm((current) => ({ ...current, decimalPlaces: event.target.value }))
                  }
                  className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm"
                >
                  <option value="0">Whole numbers</option>
                  <option value="1">One decimal</option>
                  <option value="2">Two decimals</option>
                </select>
              </div>
              <label className="flex items-center gap-2 rounded-md border border-slate-200 p-3 text-sm font-semibold">
                <input
                  type="checkbox"
                  checked={form.commentsEnabled}
                  onChange={(event) =>
                    setForm((current) => ({ ...current, commentsEnabled: event.target.checked }))
                  }
                />
                Teachers can add comments
              </label>
              <label className="flex items-center gap-2 rounded-md border border-slate-200 p-3 text-sm font-semibold">
                <input
                  type="checkbox"
                  checked={form.moderationRequired}
                  onChange={(event) =>
                    setForm((current) => ({ ...current, moderationRequired: event.target.checked }))
                  }
                />
                HOD must approve results
              </label>
            </div>

            {form.scoringMode === "RUBRIC" ? (
              <section className="space-y-3 rounded-lg border border-slate-200 p-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">Rubric criteria</h3>
                    <p className="text-xs text-slate-500">
                      Criterion maximums must total {form.maximumMarks || "the maximum marks"}.
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      setForm((current) => ({
                        ...current,
                        rubricCriteria: [
                          ...current.rubricCriteria,
                          {
                            id: `criterion_${crypto.randomUUID()}`,
                            name: "",
                            description: "",
                            maximumMarks: 0,
                          },
                        ],
                      }))
                    }
                  >
                    Add criterion
                  </Button>
                </div>
                {form.rubricCriteria.map((criterion, index) => (
                  <div
                    key={criterion.id}
                    className="grid gap-2 md:grid-cols-[1fr_1.5fr_140px_auto]"
                  >
                    <Input
                      aria-label={`Criterion ${index + 1} name`}
                      required
                      value={criterion.name}
                      placeholder="Knowledge"
                      onChange={(event) =>
                        setForm((current) => ({
                          ...current,
                          rubricCriteria: current.rubricCriteria.map((item) =>
                            item.id === criterion.id ? { ...item, name: event.target.value } : item,
                          ),
                        }))
                      }
                    />
                    <Input
                      aria-label={`Criterion ${index + 1} description`}
                      value={criterion.description ?? ""}
                      placeholder="What is evaluated"
                      onChange={(event) =>
                        setForm((current) => ({
                          ...current,
                          rubricCriteria: current.rubricCriteria.map((item) =>
                            item.id === criterion.id
                              ? { ...item, description: event.target.value }
                              : item,
                          ),
                        }))
                      }
                    />
                    <Input
                      aria-label={`Criterion ${index + 1} maximum marks`}
                      required
                      inputMode="decimal"
                      value={criterion.maximumMarks || ""}
                      placeholder="Marks"
                      onChange={(event) =>
                        setForm((current) => ({
                          ...current,
                          rubricCriteria: current.rubricCriteria.map((item) =>
                            item.id === criterion.id
                              ? {
                                  ...item,
                                  maximumMarks: Number(event.target.value.replace(/[^0-9.]/g, "")),
                                }
                              : item,
                          ),
                        }))
                      }
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() =>
                        setForm((current) => ({
                          ...current,
                          rubricCriteria: current.rubricCriteria.filter(
                            (item) => item.id !== criterion.id,
                          ),
                        }))
                      }
                    >
                      Remove
                    </Button>
                  </div>
                ))}
              </section>
            ) : null}

            <section className="space-y-3 border-t border-slate-200 bg-white p-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Grade ranges</h3>
                  <p className="text-xs text-slate-500">
                    Add these only if this test should automatically show grades such as A, B or C.
                  </p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    setForm((current) => ({
                      ...current,
                      gradeScale: [
                        ...current.gradeScale,
                        {
                          code: "",
                          label: "",
                          minimumPercentage: 0,
                          maximumPercentage: 0,
                        },
                      ],
                    }))
                  }
                >
                  Add grade band
                </Button>
              </div>
              {form.gradeScale.map((band, index) => (
                <div key={index} className="grid gap-2 md:grid-cols-6">
                  {(
                    [
                      ["code", "Code"],
                      ["label", "Label"],
                      ["minimumPercentage", "Minimum %"],
                      ["maximumPercentage", "Maximum %"],
                      ["gradePoint", "Grade point"],
                    ] as const
                  ).map(([key, placeholder]) => (
                    <Input
                      key={key}
                      aria-label={`Grade band ${index + 1} ${placeholder}`}
                      value={band[key] ?? ""}
                      placeholder={placeholder}
                      onChange={(event) =>
                        setForm((current) => ({
                          ...current,
                          gradeScale: current.gradeScale.map((item, itemIndex) =>
                            itemIndex === index
                              ? {
                                  ...item,
                                  [key]:
                                    key === "code" || key === "label"
                                      ? event.target.value
                                      : event.target.value === ""
                                        ? undefined
                                        : Number(event.target.value.replace(/[^0-9.]/g, "")),
                                }
                              : item,
                          ),
                        }))
                      }
                    />
                  ))}
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() =>
                      setForm((current) => ({
                        ...current,
                        gradeScale: current.gradeScale.filter(
                          (_, itemIndex) => itemIndex !== index,
                        ),
                      }))
                    }
                  >
                    Remove
                  </Button>
                </div>
              ))}
            </section>
          </details>
          <div className="rounded-md border border-blue-100 bg-blue-50 px-3 py-2 text-xs font-medium text-blue-800">
            <CalendarClock className="mr-2 inline h-4 w-4" />
            Saving creates a draft. Teachers can enter marks only after you open it.
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={busy}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? "Saving..." : "Save draft"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${value}T00:00:00.000Z`));
}
