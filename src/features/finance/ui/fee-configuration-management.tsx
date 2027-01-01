import {
  ArrowDown,
  ArrowUp,
  CalendarClock,
  CheckCircle2,
  Copy,
  Layers3,
  Pencil,
  Plus,
  ReceiptIndianRupee,
  Trash2,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { academicClassOptionLabel } from "../../academic-structure/model/class-options";
import {
  listClassesWithProgramContext,
  listClasses,
  listSections,
} from "../../academic-structure/api/academic-structure.api";
import type {
  AcademicClass,
  Section,
} from "../../academic-structure/model/academic-structure.types";
import { useSelectedAcademicYear } from "../../tenant-settings/model/selected-academic-year-provider";
import { useSelectedCampus } from "../../tenant-settings/model/selected-campus-provider";
import { Modal } from "../../../shared/ui/modal";
import { EmptyState, ErrorState, LoadingState } from "../../../shared/ui/page-state";
import {
  createFeeHead,
  createFeeMapping,
  createFeeSchedule,
  createFeeStructure,
  getFeeConfiguration,
  setFeeConfigurationStatus,
  updateFeeHead,
} from "../api/fee-configuration.api";
import type {
  FeeCollectionPolicy,
  FeeConfiguration,
  FeeHead,
  FeeHeadCategory,
  FeeSchedule,
  FeeSchedulePattern,
  FeeStructure,
} from "../model/fee-configuration.types";
import { FeeYearCopy } from "./fee-year-copy";
import { scheduleName } from "../model/year-copy";
import { yearLabel } from "../../academic-promotions/promotion";
import { suggestFeeStructureCopyName } from "../model/fee-structure-copy-name";
import { Button } from "../../../shared/ui/button";
import { DecimalInput, Input } from "../../../shared/ui/input";
import { Label } from "../../../shared/ui/label";
import { Badge } from "../../../shared/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../../../shared/ui/table";
import { cn } from "../../../shared/ui/utils";

export type FeeConfigurationTab = "heads" | "schedules" | "structures" | "mappings";

const tabs = [
  { key: "heads", label: "Fee heads", icon: ReceiptIndianRupee, to: "/admin/finance/fee-heads" },
  { key: "schedules", label: "Schedules", icon: CalendarClock, to: "/admin/finance/fee-schedules" },
  { key: "structures", label: "Structures", icon: Layers3, to: "/admin/finance/fee-structures" },
  { key: "mappings", label: "Class mapping", icon: CheckCircle2, to: "/admin/finance/assignments" },
] as const;

const categories: FeeHeadCategory[] = [
  "TUITION",
  "ADMISSION",
  "EXAM",
  "LIBRARY",
  "LAB",
  "TRANSPORT",
  "HOSTEL",
  "OTHER",
];

const empty: FeeConfiguration = {
  feeHeads: [],
  schedules: [],
  structures: [],
  mappings: [],
};

const money = (minor: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(minor / 100);

const minor = (value: string) => {
  const number = Number(value);
  if (!Number.isFinite(number) || number <= 0) throw new Error("Enter an amount greater than zero");
  return Math.round(number * 100);
};

interface FeeConfigurationManagementProps {
  tab: FeeConfigurationTab;
}

export function FeeConfigurationManagement({ tab }: FeeConfigurationManagementProps) {
  const { selectedCampus, loading: campusLoading, error: campusError } = useSelectedCampus();
  const {
    academicYears,
    selectedAcademicYear,
    loading: yearLoading,
    error: yearError,
  } = useSelectedAcademicYear();
  const [data, setData] = useState<FeeConfiguration>(empty);
  const [classes, setClasses] = useState<AcademicClass[]>([]);
  const [sections, setSections] = useState<Section[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [open, setOpen] = useState(false);
  const [copiedYear, setCopiedYear] = useState("");
  const [yearCopyOpen, setYearCopyOpen] = useState(false);
  const [sourceYearId, setSourceYearId] = useState("");
  const [sourceConfiguration, setSourceConfiguration] = useState<FeeConfiguration>(empty);
  const [sourceClasses, setSourceClasses] = useState<AcademicClass[]>([]);
  const [sourceSections, setSourceSections] = useState<Section[]>([]);
  const [sourceStructuresLoading, setSourceStructuresLoading] = useState(false);
  const [sourceStructuresError, setSourceStructuresError] = useState<string | null>(null);
  const [editingHeadId, setEditingHeadId] = useState<string | null>(null);
  const [duplicatingStructureName, setDuplicatingStructureName] = useState<string | null>(null);
  const [copyingYearSetup, setCopyingYearSetup] = useState(false);
  const [copySchedules, setCopySchedules] = useState<FeeSchedule[]>([]);
  const [statusBusyId, setStatusBusyId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [category, setCategory] = useState<FeeHeadCategory>("TUITION");
  const [description, setDescription] = useState("");
  const [refundable, setRefundable] = useState(false);

  const [schedulePattern, setSchedulePattern] = useState<FeeSchedulePattern>("ANNUAL");
  const [collectionPolicy, setCollectionPolicy] = useState<FeeCollectionPolicy>("FULL_ONLY");

  const [components, setComponents] = useState<
    Array<{ id: string; feeHeadId: string; amount: string }>
  >([]);

  const [structureId, setStructureId] = useState("");
  const [scheduleId, setScheduleId] = useState("");
  const [classId, setClassId] = useState("");
  const [sectionId, setSectionId] = useState("");

  const campusId = selectedCampus?.id;
  const academicYearId = selectedAcademicYear?.id;
  const sourceAcademicYears = academicYears
    .filter(
      (year) =>
        year.id !== academicYearId &&
        (!selectedAcademicYear?.startDate ||
          !year.startDate ||
          year.startDate < selectedAcademicYear.startDate),
    )
    .sort((a, b) => (b.startDate ?? "").localeCompare(a.startDate ?? ""));

  const load = useCallback(async () => {
    if (!campusId || !academicYearId) return;
    setLoading(true);
    setError(null);
    try {
      const [config, campusClasses, campusSections] = await Promise.all([
        getFeeConfiguration({ campusId, academicYearId }),
        tab === "mappings"
          ? listClassesWithProgramContext(campusId)
          : Promise.resolve([] as AcademicClass[]),
        tab === "mappings" ? listSections(campusId) : Promise.resolve([] as Section[]),
      ]);
      setData(config);
      setSections(campusSections);
      setClasses(campusClasses.filter((item) => item.status === "ACTIVE"));
    } catch (value) {
      setError(value instanceof Error ? value.message : "Unable to load finance setup");
    } finally {
      setLoading(false);
    }
  }, [academicYearId, campusId, tab]);

  useEffect(() => {
    void load();
  }, [load]);

  const classSections = sections.filter(
    (section) => section.status === "ACTIVE" && section.classId === classId,
  );

  useEffect(() => {
    if (!yearCopyOpen || !campusId || !sourceYearId || sourceYearId === academicYearId) {
      setSourceConfiguration(empty);
      return;
    }
    let cancelled = false;
    setSourceStructuresLoading(true);
    setSourceStructuresError(null);
    Promise.all([
      getFeeConfiguration({ campusId, academicYearId: sourceYearId }),
      listClasses(campusId),
      listSections(campusId),
    ])
      .then(([configuration, sourceClassRecords, sourceSectionRecords]) => {
        if (!cancelled) {
          setSourceConfiguration(configuration);
          setSourceClasses(sourceClassRecords.filter((item) => item.status === "ACTIVE"));
          setSourceSections(sourceSectionRecords.filter((item) => item.status === "ACTIVE"));
        }
      })
      .catch((value) => {
        if (!cancelled) {
          setSourceConfiguration(empty);
          setSourceStructuresError(
            value instanceof Error ? value.message : "Unable to load fee setup for that year",
          );
        }
      })
      .finally(() => {
        if (!cancelled) setSourceStructuresLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [academicYearId, campusId, sourceYearId, yearCopyOpen]);

  const sourceStructures = sourceConfiguration.structures.filter(
    (item) => item.status === "ACTIVE",
  );

  const activeHeads = useMemo(
    () => data.feeHeads.filter((item) => item.status === "ACTIVE"),
    [data.feeHeads],
  );
  const activeSchedules = useMemo(
    () => data.schedules.filter((item) => item.status === "ACTIVE"),
    [data.schedules],
  );
  const activeStructures = useMemo(
    () => data.structures.filter((item) => item.status === "ACTIVE"),
    [data.structures],
  );

  const lookup = useMemo(() => {
    const headMap = new Map(data.feeHeads.map((item) => [item.id, item.name]));
    const scheduleMap = new Map(data.schedules.map((item) => [item.id, item.name]));
    const structureMap = new Map(data.structures.map((item) => [item.id, item.name]));
    const classMap = new Map(classes.map((item) => [item.id, academicClassOptionLabel(item)]));
    const sectionMap = new Map(sections.map((item) => [item.id, item.name]));
    return {
      heads: headMap,
      schedules: scheduleMap,
      structures: structureMap,
      classes: classMap,
      sections: sectionMap,
    };
  }, [data, classes, sections]);

  function yearCopyDetails(structure: FeeStructure) {
    const mappings = sourceConfiguration.mappings.filter(
      (item) => item.status === "ACTIVE" && item.structureId === structure.id,
    );
    const scheduleIds = new Set(mappings.map((item) => item.scheduleId));
    const schedules = sourceConfiguration.schedules.filter(
      (item) => item.status === "ACTIVE" && scheduleIds.has(item.id),
    );
    const scheduleIdsFound = new Set(schedules.map((item) => item.id));
    const activeHeadIds = new Set(activeHeads.map((item) => item.id));
    const issues: string[] = [];

    if (structure.components.some((component) => !activeHeadIds.has(component.feeHeadId)))
      issues.push("One or more fee heads in this structure are no longer active.");
    if (scheduleIdsFound.size !== scheduleIds.size)
      issues.push("One or more collection schedules used by this structure are unavailable.");
    return { mappings, schedules, issues };
  }

  function begin() {
    setEditingHeadId(null);
    setDuplicatingStructureName(null);
    setCopyingYearSetup(false);
    setCopySchedules([]);
    setName("");
    setDescription("");
    setRefundable(false);
    setCategory("TUITION");
    setCollectionPolicy("FULL_ONLY");
    setSchedulePattern("ANNUAL");

    if (activeHeads[0]) {
      setComponents([{ id: "comp_1", feeHeadId: activeHeads[0].id, amount: "" }]);
    } else setComponents([]);

    setStructureId(activeStructures[0]?.id ?? "");
    setScheduleId(activeSchedules[0]?.id ?? "");
    setClassId(classes[0]?.id ?? "");
    setSectionId("");
    setOpen(true);
  }

  function beginStructureDuplicate(
    structure: FeeStructure,
    yearSetup?: { schedules: FeeSchedule[] },
  ) {
    setEditingHeadId(null);
    setDuplicatingStructureName(structure.name);
    setCopyingYearSetup(Boolean(yearSetup));
    setCopySchedules(yearSetup?.schedules ?? []);
    const sourceAcademicYear = academicYears.find(
      (year) => year.id === structure.academicYearId,
    )?.name;
    setName(
      suggestFeeStructureCopyName(
        structure.name,
        sourceAcademicYear,
        selectedAcademicYear?.name ?? "",
        data.structures.map((item) => item.name),
      ),
    );
    setError(null);
    setComponents(
      structure.components.map((component, index) => ({
        id: `copy_${index + 1}`,
        feeHeadId: component.feeHeadId,
        amount: (component.amountMinor / 100).toFixed(2),
      })),
    );
    setOpen(true);
  }

  function beginFeeHeadEdit(head: FeeHead) {
    setEditingHeadId(head.id);
    setName(head.name);
    setCategory(head.category);
    setDescription(head.description ?? "");
    setRefundable(head.refundable);
    setError(null);
    setOpen(true);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!campusId || !academicYearId) return;
    setBusy(true);
    setError(null);
    try {
      if (tab === "heads") {
        const input = {
          name: name.trim(),
          category,
          refundable,
          ...(description.trim() ? { description: description.trim() } : {}),
        };
        if (editingHeadId) await updateFeeHead(editingHeadId, input);
        else await createFeeHead(input);
      }
      if (tab === "schedules") {
        await createFeeSchedule({
          campusId,
          academicYearId,
          name: name.trim(),
          pattern: schedulePattern,
          collectionPolicy,
        });
      }
      if (tab === "structures") {
        if (!name.trim()) throw new Error("Enter a name for the fee structure");
        if (components.some((item) => !item.feeHeadId || !item.amount))
          throw new Error("Choose a fee head and amount for every component");
        if (new Set(components.map((item) => item.feeHeadId)).size !== components.length)
          throw new Error("Choose each fee head only once in a structure");
        await createFeeStructure({
          campusId,
          academicYearId,
          name: name.trim(),
          components: components.map((item) => ({
            feeHeadId: item.feeHeadId,
            amountMinor: minor(item.amount),
            allocationPriority: components.findIndex((component) => component.id === item.id) + 1,
          })),
        });
        if (copyingYearSetup) {
          const copiedSchedules = new Map<string, string>();
          try {
            for (const sourceSchedule of copySchedules) {
              const copiedName = scheduleName(
                sourceSchedule,
                academicYears.find((y) => y.id === sourceYearId)?.name ?? "",
                yearLabel(selectedAcademicYear),
              );
              const existingCopy = data.schedules.find(
                (schedule) =>
                  schedule.status === "ACTIVE" &&
                  schedule.name === copiedName &&
                  schedule.pattern === sourceSchedule.pattern &&
                  schedule.collectionPolicy === sourceSchedule.collectionPolicy,
              );
              const copiedSchedule =
                existingCopy ??
                (await createFeeSchedule({
                  campusId,
                  academicYearId,
                  name: copiedName,
                  pattern: sourceSchedule.pattern,
                  collectionPolicy: sourceSchedule.collectionPolicy,
                }));
              copiedSchedules.set(sourceSchedule.id, copiedSchedule.id);
            }
          } catch (value) {
            const errorMessage =
              value instanceof Error ? value.message : "Unable to copy every collection schedule";
            const createdScheduleCount = copiedSchedules.size;
            await load();
            setError(
              `The fee structure and ${createdScheduleCount} of ${copySchedules.length} collection schedules were copied. Class assignments were not created. The remaining steps failed: ${errorMessage}`,
            );
            setBusy(false);
            return;
          }
        }
      }
      if (tab === "mappings") {
        if (!structureId || !scheduleId || !classId)
          throw new Error("Structure, schedule, and class are required");
        if (
          !classes.some((item) => item.id === classId) ||
          (sectionId && !classSections.some((item) => item.id === sectionId))
        )
          throw new Error("Select an active class and a matching section.");
        await createFeeMapping({
          campusId,
          academicYearId,
          structureId,
          scheduleId,
          target: {
            classId,
            ...(sectionId ? { sectionId } : {}),
          },
        });
      }
      setOpen(false);
      load();
    } catch (value) {
      setError(value instanceof Error ? value.message : "Unable to save finance configuration");
    } finally {
      setBusy(false);
    }
  }

  async function changeStatus(
    entity: "schedule" | "mapping",
    id: string,
    status: "ACTIVE" | "INACTIVE",
  ) {
    setStatusBusyId(id);
    setError(null);
    try {
      await setFeeConfigurationStatus({ entity, id, status });
      await load();
    } catch (value) {
      setError(value instanceof Error ? value.message : "Unable to update finance setup status");
    } finally {
      setStatusBusyId(null);
    }
  }

  if (campusLoading || yearLoading || loading)
    return <LoadingState label="Loading finance setup" />;
  if (campusError || yearError)
    return <ErrorState message={campusError ?? yearError ?? "Unable to load finance context"} />;
  if (!selectedCampus) {
    return (
      <EmptyState
        title="Create a campus first"
        description="Finance configuration always belongs to an operating campus."
      />
    );
  }
  if (!selectedAcademicYear) {
    return (
      <EmptyState
        title="Create an academic year first"
        description="Fee structures and schedules are academic-year scoped."
      />
    );
  }

  const blocked =
    (tab === "structures" && !activeHeads.length) ||
    (tab === "mappings" &&
      (!activeStructures.length || !activeSchedules.length || !classes.length));

  const rows =
    tab === "heads"
      ? data.feeHeads
      : tab === "schedules"
        ? data.schedules
        : tab === "structures"
          ? data.structures
          : data.mappings;

  return (
    <section className="space-y-4">
      {/* Action Header */}
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-slate-900">Fee setup</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            {selectedCampus.name} · {yearLabel(selectedAcademicYear)}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {tab === "structures" && sourceAcademicYears.length > 0 && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setCopiedYear("");
                setSourceYearId(sourceAcademicYears[0]!.id);
                setSourceStructuresError(null);
                setYearCopyOpen(true);
              }}
              className="h-8 text-xs font-bold"
            >
              <Copy size={14} />
              Copy full setup from another year
            </Button>
          )}
          <Button
            size="sm"
            variant="brand"
            disabled={blocked}
            onClick={begin}
            className="h-8 text-xs font-bold"
          >
            <Plus size={14} />
            Add{" "}
            {tab === "heads"
              ? "fee head"
              : tab === "schedules"
                ? "schedule"
                : tab === "structures"
                  ? "structure"
                  : "mapping"}
          </Button>
        </div>
      </header>

      {copiedYear === selectedCampus.id + selectedAcademicYear.id && (
        <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">
          Fee setup copied to {yearLabel(selectedAcademicYear)}. Review the active mappings before
          promotion.
        </p>
      )}
      {error && (
        <div
          role="alert"
          className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 font-medium"
        >
          {error}
        </div>
      )}

      {/* Tabs */}
      <nav
        className="grid grid-cols-2 gap-1 border-b border-slate-200 lg:flex lg:flex-wrap"
        aria-label="Finance configuration steps"
      >
        {tabs.map(({ key, label, icon: Icon, to }) => {
          const isActive = tab === key;
          const count =
            key === "heads"
              ? data.feeHeads.length
              : key === "schedules"
                ? data.schedules.length
                : key === "structures"
                  ? data.structures.length
                  : data.mappings.length;
          return (
            <Link
              key={key}
              to={to}
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "flex min-h-10 min-w-0 items-center justify-center gap-2 border-b-2 px-2 py-2 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-brand-500 lg:px-4",
                isActive
                  ? "border-brand-600 text-brand-700 font-bold"
                  : "border-transparent text-slate-500 hover:text-slate-900 hover:border-slate-300",
              )}
            >
              <Icon size={14} className={isActive ? "text-brand-600" : "text-slate-400"} />
              <span>{label}</span>
              <span
                className={cn(
                  "ml-1 rounded border px-1.5 py-0.2 text-[10px] font-mono font-bold",
                  isActive
                    ? "bg-brand-50 text-brand-700 border-brand-200"
                    : "bg-slate-100 text-slate-500 border-slate-200",
                )}
              >
                {count}
              </span>
            </Link>
          );
        })}
      </nav>

      {/* Content */}
      {blocked ? (
        <EmptyState
          title="Complete preceding setup steps"
          description={
            tab === "structures"
              ? "Create at least one active fee head before building a structure."
              : "Create a structure, schedule, and academic class before mapping fees."
          }
        />
      ) : rows.length ? (
        <div className="rounded border border-slate-200 bg-white overflow-hidden shadow-xs">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name / Target</TableHead>
                <TableHead>Reference code</TableHead>
                <TableHead>Details & breakdown</TableHead>
                <TableHead className="text-right">Status</TableHead>
                {(tab === "heads" ||
                  tab === "structures" ||
                  tab === "schedules" ||
                  tab === "mappings") && <TableHead className="text-right">Action</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell className="font-semibold text-slate-900">
                    {"name" in row
                      ? row.name
                      : (lookup.classes.get(row.target.classId) ?? "Unavailable class")}
                  </TableCell>
                  <TableCell className="text-xs font-mono text-slate-500">
                    {"code" in row ? row.code : "MAPPING"}
                  </TableCell>
                  <TableCell className="text-slate-700 text-xs">
                    {"category" in row
                      ? row.category.replaceAll("_", " ")
                      : "pattern" in row
                        ? `${row.pattern.replaceAll("_", " ")} · ${row.collectionPolicy === "FULL_ONLY" ? "Full balance collection" : "Partial collection allowed"}`
                        : "components" in row
                          ? `${row.components.length} heads · ${money(row.totalAmountMinor)}`
                          : `${lookup.structures.get(row.structureId) ?? "Structure"} · ${lookup.schedules.get(row.scheduleId) ?? "Schedule"}${row.target.sectionId ? ` · ${lookup.sections.get(row.target.sectionId) ?? "Section"}` : ""}`}
                  </TableCell>
                  <TableCell className="text-right">
                    <Badge variant={row.status === "ACTIVE" ? "success" : "secondary"}>
                      {row.status}
                    </Badge>
                  </TableCell>
                  {tab === "heads" && (
                    <TableCell className="text-right">
                      {"category" in row && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => beginFeeHeadEdit(row)}
                          aria-label={`Edit ${row.name}`}
                        >
                          <Pencil size={14} />
                          Edit
                        </Button>
                      )}
                    </TableCell>
                  )}
                  {tab === "structures" && (
                    <TableCell className="text-right">
                      {"components" in row && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => beginStructureDuplicate(row)}
                          aria-label={`Duplicate ${row.name}`}
                          title={`Create a separate copy of ${row.name}`}
                        >
                          <Copy size={14} />
                          Duplicate
                        </Button>
                      )}
                    </TableCell>
                  )}
                  {(tab === "schedules" || tab === "mappings") && (
                    <TableCell className="text-right">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={statusBusyId === row.id}
                        onClick={() =>
                          void changeStatus(
                            tab === "schedules" ? "schedule" : "mapping",
                            row.id,
                            row.status === "ACTIVE" ? "INACTIVE" : "ACTIVE",
                          )
                        }
                        aria-label={`${row.status === "ACTIVE" ? "Deactivate" : "Activate"} ${"name" in row ? row.name : "class mapping"}`}
                      >
                        {statusBusyId === row.id
                          ? "Updating…"
                          : row.status === "ACTIVE"
                            ? "Deactivate"
                            : "Activate"}
                      </Button>
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : (
        <EmptyState
          title={`No ${tabs.find((item) => item.key === tab)?.label.toLowerCase()} configured`}
          description="Create the first record for the selected campus and academic year."
        />
      )}

      {/* Modal Dialog */}
      <Modal
        open={open}
        title={`${editingHeadId ? "Edit" : duplicatingStructureName ? "Duplicate" : "Add"} ${tab === "heads" ? "fee head" : tab === "schedules" ? "fee schedule" : tab === "structures" ? "fee structure" : "class mapping"}`}
        description={
          copyingYearSetup
            ? `Copying ${duplicatingStructureName} into ${selectedAcademicYear.name}, with ${copySchedules.length} collection schedule${copySchedules.length === 1 ? "" : "s"}. Class mappings are not copied; configure the destination class mappings separately. Students promoted later will receive fee orders from the active mapping. Review amounts before saving. Payment history is not copied.`
            : duplicatingStructureName
              ? `Editing a separate copy of ${duplicatingStructureName}. The original structure will not change.`
              : "Reference codes are generated automatically by backend."
        }
        onClose={() => {
          if (!busy) {
            setOpen(false);
            setDuplicatingStructureName(null);
          }
        }}
      >
        <form onSubmit={(e) => void submit(e)} className="space-y-3">
          {error ? (
            <div
              role="alert"
              className="rounded border border-amber-200 bg-amber-50 p-2 text-sm text-amber-800"
            >
              {error}
            </div>
          ) : null}
          {tab === "heads" && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor="head-name">Name</Label>
                  <Input
                    id="head-name"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Tuition fee"
                    className="h-8 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="head-cat">Category</Label>
                  <select
                    id="head-cat"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as FeeHeadCategory)}
                    className="flex h-8 w-full rounded border border-slate-200 bg-white px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-brand-600"
                  >
                    {categories.map((item) => (
                      <option key={item} value={item}>
                        {item.replaceAll("_", " ")}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="space-y-1">
                <Label htmlFor="head-desc">Description</Label>
                <textarea
                  id="head-desc"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={2}
                  className="flex w-full rounded border border-slate-200 bg-white px-2.5 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-brand-600 resize-none"
                />
              </div>
              <label className="flex items-center gap-2 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={refundable}
                  onChange={(e) => setRefundable(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-slate-300 text-brand-600 focus:ring-brand-600"
                />
                <span className="text-xs text-slate-700 font-medium">Refund review eligible</span>
              </label>
            </div>
          )}

          {tab === "schedules" && (
            <div className="space-y-3">
              <div className="space-y-1">
                <Label htmlFor="sched-name">Schedule name</Label>
                <Input
                  id="sched-name"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Annual collection"
                  className="h-8 text-xs"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="schedule-pattern">Charging pattern</Label>
                <select
                  id="schedule-pattern"
                  value={schedulePattern}
                  onChange={(event) => setSchedulePattern(event.target.value as FeeSchedulePattern)}
                  className="flex h-8 w-full rounded border border-slate-200 bg-white px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-brand-600"
                >
                  <option value="ANNUAL">Annual collection</option>
                  <option value="ONE_TIME">One-time charge</option>
                  <option value="PERIODIC">Periodic collection</option>
                  <option value="MANUAL">Manual individual charge</option>
                </select>
              </div>
              <div className="space-y-1">
                <Label htmlFor="collection-policy">Collection policy</Label>
                <select
                  id="collection-policy"
                  value={collectionPolicy}
                  onChange={(event) =>
                    setCollectionPolicy(event.target.value as FeeCollectionPolicy)
                  }
                  className="flex h-8 w-full rounded border border-slate-200 bg-white px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-brand-600"
                >
                  <option value="FULL_ONLY">Require full balance</option>
                  <option value="PARTIAL_ALLOWED">Allow partial payments</option>
                </select>
              </div>
            </div>
          )}

          {tab === "structures" && (
            <div className="space-y-3">
              <div className="space-y-1">
                <Label htmlFor="struct-name">Structure name</Label>
                <Input
                  id="struct-name"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Primary school standard fee"
                  className="h-8 text-xs"
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label>Fee components</Label>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      setComponents((curr) => [
                        ...curr,
                        {
                          id: `comp_${curr.length + 1}`,
                          feeHeadId: activeHeads[0]?.id ?? "",
                          amount: "",
                        },
                      ])
                    }
                    className="h-6 text-[11px] px-2"
                  >
                    <Plus size={12} /> Add component
                  </Button>
                </div>

                <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                  {components.map((comp, componentIndex) => (
                    <div key={comp.id} className="flex items-center gap-2">
                      <select
                        value={comp.feeHeadId}
                        onChange={(e) =>
                          setComponents((curr) =>
                            curr.map((item) =>
                              item.id === comp.id ? { ...item, feeHeadId: e.target.value } : item,
                            ),
                          )
                        }
                        className="flex h-8 flex-1 rounded border border-slate-200 bg-white px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-brand-600"
                      >
                        {activeHeads.map((head) => (
                          <option key={head.id} value={head.id}>
                            {head.name} ({head.category.replaceAll("_", " ")})
                          </option>
                        ))}
                      </select>
                      <DecimalInput
                        aria-label={`Fee component ${componentIndex + 1} amount (₹)`}
                        placeholder="Amount (₹)"
                        value={comp.amount}
                        onChange={(e) =>
                          /^\d*(\.\d{0,2})?$/.test(e.target.value) &&
                          setComponents((curr) =>
                            curr.map((item) =>
                              item.id === comp.id ? { ...item, amount: e.target.value } : item,
                            ),
                          )
                        }
                        required
                        className="h-8 w-32 text-xs"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        title="Move earlier in payment allocation"
                        disabled={componentIndex === 0}
                        onClick={() =>
                          setComponents((current) => {
                            const next = [...current];
                            const currentItem = next[componentIndex];
                            const previousItem = next[componentIndex - 1];
                            if (!currentItem || !previousItem) return current;
                            next[componentIndex - 1] = currentItem;
                            next[componentIndex] = previousItem;
                            return next;
                          })
                        }
                        className="h-8 w-8"
                      >
                        <ArrowUp size={13} />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        title="Move later in payment allocation"
                        disabled={componentIndex === components.length - 1}
                        onClick={() =>
                          setComponents((current) => {
                            const next = [...current];
                            const currentItem = next[componentIndex];
                            const nextItem = next[componentIndex + 1];
                            if (!currentItem || !nextItem) return current;
                            next[componentIndex] = nextItem;
                            next[componentIndex + 1] = currentItem;
                            return next;
                          })
                        }
                        className="h-8 w-8"
                      >
                        <ArrowDown size={13} />
                      </Button>
                      {components.length > 1 && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          onClick={() =>
                            setComponents((curr) => curr.filter((item) => item.id !== comp.id))
                          }
                          className="h-8 w-8 text-slate-400 hover:text-red-600"
                        >
                          <Trash2 size={13} />
                        </Button>
                      )}
                    </div>
                  ))}
                  <p className="text-xs text-slate-500">
                    Payments are allocated from top to bottom. Use the arrow controls to change
                    priority.
                  </p>
                </div>
              </div>
            </div>
          )}

          {tab === "mappings" && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor="map-struct">Fee structure</Label>
                  <select
                    id="map-struct"
                    value={structureId}
                    onChange={(e) => setStructureId(e.target.value)}
                    className="flex h-8 w-full rounded border border-slate-200 bg-white px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-brand-600"
                  >
                    {activeStructures.map((struct) => (
                      <option key={struct.id} value={struct.id}>
                        {struct.name} ({money(struct.totalAmountMinor)})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="map-sched">Schedule</Label>
                  <select
                    id="map-sched"
                    value={scheduleId}
                    onChange={(e) => setScheduleId(e.target.value)}
                    className="flex h-8 w-full rounded border border-slate-200 bg-white px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-brand-600"
                  >
                    {activeSchedules.map((sched) => (
                      <option key={sched.id} value={sched.id}>
                        {sched.name} ({sched.pattern.replaceAll("_", " ")})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor="map-class">Academic class</Label>
                  <select
                    id="map-class"
                    value={classId}
                    onChange={(e) => {
                      setClassId(e.target.value);
                      setSectionId("");
                    }}
                    className="flex h-8 w-full rounded border border-slate-200 bg-white px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-brand-600"
                  >
                    {classes.map((cls) => (
                      <option key={cls.id} value={cls.id}>
                        {academicClassOptionLabel(cls)}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="map-sec">Section (optional)</Label>
                  <select
                    id="map-sec"
                    value={sectionId}
                    onChange={(e) => setSectionId(e.target.value)}
                    className="flex h-8 w-full rounded border border-slate-200 bg-white px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-brand-600"
                  >
                    <option value="">All sections</option>
                    {classSections.map((sec) => (
                      <option key={sec.id} value={sec.id}>
                        {/^section\b/i.test(sec.name) ? sec.name : "Section " + sec.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* Dialog Action Footer */}
          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setOpen(false);
                setDuplicatingStructureName(null);
              }}
              disabled={busy}
              className="h-8 text-xs"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="brand"
              size="sm"
              disabled={busy}
              className="h-8 text-xs font-bold"
            >
              {busy
                ? "Saving..."
                : copyingYearSetup
                  ? "Copy fee structure and schedule"
                  : duplicatingStructureName
                    ? "Save copied structure"
                    : "Save configuration"}
            </Button>
          </div>
        </form>
      </Modal>

      {tab === "structures" && (
        <Modal
          open={yearCopyOpen}
          title="Copy fee setup from another year"
          description={
            "Copy the full active setup or select a single structure and schedule for " +
            yearLabel(selectedAcademicYear) +
            ". Single copies leave class mappings unchanged."
          }
          onClose={() => !busy && setYearCopyOpen(false)}
        >
          <div className="space-y-3">
            <div className="space-y-1">
              <Label htmlFor="copy-source-year">Source academic year</Label>
              <select
                id="copy-source-year"
                disabled={busy}
                value={sourceYearId}
                onChange={(event) => setSourceYearId(event.target.value)}
                className="flex h-9 w-full rounded border border-slate-200 bg-white px-2 py-1 text-sm focus:outline-none focus:ring-1 focus:ring-brand-600"
              >
                {sourceAcademicYears.map((year) => (
                  <option key={year.id} value={year.id}>
                    {yearLabel(year)}
                  </option>
                ))}
              </select>
            </div>
            {sourceStructuresError && (
              <div
                role="alert"
                className="rounded border border-red-200 bg-red-50 p-2 text-sm text-red-700"
              >
                {sourceStructuresError}
              </div>
            )}
            {sourceStructuresLoading ? (
              <LoadingState label="Loading source fee structures" />
            ) : sourceStructures.length &&
              sourceAcademicYears.some((y) => y.id === sourceYearId) ? (
              <>
                <FeeYearCopy
                  key={selectedCampus.id + selectedAcademicYear.id + sourceYearId}
                  academicYearId={selectedAcademicYear.id}
                  campusId={selectedCampus.id}
                  from={yearLabel(sourceAcademicYears.find((y) => y.id === sourceYearId)!)}
                  to={yearLabel(selectedAcademicYear)}
                  sourceId={sourceYearId}
                  busy={busy}
                  setBusy={setBusy}
                  done={() => {
                    setYearCopyOpen(false);
                    setCopiedYear(selectedCampus.id + selectedAcademicYear.id);
                    void load();
                  }}
                />
                <h3 className="text-sm font-semibold">Or copy one structure without mappings</h3>
                <ul className="divide-y divide-slate-200 rounded border border-slate-200">
                  {sourceStructures.map((structure) => {
                    const details = yearCopyDetails(structure);
                    const classNames = new Map(sourceClasses.map((item) => [item.id, item.name]));
                    const sectionNames = new Map(
                      sourceSections.map((item) => [item.id, item.name]),
                    );
                    return (
                      <li key={structure.id} className="space-y-2 p-3">
                        <div className="flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-slate-900">
                              {structure.name}
                            </p>
                            <p className="text-xs text-slate-500">
                              {structure.components.length} fee heads ·{" "}
                              {money(structure.totalAmountMinor)}
                              {` · ${details.schedules.length} schedule${details.schedules.length === 1 ? "" : "s"}`}
                              {` · ${details.mappings.length} source class mapping${details.mappings.length === 1 ? "" : "s"} (not copied)`}
                            </p>
                          </div>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={busy || details.issues.length > 0}
                            onClick={() => {
                              setYearCopyOpen(false);
                              beginStructureDuplicate(structure, {
                                schedules: details.schedules,
                              });
                            }}
                          >
                            <Copy size={14} />
                            Copy fee structure and schedule
                          </Button>
                        </div>
                        {details.issues.length ? (
                          <p className="text-xs text-amber-700">{details.issues.join(" ")}</p>
                        ) : (
                          <ul className="space-y-1 text-xs text-slate-600">
                            {details.mappings.map((mapping) => (
                              <li key={mapping.id}>
                                {classNames.get(mapping.target.classId) ?? "Unavailable class"}
                                {mapping.target.sectionId
                                  ? ` · ${sectionNames.get(mapping.target.sectionId) ?? "Unavailable section"}`
                                  : " · All sections"}
                                {` · ${details.schedules.find((schedule) => schedule.id === mapping.scheduleId)?.name ?? "Unavailable schedule"}`}
                              </li>
                            ))}
                          </ul>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </>
            ) : !sourceStructuresError ? (
              <EmptyState
                title="No active fee structures in this year"
                description="Choose another academic year or create an active fee structure and class setup first."
              />
            ) : null}
            <div className="flex justify-end border-t border-slate-200 pt-3">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setYearCopyOpen(false)}
              >
                Close
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </section>
  );
}
