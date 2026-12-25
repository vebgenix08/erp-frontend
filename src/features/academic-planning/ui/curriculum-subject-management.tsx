import { Fragment, useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useSession } from "../../session/model/session-provider";
import { hasSessionPermission } from "../../session/api/session.api";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "../../../shared/ui/button";
import { Input } from "../../../shared/ui/input";
import { Label } from "../../../shared/ui/label";
import { EmptyState, ErrorState, LoadingState } from "../../../shared/ui/page-state";
import { useSelectedCampus } from "../../tenant-settings/model/selected-campus-provider";
import { listCampusAcademicUnits } from "../../tenant-settings/api/settings.api";
import { listPrograms, listClasses } from "../../academic-structure/api/academic-structure.api";
import type {
  AcademicClass,
  Program,
} from "../../academic-structure/model/academic-structure.types";
import type {
  CurriculumSubject,
  SubjectCatalogueItem,
  SubjectComponent,
} from "../model/academic-planning.types";
import {
  createCurriculumSubject,
  saveCourseCode,
  createCurriculum,
  createSubjectCatalogueItem,
  createSubjectComponent,
  deactivateCurriculumSubject,
  deactivateSubjectComponent,
  listCurricula,
  listCurriculumSubjects,
  listSubjectCatalogue,
  listSubjectComponents,
} from "../api/academic-planning.api";
import type { CampusAcademicUnit } from "../../tenant-settings/model/settings.types";

type Curriculum = Awaited<ReturnType<typeof listCurricula>>[number];

const affiliationLabels: Record<string, string> = {
  CBSE: "CBSE",
  STATE_BOARD: "State Board",
  ICSE: "ICSE",
  KARNATAKA_PUE: "Karnataka Pre-University Education",
  BENGALURU_UNIVERSITY: "Bengaluru University",
  AUTONOMOUS: "Autonomous",
  STATE_TECHNICAL_BOARD: "State Technical Board",
  INDEPENDENT: "Independent",
  OTHER: "Other affiliation",
  UNSPECIFIED: "Unspecified",
};

const curriculumTypeByAffiliation: Record<string, string> = {
  CBSE: "CBSE",
  STATE_BOARD: "STATE_BOARD",
  ICSE: "ICSE",
  KARNATAKA_PUE: "PU_BOARD",
  BENGALURU_UNIVERSITY: "UNIVERSITY",
  AUTONOMOUS: "AUTONOMOUS",
  STATE_TECHNICAL_BOARD: "OTHER",
  INDEPENDENT: "OTHER",
  OTHER: "OTHER",
  UNSPECIFIED: "OTHER",
};

function normalizeCurriculumLabel(value: string) {
  return value
    .trim()
    .toLocaleLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function curriculaForUnit(unit: CampusAcademicUnit | undefined, rows: Curriculum[]) {
  if (!unit) return [];
  const affiliationId = unit.curriculumOrAffiliationId;
  const affiliationLabel = affiliationLabels[affiliationId] ?? affiliationId.replaceAll("_", " ");
  const normalizedLabels = new Set([
    normalizeCurriculumLabel(affiliationId),
    normalizeCurriculumLabel(affiliationLabel),
  ]);
  const directId = rows.filter((row) => row.id === affiliationId);
  if (directId.length) return directId;

  const exactMatches = rows.filter((row) =>
    [row.name, row.authorityName ?? ""].some((value) =>
      normalizedLabels.has(normalizeCurriculumLabel(value)),
    ),
  );
  if (exactMatches.length) return exactMatches;

  const expectedType = curriculumTypeByAffiliation[affiliationId];
  return expectedType ? rows.filter((row) => row.type === expectedType) : [];
}

function defaultCurriculumId(
  unit: CampusAcademicUnit | undefined,
  rows: Curriculum[],
  previousId: string,
) {
  const available = curriculaForUnit(unit, rows);
  if (available.some((row) => row.id === previousId)) return previousId;
  return available.length === 1 ? (available[0]?.id ?? "") : "";
}

export function CurriculumSubjectManagement() {
  const { selectedCampus, loading: campusLoading, error: campusError } = useSelectedCampus();
  const campusId = selectedCampus?.id ?? "";
  const [units, setUnits] = useState<CampusAcademicUnit[]>([]);
  const [programs, setPrograms] = useState<Program[]>([]);
  const [classes, setClasses] = useState<AcademicClass[]>([]);
  const [curricula, setCurricula] = useState<Curriculum[]>([]);
  const [catalogue, setCatalogue] = useState<SubjectCatalogueItem[]>([]);
  const [subjects, setSubjects] = useState<CurriculumSubject[]>([]);
  const [components, setComponents] = useState<SubjectComponent[]>([]);
  const [subjectsLoading, setSubjectsLoading] = useState(false);
  const [unitId, setUnitId] = useState("");
  const [curriculumId, setCurriculumId] = useState("");
  const [programId, setProgramId] = useState("");
  const [classId, setClassId] = useState("");
  const { session } = useSession();
  const canEditCodes = hasSessionPermission(session, "academics.curriculum-subject.update");
  const [courseCode, setCourseCode] = useState("");
  const [editor, setEditor] = useState<{ id: string; value: string } | null>(null);
  const [savingCode, setSavingCode] = useState(false);
  const [subjectName, setSubjectName] = useState("");
  const [category, setCategory] = useState<CurriculumSubject["subjectCategory"]>("CORE");
  const [componentType, setComponentType] = useState("THEORY");
  const [periods, setPeriods] = useState("5");
  const [componentSubjectId, setComponentSubjectId] = useState("");
  const [additionalComponentType, setAdditionalComponentType] = useState("PRACTICAL");
  const [additionalPeriods, setAdditionalPeriods] = useState("2");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const loadSequence = useRef(0);
  const subjectLoadSequence = useRef(0);
  const selection = useRef({ unitId: "", curriculumId: "", programId: "", classId: "" });
  selection.current = { unitId, curriculumId, programId, classId };

  const selectedUnit = units.find((item) => item.id === unitId);
  const availableCurricula = curriculaForUnit(selectedUnit, curricula);
  const selectedCurriculum = availableCurricula.find((item) => item.id === curriculumId);
  const programRows = programs.filter((item) => item.academicUnitId === unitId);
  const classRows = classes.filter((item) => item.programId === programId);
  const subjectRows = useMemo(
    () =>
      subjects
        .filter((item) => item.academicLevelId === classId && item.status === "ACTIVE")
        .map((item) => ({
          subject: catalogue.find((entry) => entry.id === item.subjectCatalogueId),
          record: item,
          components: components.filter(
            (entry) => entry.curriculumSubjectId === item.id && entry.status === "ACTIVE",
          ),
        })),
    [catalogue, classId, components, subjects],
  );

  const load = useCallback(async () => {
    const sequence = ++loadSequence.current;
    if (!campusId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setLoadError(null);
    try {
      // AppSync throttles bursts from this workspace. Load at most two records at a
      // time, and keep this callback independent of the selectors it initializes.
      const [unitRows, curriculumRows] = await Promise.all([
        listCampusAcademicUnits(campusId),
        listCurricula({ status: "ACTIVE" }),
      ]);
      const activeUnits = unitRows.filter((item) => item.status === "ACTIVE");
      const activeCurricula = curriculumRows.filter((item) => item.status === "ACTIVE");
      const previous = selection.current;
      const nextUnitId = activeUnits.some((item) => item.id === previous.unitId)
        ? previous.unitId
        : (activeUnits[0]?.id ?? "");
      const [classRowsAll, programRows] = await Promise.all([
        listClasses(campusId),
        nextUnitId ? listPrograms(campusId, nextUnitId) : Promise.resolve([]),
      ]);
      const nextUnit = activeUnits.find((item) => item.id === nextUnitId);
      const nextCurriculumId = defaultCurriculumId(
        nextUnit,
        activeCurricula,
        previous.curriculumId,
      );
      const nextProgramId = programRows.some((item) => item.id === previous.programId)
        ? previous.programId
        : (programRows[0]?.id ?? "");
      const nextClassId = classRowsAll.some(
        (item) => item.id === previous.classId && item.programId === nextProgramId,
      )
        ? previous.classId
        : (classRowsAll.find((item) => item.programId === nextProgramId)?.id ?? "");
      const catalogueRows = await listSubjectCatalogue({ status: "ACTIVE" });
      if (sequence !== loadSequence.current) return;
      setUnits(activeUnits);
      setCurricula(activeCurricula);
      setCatalogue(catalogueRows);
      setClasses(classRowsAll);
      setUnitId(nextUnitId);
      setCurriculumId(nextCurriculumId);
      setPrograms(programRows);
      setProgramId(nextProgramId);
      setClassId(nextClassId);
    } catch (value) {
      if (sequence === loadSequence.current)
        setLoadError(value instanceof Error ? value.message : "Unable to load curriculum subjects");
    } finally {
      if (sequence === loadSequence.current) setLoading(false);
    }
  }, [campusId]);

  useEffect(() => {
    void load();
    return () => {
      loadSequence.current += 1;
    };
  }, [load]);

  useEffect(() => {
    const sequence = ++subjectLoadSequence.current;
    setEditor(null);
    setCourseCode("");
    if (loading || !unitId || !curriculumId || !classId) {
      setSubjects([]);
      setComponents([]);
      setSubjectsLoading(false);
      return;
    }

    setSubjects([]);
    setComponents([]);
    setError(null);
    setLoadError(null);
    setSubjectsLoading(true);
    void (async () => {
      try {
        const rows = await listCurriculumSubjects({
          academicUnitId: unitId,
          programId,
          academicLevelId: classId,
          status: "ACTIVE",
        });
        const componentRows = rows.length ? await listSubjectComponents() : [];
        if (sequence !== subjectLoadSequence.current) return;
        setSubjects(rows);
        setComponents(componentRows);
      } catch (value) {
        if (sequence === subjectLoadSequence.current)
          setLoadError(
            value instanceof Error ? value.message : "Unable to load curriculum subjects",
          );
      } finally {
        if (sequence === subjectLoadSequence.current) setSubjectsLoading(false);
      }
    })();

    return () => {
      subjectLoadSequence.current += 1;
    };
  }, [classId, curriculumId, loading, unitId, programId]);

  async function handleUnitChange(nextId: string) {
    setUnitId(nextId);
    setProgramId("");
    setClassId("");
    setError(null);
    setLoadError(null);
    const nextUnit = units.find((item) => item.id === nextId);
    setCurriculumId(defaultCurriculumId(nextUnit, curricula, curriculumId));
    try {
      const rows = await listPrograms(campusId, nextId);
      setPrograms(rows);
      const nextProgram = rows[0]?.id ?? "";
      setProgramId(nextProgram);
      setClassId(classes.find((item) => item.programId === nextProgram)?.id ?? "");
    } catch (value) {
      setError(value instanceof Error ? value.message : "Unable to load programs");
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!selectedUnit || !selectedCurriculum || !programId || !classId || !subjectName.trim())
      return;
    const normalizedSubjectName = subjectName.trim().toLowerCase();
    if (
      subjectRows.some(
        ({ subject }) => subject?.name.trim().toLowerCase() === normalizedSubjectName,
      )
    ) {
      const selectedClassName = classRows.find((item) => item.id === classId)?.name ?? "this class";
      setError(`${subjectName.trim()} is already assigned to ${selectedClassName}.`);
      return;
    }
    setSaving(true);
    setError(null);
    setNotice("");
    try {
      let catalogueItem = catalogue.find(
        (item) => item.name.trim().toLowerCase() === subjectName.trim().toLowerCase(),
      );
      if (!catalogueItem) {
        catalogueItem = await createSubjectCatalogueItem({ name: subjectName.trim() });
      }
      const curriculumSubject = await createCurriculumSubject({
        academicUnitId: selectedUnit.id,
        curriculumId: selectedCurriculum.id,
        programId,
        academicLevelId: classId,
        subjectCatalogueId: catalogueItem.id,
        subjectCategory: category,
        ...(courseCode.trim() ? { localSubjectCode: courseCode.trim() } : {}),
        isMandatory: category !== "OPTIONAL" && category !== "ELECTIVE",
      });
      const component = await createSubjectComponent({
        curriculumSubjectId: curriculumSubject.id,
        componentType,
        baselinePeriodsPerWeek: Number(periods),
        preferredSessionLength: 1,
        workloadMultiplier: 1,
      });
      setSubjectName("");
      setCourseCode("");
      setNotice(
        `${catalogueItem.name} was added to ${classRows.find((item) => item.id === classId)?.name ?? "the selected class"}.`,
      );
      await load();
      if (!component.id) throw new Error("Subject component was not created");
    } catch (value) {
      setError(value instanceof Error ? value.message : "Unable to add curriculum subject");
    } finally {
      setSaving(false);
    }
  }

  async function createUnitCurriculum() {
    if (!selectedUnit) return;
    const affiliation = selectedUnit.curriculumOrAffiliationId;
    const name = affiliationLabels[affiliation] ?? affiliation.replaceAll("_", " ");
    setSaving(true);
    setError(null);
    setNotice("");
    try {
      const created = await createCurriculum({
        name,
        type: curriculumTypeByAffiliation[affiliation] ?? "OTHER",
        authorityName: name,
      });
      await load();
      setCurriculumId(created.id);
      setNotice(`${created.name} curriculum is ready for ${selectedUnit.name}.`);
    } catch (value) {
      setError(
        value instanceof Error ? value.message : "Unable to create the affiliated curriculum",
      );
    } finally {
      setSaving(false);
    }
  }

  async function submitAdditionalComponent(event: FormEvent, subjectId: string) {
    event.preventDefault();
    if (!subjectId) return;
    const existingTypes = components
      .filter((item) => item.curriculumSubjectId === subjectId && item.status === "ACTIVE")
      .map((item) => item.componentType);
    if (existingTypes.includes(additionalComponentType)) {
      setError(`${additionalComponentType} is already configured for this subject.`);
      return;
    }
    setSaving(true);
    setError(null);
    setNotice("");
    try {
      const created = await createSubjectComponent({
        curriculumSubjectId: subjectId,
        componentType: additionalComponentType,
        baselinePeriodsPerWeek: Number(additionalPeriods),
        preferredSessionLength: 1,
        workloadMultiplier: 1,
      });
      setComponents((current) => [...current, created]);
      setComponentSubjectId("");
      setAdditionalComponentType("PRACTICAL");
      setAdditionalPeriods("2");
      setNotice(`${additionalComponentType} component added.`);
    } catch (value) {
      setError(value instanceof Error ? value.message : "Unable to add subject component");
    } finally {
      setSaving(false);
    }
  }

  async function deactivateSubject(subjectId: string) {
    if (!window.confirm("Deactivate this curriculum subject and its active components?")) return;
    setError(null);
    try {
      const rows = components.filter(
        (item) => item.curriculumSubjectId === subjectId && item.status === "ACTIVE",
      );
      for (const item of rows)
        await deactivateSubjectComponent(item.id, "Removed from curriculum setup");
      await deactivateCurriculumSubject(subjectId, "Removed from curriculum setup");
      await load();
      setNotice("Curriculum subject was deactivated.");
    } catch (value) {
      setError(value instanceof Error ? value.message : "Unable to deactivate curriculum subject");
    }
  }

  async function updateCode(event: FormEvent, record: CurriculumSubject) {
    event.preventDefault();
    if (!canEditCodes || !editor || editor.id !== record.id || savingCode) return;
    const sequence = subjectLoadSequence.current;
    setSavingCode(true);
    setNotice("");
    setError(null);
    try {
      const updated = await saveCourseCode(record, editor.value);
      if (sequence !== subjectLoadSequence.current) return;
      setSubjects((current) => current.map((s) => (s.id === record.id ? updated : s)));
      setEditor(null);
      setNotice(updated.localSubjectCode ? "Course code saved." : "Course code removed.");
    } catch (err) {
      if (sequence === subjectLoadSequence.current)
        setError(err instanceof Error ? err.message : "Unable to update the course code.");
    } finally {
      setSavingCode(false);
    }
  }

  if (campusLoading || loading) return <LoadingState label="Loading curriculum and subjects" />;
  if (campusError) return <ErrorState message={campusError} />;
  if (!selectedCampus)
    return (
      <EmptyState
        title="Select a campus"
        description="Choose a campus to manage its curriculum subjects."
      />
    );
  if (loadError) return <ErrorState message={loadError} retry={() => void load()} />;

  return (
    <section className="space-y-5 rounded-xl border border-slate-200 bg-white p-5">
      <header>
        <h2 className="text-base font-bold text-slate-900">Curriculum & Subjects</h2>
        <p className="mt-1 text-xs text-slate-600">
          Add the subjects a class can teach here. Then assign them to sections and teachers in
          Class Setup.
        </p>
      </header>
      {error ? (
        <p role="alert" className="rounded-md bg-rose-50 p-3 text-xs text-rose-700">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p role="status" className="rounded-md bg-emerald-50 p-3 text-xs text-emerald-700">
          {notice}
        </p>
      ) : null}
      {!units.length ? (
        <EmptyState
          title="Academic setup is incomplete"
          description="Create an academic unit, program and class in Academic Setup before adding curriculum subjects."
        />
      ) : (
        <>
          {!programRows.length || !classRows.length ? (
            <EmptyState
              title="Add a program and class first"
              description="This campus has no class under the selected academic unit yet. Complete Academic Setup, then return here to add subjects."
            />
          ) : (
            <>
              <form
                onSubmit={(event) => void submit(event)}
                className="grid gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 md:grid-cols-2 xl:grid-cols-4"
              >
                <SelectField
                  label="Academic unit"
                  value={unitId}
                  onChange={(value) => void handleUnitChange(value)}
                  options={units.map((item) => ({ id: item.id, name: item.name }))}
                />
                <SelectField
                  label="Curriculum"
                  value={curriculumId}
                  onChange={(value) => {
                    setCurriculumId(value);
                    setError(null);
                    setLoadError(null);
                  }}
                  options={availableCurricula.map((item) => ({
                    id: item.id,
                    name:
                      item.authorityName && item.authorityName !== item.name
                        ? `${item.name} · ${item.authorityName}`
                        : item.name,
                  }))}
                />
                <SelectField
                  label="Program"
                  value={programId}
                  onChange={(value) => {
                    setProgramId(value);
                    setClassId(classes.find((item) => item.programId === value)?.id ?? "");
                    setError(null);
                    setLoadError(null);
                  }}
                  options={programRows}
                />
                <SelectField
                  label="Class / level"
                  value={classId}
                  onChange={(value) => {
                    setClassId(value);
                    setError(null);
                    setLoadError(null);
                  }}
                  options={classRows}
                />
                <div className="space-y-1.5">
                  <Label htmlFor="curriculum-subject-name">Subject name</Label>
                  <Input
                    id="curriculum-subject-name"
                    required
                    value={subjectName}
                    onChange={(event) => setSubjectName(event.target.value)}
                    placeholder="e.g. Mathematics"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="curriculum-course-code">Course code (optional)</Label>
                  <Input
                    id="curriculum-course-code"
                    value={courseCode}
                    maxLength={48}
                    onChange={(event) => setCourseCode(event.target.value)}
                    placeholder="e.g. MA101"
                  />
                </div>
                <SelectField
                  label="Category"
                  value={category}
                  onChange={(value) => setCategory(value as CurriculumSubject["subjectCategory"])}
                  options={[
                    { id: "CORE", name: "Core" },
                    { id: "LANGUAGE", name: "Language" },
                    { id: "ELECTIVE", name: "Elective" },
                    { id: "OPTIONAL", name: "Optional" },
                    { id: "ACTIVITY", name: "Activity" },
                  ]}
                />
                <SelectField
                  label="Teaching component"
                  value={componentType}
                  onChange={setComponentType}
                  options={[
                    "THEORY",
                    "LECTURE",
                    "PRACTICAL",
                    "LAB",
                    "TUTORIAL",
                    "PROJECT",
                    "SEMINAR",
                    "ACTIVITY",
                  ].map((item) => ({ id: item, name: item }))}
                />
                <div className="space-y-1.5">
                  <Label htmlFor="subject-periods">Periods per week</Label>
                  <Input
                    id="subject-periods"
                    type="number"
                    min="1"
                    max="40"
                    required
                    value={periods}
                    onChange={(event) => setPeriods(event.target.value)}
                  />
                </div>
                {selectedUnit && availableCurricula.length === 0 ? (
                  <div
                    role="status"
                    className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 md:col-span-2 xl:col-span-4"
                  >
                    <p className="text-xs text-amber-900">
                      No saved curriculum matches{" "}
                      {affiliationLabels[selectedUnit.curriculumOrAffiliationId] ??
                        selectedUnit.curriculumOrAffiliationId.replaceAll("_", " ")}{" "}
                      for this academic unit.
                    </p>
                    <Button
                      type="button"
                      variant="outline"
                      disabled={saving}
                      onClick={() => void createUnitCurriculum()}
                    >
                      <Plus size={14} />
                      Create{" "}
                      {affiliationLabels[selectedUnit.curriculumOrAffiliationId] ??
                        selectedUnit.curriculumOrAffiliationId.replaceAll("_", " ")}{" "}
                      curriculum
                    </Button>
                  </div>
                ) : null}
                <div className="md:col-span-2 xl:col-span-4 flex justify-end">
                  <Button
                    type="submit"
                    disabled={
                      saving ||
                      subjectsLoading ||
                      !selectedUnit ||
                      !selectedCurriculum ||
                      !programId ||
                      !classId
                    }
                  >
                    <Plus size={14} /> {saving ? "Adding subject…" : "Add curriculum subject"}
                  </Button>
                </div>
              </form>
              {subjectRows.some(({ record }) => record.curriculumId !== curriculumId) && (
                <p className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700">
                  This class also has subjects from a different curriculum. New subjects use the
                  selected curriculum.
                </p>
              )}
              <div className="overflow-x-auto rounded-lg border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-[10px] uppercase text-slate-500">
                    <tr>
                      <th className="p-3">Subject</th>
                      <th className="p-3">Category</th>
                      <th className="p-3">Components</th>
                      <th className="p-3">Periods / week</th>
                      <th className="p-3">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {subjectsLoading ? (
                      <tr>
                        <td className="p-6 text-center text-slate-500" colSpan={5}>
                          Loading curriculum subjects…
                        </td>
                      </tr>
                    ) : subjectRows.length ? (
                      subjectRows.map(({ subject, record, components: activeComponents }) => (
                        <Fragment key={record.id}>
                          <tr className="border-t border-slate-100">
                            <td className="p-3 font-semibold text-slate-900">
                              <span>{subject?.name ?? "Unlinked subject"}</span>
                              {record.curriculumId !== curriculumId && (
                                <span className="block text-xs font-normal text-slate-600">
                                  {curricula.find((item) => item.id === record.curriculumId)
                                    ?.name ?? "Previous curriculum"}
                                </span>
                              )}
                              {editor?.id === record.id && canEditCodes ? (
                                <form
                                  onSubmit={(event) => void updateCode(event, record)}
                                  className="mt-2 min-w-40 space-y-2"
                                >
                                  <Label htmlFor="edit-subject-code">Course code</Label>
                                  <Input
                                    id="edit-subject-code"
                                    maxLength={48}
                                    disabled={savingCode}
                                    value={editor.value}
                                    onChange={(event) =>
                                      setEditor({ id: record.id, value: event.target.value })
                                    }
                                    aria-describedby="subject-code-help"
                                  />
                                  <p
                                    id="subject-code-help"
                                    className="text-xs font-normal text-slate-600"
                                  >
                                    Leave blank to remove the code.
                                  </p>
                                  <div className="flex gap-1">
                                    <Button
                                      size="sm"
                                      disabled={
                                        savingCode ||
                                        editor.value.trim() === (record.localSubjectCode ?? "")
                                      }
                                      type="submit"
                                    >
                                      {savingCode ? "Saving…" : "Save code"}
                                    </Button>
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      disabled={savingCode}
                                      type="button"
                                      onClick={() => setEditor(null)}
                                    >
                                      Cancel
                                    </Button>
                                  </div>
                                </form>
                              ) : (
                                <div className="mt-1 flex flex-wrap items-center gap-x-2">
                                  {record.localSubjectCode && (
                                    <span className="font-mono text-slate-600">
                                      {record.localSubjectCode}
                                    </span>
                                  )}
                                  {canEditCodes && (
                                    <button
                                      type="button"
                                      className="min-h-8 rounded text-xs font-semibold text-brand-700 hover:underline focus-visible:outline-2 disabled:opacity-60"
                                      disabled={saving || savingCode || !!editor}
                                      aria-label={
                                        (record.localSubjectCode ? "Edit" : "Add") +
                                        " course code for " +
                                        (subject?.name ?? "subject")
                                      }
                                      onClick={() => {
                                        setError(null);
                                        setNotice("");
                                        setEditor({
                                          id: record.id,
                                          value: record.localSubjectCode ?? "",
                                        });
                                      }}
                                    >
                                      {record.localSubjectCode ? "Edit code" : "Add course code"}
                                    </button>
                                  )}
                                </div>
                              )}
                            </td>
                            <td className="p-3">{record.subjectCategory}</td>
                            <td className="p-3">
                              {activeComponents.map((item) => item.componentType).join(", ") ||
                                "None"}
                            </td>
                            <td className="p-3">
                              {activeComponents.reduce(
                                (sum, item) => sum + (item.baselinePeriodsPerWeek ?? 0),
                                0,
                              )}
                            </td>
                            <td className="p-3">
                              <div className="flex flex-wrap gap-2">
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  disabled={saving}
                                  onClick={() => {
                                    setComponentSubjectId((current) =>
                                      current === record.id ? "" : record.id,
                                    );
                                    setError(null);
                                  }}
                                >
                                  <Plus size={13} /> Add component
                                </Button>
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  disabled={saving}
                                  onClick={() => void deactivateSubject(record.id)}
                                >
                                  <Trash2 size={13} /> Deactivate
                                </Button>
                              </div>
                            </td>
                          </tr>
                          {componentSubjectId === record.id && (
                            <tr className="border-t border-slate-100 bg-slate-50">
                              <td className="p-3" colSpan={5}>
                                <form
                                  className="flex flex-wrap items-end gap-3"
                                  onSubmit={(event) =>
                                    void submitAdditionalComponent(event, record.id)
                                  }
                                >
                                  <div className="min-w-48 space-y-1.5">
                                    <Label htmlFor={`component-type-${record.id}`}>
                                      Teaching component
                                    </Label>
                                    <select
                                      id={`component-type-${record.id}`}
                                      value={additionalComponentType}
                                      onChange={(event) =>
                                        setAdditionalComponentType(event.target.value)
                                      }
                                      className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-xs"
                                    >
                                      {[
                                        "THEORY",
                                        "LECTURE",
                                        "PRACTICAL",
                                        "LAB",
                                        "TUTORIAL",
                                        "PROJECT",
                                        "SEMINAR",
                                        "ACTIVITY",
                                      ].map((item) => (
                                        <option key={item} value={item}>
                                          {item}
                                        </option>
                                      ))}
                                    </select>
                                  </div>
                                  <div className="w-36 space-y-1.5">
                                    <Label htmlFor={`component-periods-${record.id}`}>
                                      Periods per week
                                    </Label>
                                    <Input
                                      id={`component-periods-${record.id}`}
                                      type="number"
                                      min="1"
                                      max="40"
                                      required
                                      value={additionalPeriods}
                                      onChange={(event) => setAdditionalPeriods(event.target.value)}
                                    />
                                  </div>
                                  <Button type="submit" size="sm" disabled={saving}>
                                    {saving ? "Adding…" : "Save component"}
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    disabled={saving}
                                    onClick={() => setComponentSubjectId("")}
                                  >
                                    Cancel
                                  </Button>
                                </form>
                              </td>
                            </tr>
                          )}
                        </Fragment>
                      ))
                    ) : (
                      <tr>
                        <td className="p-6 text-center text-slate-500" colSpan={5}>
                          No curriculum subjects for this class yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </>
      )}
    </section>
  );
}

function SelectField({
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
  const id = label.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <select
        id={id}
        required
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-xs"
      >
        <option value="">Select {label.toLowerCase()}</option>
        {options.map((item) => (
          <option key={item.id} value={item.id}>
            {item.name}
          </option>
        ))}
      </select>
    </div>
  );
}
