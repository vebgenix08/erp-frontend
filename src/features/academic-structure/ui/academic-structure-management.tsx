import { levelChoices, levelName } from "../../academic-promotions/study-level";
import { ArrowRight, FolderTree, GraduationCap, Layers3, Pencil, Plus, School } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { Badge } from "../../../shared/ui/badge";
import { Button } from "../../../shared/ui/button";
import { Input } from "../../../shared/ui/input";
import { Label } from "../../../shared/ui/label";
import { Modal } from "../../../shared/ui/modal";
import { EmptyState, ErrorState, LoadingState } from "../../../shared/ui/page-state";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../../shared/ui/select";
import { listCampusAcademicUnits } from "../../tenant-settings/api/settings.api";
import type { CampusAcademicUnit } from "../../tenant-settings/model/settings.types";
import { useSelectedCampus } from "../../tenant-settings/model/selected-campus-provider";
import { hasSessionPermission } from "../../session/api/session.api";
import { useSession } from "../../session/model/session-provider";
import {
  createClass,
  createProgram,
  createSection,
  listClasses,
  listPrograms,
  listSections,
  updateClass,
  updateProgram,
  updateSection,
} from "../api/academic-structure.api";
import type { AcademicClass, Program, Section } from "../model/academic-structure.types";
import { academicRouteKey } from "../../class-setup/model/class-setup-route";
import { DegreeBatches } from "./degree-batches";
import { AcademicStructurePlanner } from "./academic-structure-planner";

type CreateTarget = "program" | "class" | "section";
type EditTarget = {
  type: CreateTarget;
  record: { id: string; name: string; description?: string };
};

const targetLabel = {
  program: "program or level",
  class: "class, year or semester",
  section: "section",
} satisfies Record<CreateTarget, string>;

export function AcademicStructureManagement() {
  const { selectedCampus, loading: campusLoading, error: campusError } = useSelectedCampus();
  const { session } = useSession();
  const campusId = selectedCampus?.id ?? "";
  const [academicUnits, setAcademicUnits] = useState<CampusAcademicUnit[]>([]);
  const [academicUnitId, setAcademicUnitId] = useState("");
  const [academicUnitsLoading, setAcademicUnitsLoading] = useState(true);
  const [academicUnitsError, setAcademicUnitsError] = useState<string | null>(null);
  const [programs, setPrograms] = useState<Program[]>([]);
  const [classes, setClasses] = useState<AcademicClass[]>([]);
  const [sections, setSections] = useState<Section[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [createTarget, setCreateTarget] = useState<CreateTarget | null>(null);
  const [editTarget, setEditTarget] = useState<EditTarget | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [programId, setProgramId] = useState("");
  const [classId, setClassId] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState(false);
  const academicUnitsLoadSequence = useRef(0);
  const structureLoadSequence = useRef(0);

  const canCreateProgram = hasSessionPermission(session, "academics.programs.create");
  const canCreateClass = hasSessionPermission(session, "academics.classes.create");
  const canCreateSection = hasSessionPermission(session, "academics.sections.create");
  const canUpdateProgram = hasSessionPermission(session, "academics.programs.update");
  const canUpdateClass = hasSessionPermission(session, "academics.classes.update");
  const canUpdateSection = hasSessionPermission(session, "academics.sections.update");
  const canChangeStructure =
    canCreateProgram ||
    canCreateClass ||
    canCreateSection ||
    canUpdateProgram ||
    canUpdateClass ||
    canUpdateSection;

  const selectedAcademicUnit =
    academicUnits.find((unit) => unit.id === academicUnitId) ?? academicUnits[0];

  const loadAcademicUnits = useCallback(async () => {
    const sequence = ++academicUnitsLoadSequence.current;
    if (!campusId) {
      setAcademicUnits([]);
      setAcademicUnitId("");
      setAcademicUnitsError(null);
      setAcademicUnitsLoading(false);
      return;
    }
    setAcademicUnitsLoading(true);
    setAcademicUnitsError(null);
    setAcademicUnits([]);
    setAcademicUnitId("");
    setPrograms([]);
    setClasses([]);
    setSections([]);
    try {
      const records = await listCampusAcademicUnits(campusId);
      if (sequence !== academicUnitsLoadSequence.current) return;
      const active = records.filter((record) => record.status === "ACTIVE");
      setAcademicUnits(active);
      setAcademicUnitId(active[0]?.id ?? "");
    } catch (value) {
      if (sequence !== academicUnitsLoadSequence.current) return;
      setAcademicUnitsError(
        value instanceof Error ? value.message : "Unable to load academic units",
      );
    } finally {
      if (sequence === academicUnitsLoadSequence.current) setAcademicUnitsLoading(false);
    }
  }, [campusId]);

  useEffect(() => {
    void loadAcademicUnits();
  }, [loadAcademicUnits]);

  const load = useCallback(async () => {
    const sequence = ++structureLoadSequence.current;
    if (!campusId || !selectedAcademicUnit?.id) {
      setPrograms([]);
      setClasses([]);
      setSections([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [programRows, classRows, sectionRows] = await Promise.all([
        listPrograms(campusId, selectedAcademicUnit.id),
        listClasses(campusId),
        listSections(campusId),
      ]);
      if (sequence !== structureLoadSequence.current) return;
      const programIds = new Set(programRows.map((program) => program.id));
      const filteredClasses = classRows.filter((academicClass) =>
        programIds.has(academicClass.programId),
      );
      const classIds = new Set(filteredClasses.map((academicClass) => academicClass.id));
      setPrograms(programRows);
      setClasses(filteredClasses);
      setSections(sectionRows.filter((section) => classIds.has(section.classId)));
    } catch (value) {
      if (sequence !== structureLoadSequence.current) return;
      setError(value instanceof Error ? value.message : "Unable to load academic structure");
    } finally {
      if (sequence === structureLoadSequence.current) setLoading(false);
    }
  }, [campusId, selectedAcademicUnit?.id]);

  useEffect(() => {
    void load();
  }, [load]);

  const totals = useMemo(
    () => ({ programs: programs.length, classes: classes.length, sections: sections.length }),
    [programs, classes, sections],
  );

  const standardClasses =
    (editTarget?.type ?? createTarget) === "class"
      ? levelChoices(selectedAcademicUnit?.type)
      : undefined;
  function openCreate(target: CreateTarget, selectedProgramId = "", selectedClassId = "") {
    setCreateTarget(target);
    setEditTarget(null);
    setProgramId(selectedProgramId || programs[0]?.id || "");
    setClassId(selectedClassId);
    setName("");
    setDescription("");
    setFormError(null);
  }

  function openEdit(target: CreateTarget, record: EditTarget["record"]) {
    setCreateTarget(null);
    setEditTarget({ type: target, record });
    setName(
      target === "class" && selectedAcademicUnit
        ? (levelName(selectedAcademicUnit.type, record.name) ?? record.name)
        : record.name,
    );
    setDescription(record.description ?? "");
    setFormError(null);
  }

  function closeForm() {
    setCreateTarget(null);
    setEditTarget(null);
    setFormError(null);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const target = editTarget?.type ?? createTarget;
    if (!target || !selectedAcademicUnit) return;
    const normalizedName = name.trim();
    if (!normalizedName) {
      setFormError("Enter a name for this academic record.");
      return;
    }
    setBusy(true);
    setFormError(null);
    try {
      if (editTarget) {
        const input = { name: normalizedName, description: description.trim() };
        if (editTarget.type === "program") {
          await updateProgram(editTarget.record.id, input);
        } else if (editTarget.type === "class") {
          await updateClass(editTarget.record.id, input);
        } else {
          await updateSection(editTarget.record.id, input);
        }
      } else if (target === "program") {
        await createProgram({
          campusId,
          academicUnitId: selectedAcademicUnit.id,
          name: normalizedName,
          ...(description.trim() ? { description: description.trim() } : {}),
        });
      } else if (target === "class") {
        await createClass({
          campusId,
          programId,
          name: normalizedName,
          ...(description.trim() ? { description: description.trim() } : {}),
        });
      } else {
        const academicClass = classes.find((item) => item.id === classId);
        if (!academicClass) throw new Error("Select a class before creating a section");
        await createSection({
          campusId,
          programId: academicClass.programId,
          classId: academicClass.id,
          name: normalizedName,
          ...(description.trim() ? { description: description.trim() } : {}),
        });
      }
      closeForm();
      await load();
    } catch (value) {
      setFormError(
        value instanceof Error
          ? value.message
          : `Unable to ${editTarget ? "update" : "create"} ${targetLabel[target]}`,
      );
    } finally {
      setBusy(false);
    }
  }

  if (campusLoading || academicUnitsLoading || loading)
    return <LoadingState label="Loading academic structure" />;
  if (campusError) return <ErrorState message={campusError} />;
  if (!selectedCampus) {
    return (
      <EmptyState
        title="Create a campus first"
        description="Academic setup belongs to an active campus."
      />
    );
  }
  if (academicUnitsError)
    return <ErrorState message={academicUnitsError} retry={() => void loadAcademicUnits()} />;
  if (!academicUnits.length) {
    return (
      <EmptyState
        title="Configure an academic unit first"
        description="Add a school, PU, degree, diploma, or other academic unit under the selected campus."
      />
    );
  }

  return (
    <section className="space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Interactive Structure Tree</h2>
          <p className="mt-1 text-xs text-slate-500">
            Manage programs, classes and sections together for {selectedCampus.name}.
          </p>
        </div>
        <div className="grid w-full grid-cols-2 items-center gap-2 md:grid-cols-[minmax(0,1fr)_auto_auto] xl:w-auto">
          <Select value={selectedAcademicUnit?.id ?? ""} onValueChange={setAcademicUnitId}>
            <SelectTrigger
              aria-label="Academic unit"
              className="col-span-full h-9 w-full min-w-0 rounded-md text-xs md:col-span-1 xl:w-[220px]"
            >
              <SelectValue placeholder="Select an academic unit" />
            </SelectTrigger>
            <SelectContent align="start">
              {academicUnits.map((unit) => (
                <SelectItem key={unit.id} value={unit.id}>
                  {unit.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <AcademicStructurePlanner
            campusId={campusId}
            campusName={selectedCampus.name}
            academicUnitId={selectedAcademicUnit!.id}
            academicUnitType={selectedAcademicUnit!.type}
            programs={programs}
            classes={classes}
            onApplied={() => void load()}
          />
          {canCreateProgram ? (
            <Button size="sm" onClick={() => openCreate("program")}>
              <Plus size={14} /> Add program
            </Button>
          ) : null}
        </div>
      </header>

      {!canChangeStructure ? (
        <div
          role="status"
          className="rounded-md border border-blue-200 bg-blue-50 px-4 py-3 text-xs text-blue-800"
        >
          View-only access. You can review the academic structure, but your role cannot change it.
        </div>
      ) : null}

      {error ? (
        <div
          role="alert"
          className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700"
        >
          {error}
        </div>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-3">
        <Summary label="Programs / levels" value={totals.programs} icon={GraduationCap} />
        <Summary label="Classes / semesters" value={totals.classes} icon={School} />
        <Summary label="Sections" value={totals.sections} icon={Layers3} />
      </div>

      <div className="rounded-md border border-slate-200 bg-white">
        <div className="flex items-center gap-2 border-b border-slate-200 px-4 py-3">
          <FolderTree size={16} className="text-blue-600" />
          <h3 className="text-sm font-bold text-slate-900">{selectedAcademicUnit?.name}</h3>
          <Badge variant="secondary">{selectedAcademicUnit?.type}</Badge>
        </div>

        {!programs.length ? (
          <div className="p-8">
            <EmptyState
              title="No academic structure"
              description="Use Guided setup or add the first program or school level."
            />
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {programs.map((program) => {
              const programClasses = classes.filter((item) => item.programId === program.id);
              return (
                <div key={program.id} className="p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <span className="flex h-8 w-8 items-center justify-center rounded-md bg-blue-50 text-blue-700">
                        <GraduationCap size={16} />
                      </span>
                      <div>
                        <p className="text-sm font-bold text-slate-900">{program.name}</p>
                        <p className="text-[11px] text-slate-500">
                          {programClasses.length} classes, years or semesters
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {selectedAcademicUnit?.type === "DEGREE" && program.status === "ACTIVE" ? (
                        <DegreeBatches
                          program={program}
                          classes={programClasses.filter((c) => c.status === "ACTIVE")}
                          sections={sections}
                          canEdit={canUpdateProgram}
                          canRead={hasSessionPermission(session, "academics.student.read")}
                          canAdvance={hasSessionPermission(session, "academics.enrollment.create")}
                        />
                      ) : null}
                      {canUpdateProgram ? (
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-8 w-8 p-0"
                          aria-label={`Edit ${program.name}`}
                          title={`Edit ${program.name}`}
                          onClick={() => openEdit("program", program)}
                        >
                          <Pencil size={14} />
                        </Button>
                      ) : null}
                      {canCreateClass ? (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => openCreate("class", program.id)}
                        >
                          <Plus size={13} /> Add class
                        </Button>
                      ) : null}
                    </div>
                  </div>

                  <div className="mt-3 space-y-2 pl-0 sm:pl-10">
                    {programClasses.map((academicClass) => {
                      const classSections = sections.filter(
                        (item) => item.classId === academicClass.id,
                      );
                      return (
                        <div
                          key={academicClass.id}
                          className="rounded-md border border-slate-200 bg-slate-50/50 p-3"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div className="flex items-center gap-2">
                              <School size={15} className="text-violet-600" />
                              <div>
                                <p className="text-xs font-bold text-slate-900">
                                  {selectedAcademicUnit?.type === "PU"
                                    ? (levelName("PU", academicClass.name) ?? academicClass.name)
                                    : academicClass.name}
                                </p>
                                <p className="text-[11px] text-slate-500">
                                  {classSections.length} sections
                                </p>
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              {canUpdateClass ? (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="h-8 w-8 p-0"
                                  aria-label={`Edit ${academicClass.name}`}
                                  title={`Edit ${academicClass.name}`}
                                  onClick={() => openEdit("class", academicClass)}
                                >
                                  <Pencil size={14} />
                                </Button>
                              ) : null}
                              {canCreateSection ? (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() =>
                                    openCreate("section", program.id, academicClass.id)
                                  }
                                >
                                  <Plus size={13} /> Add section
                                </Button>
                              ) : null}
                              <Button asChild size="sm" variant="ghost">
                                <Link
                                  to={`/admin/academics/class-setup?class=${encodeURIComponent(academicRouteKey(academicClass))}`}
                                >
                                  Open Class Setup <ArrowRight size={13} />
                                </Link>
                              </Button>
                            </div>
                          </div>
                          <div className="mt-3 flex flex-wrap gap-2">
                            {classSections.length ? (
                              classSections.map((section) => (
                                <div key={section.id} className="inline-flex items-center gap-1">
                                  <Link
                                    to={`/admin/academics/class-setup?class=${encodeURIComponent(academicRouteKey(academicClass))}&section=${encodeURIComponent(academicRouteKey(section))}`}
                                    className="inline-flex items-center gap-1.5 rounded-md border border-violet-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-violet-700 hover:bg-violet-50"
                                  >
                                    <Layers3 size={13} /> {section.name}
                                  </Link>
                                  {canUpdateSection ? (
                                    <Button
                                      size="sm"
                                      variant="ghost"
                                      className="h-8 w-8 p-0"
                                      aria-label={`Edit ${section.name}`}
                                      title={`Edit ${section.name}`}
                                      onClick={() => openEdit("section", section)}
                                    >
                                      <Pencil size={13} />
                                    </Button>
                                  ) : null}
                                </div>
                              ))
                            ) : (
                              <span className="text-[11px] text-slate-400">
                                No sections configured
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                    {!programClasses.length ? (
                      <p className="rounded-md border border-dashed border-slate-200 p-3 text-xs text-slate-500">
                        Add the first class, year or semester under {program.name}.
                      </p>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <Modal
        open={Boolean(createTarget || editTarget)}
        title={
          editTarget
            ? `Edit ${targetLabel[editTarget.type]}`
            : createTarget
              ? `Add ${targetLabel[createTarget]}`
              : "Academic record"
        }
        description={
          editTarget
            ? "Update the display name or description. The generated reference stays unchanged."
            : "Reference codes are generated by the backend."
        }
        onClose={() => !busy && closeForm()}
      >
        <form onSubmit={(event) => void submit(event)} className="space-y-4">
          {formError ? (
            <div
              role="alert"
              className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700"
            >
              {formError}
            </div>
          ) : null}
          {!editTarget && createTarget === "class" ? (
            <FieldSelect
              label="Program or level"
              value={programId}
              onChange={setProgramId}
              options={programs}
            />
          ) : null}
          {!editTarget && createTarget === "section" ? (
            <FieldSelect
              label="Class, year or semester"
              value={classId}
              onChange={setClassId}
              options={classes.filter((item) => !programId || item.programId === programId)}
            />
          ) : null}
          <div className="space-y-1.5">
            <Label htmlFor="academic-record-name">Name</Label>
            {standardClasses ? (
              <Select value={name} onValueChange={setName}>
                <SelectTrigger id="academic-record-name" className="h-9 w-full text-sm">
                  <SelectValue placeholder="Select a level" />
                </SelectTrigger>
                <SelectContent>
                  {standardClasses.map((n) => (
                    <SelectItem key={n} value={n}>
                      {n}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : (
              <Input
                id="academic-record-name"
                required
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
            )}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="academic-record-description">Description</Label>
            <textarea
              id="academic-record-description"
              rows={3}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              className="w-full rounded-md border border-slate-200 px-3 py-2 text-xs"
            />
          </div>
          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
            <Button type="button" variant="outline" disabled={busy} onClick={closeForm}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy}>
              {busy
                ? editTarget
                  ? "Saving…"
                  : "Creating…"
                : editTarget
                  ? "Save changes"
                  : "Create"}
            </Button>
          </div>
        </form>
      </Modal>
    </section>
  );
}

function Summary({
  label,
  value,
  icon: Icon,
}: {
  label: string;
  value: number;
  icon: typeof School;
}) {
  return (
    <div className="flex items-center justify-between rounded-md border border-slate-200 bg-white p-3">
      <div>
        <p className="text-[11px] font-semibold text-slate-500">{label}</p>
        <p className="text-xl font-bold text-slate-900">{value}</p>
      </div>
      <Icon size={18} className="text-blue-600" />
    </div>
  );
}

function FieldSelect({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: Array<{ id: string; name: string }>;
}) {
  const id = label === "Program or level" ? "academic-record-program" : "academic-record-class";
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger id={id} className="h-9 w-full rounded-md text-xs">
          <SelectValue placeholder={`Select ${label.toLowerCase()}`} />
        </SelectTrigger>
        <SelectContent align="start">
          {options.map((option) => (
            <SelectItem key={option.id} value={option.id}>
              {option.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
