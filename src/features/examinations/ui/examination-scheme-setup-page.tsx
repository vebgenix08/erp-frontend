import { Check, Pencil, Plus, RefreshCw, ShieldCheck, X } from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { listPrograms } from "../../academic-structure/api/academic-structure.api";
import type { Program } from "../../academic-structure/model/academic-structure.types";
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
  listExaminationSchemes,
  saveExaminationScheme,
  transitionExaminationScheme,
} from "../api/examinations.api";
import type {
  ExaminationApprovalRole,
  ExaminationAbsentTreatment,
  ExaminationExemptTreatment,
  ExaminationScheme,
  ExaminationScoringModel,
  ExaminationResultAggregation,
  ExaminationPassRule,
  ExaminationRoundingMode,
  ExaminationSchemeStatus,
  SaveExaminationSchemeInput,
} from "../model/examinations.types";

type SchemeComponentForm = {
  id: string;
  code: string;
  name: string;
  maximumMarks: string;
  passingMarks: string;
  weightagePercentage: string;
  mandatory: boolean;
};
type SchemeBandForm = {
  id: string;
  code: string;
  label: string;
  minimumPercentage: string;
  maximumPercentage: string;
  gradePoint: string;
};
type SchemeForm = {
  id?: string;
  expectedVersion?: number;
  name: string;
  programId: string;
  scoringModel: ExaminationScoringModel;
  resultAggregation: ExaminationResultAggregation | "";
  passRule: ExaminationPassRule;
  overallPassPercentage: string;
  decimalPlaces: string;
  roundingMode: ExaminationRoundingMode;
  components: SchemeComponentForm[];
  gradeBands: SchemeBandForm[];
  approvalRoles: ExaminationApprovalRole[];
  moderationRequired: boolean;
  absentTreatment: ExaminationAbsentTreatment;
  exemptTreatment: ExaminationExemptTreatment;
};

const approvalRoles: Array<[ExaminationApprovalRole, string]> = [
  ["PRINCIPAL", "Principal"],
  ["VICE_PRINCIPAL", "Vice Principal"],
  ["DEAN", "Dean"],
  ["HOD", "Head of Department"],
  ["ACADEMIC_COORDINATOR", "Academic Coordinator"],
  ["TENANT_ADMIN", "Tenant Administrator"],
];
const emptyForm = (): SchemeForm => ({
  name: "",
  programId: "",
  scoringModel: "MARKS",
  resultAggregation: "",
  passRule: "OVERALL",
  overallPassPercentage: "",
  decimalPlaces: "0",
  roundingMode: "HALF_UP",
  components: [],
  gradeBands: [],
  approvalRoles: [],
  moderationRequired: true,
  absentTreatment: "WITHHOLD",
  exemptTreatment: "WITHHOLD",
});
const schemeStatusLabel = (status: ExaminationSchemeStatus) =>
  status.charAt(0) + status.slice(1).toLowerCase();

export function ExaminationSchemeSetupPage() {
  const { session } = useSession();
  const { selectedCampus, loading: campusLoading } = useSelectedCampus();
  const { selectedAcademicYear, loading: yearLoading } = useSelectedAcademicYear();
  const isAdmin = ["TENANT_ADMIN", "ADMIN"].includes(session?.user.role ?? "");
  const canManage = isAdmin || hasSessionPermission(session, "academics.examination.manage");
  const [items, setItems] = useState<ExaminationScheme[]>([]);
  const [programs, setPrograms] = useState<Program[]>([]);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<"ALL" | ExaminationSchemeStatus>("ALL");
  const [form, setForm] = useState<SchemeForm>(emptyForm);
  const [formOpen, setFormOpen] = useState(false);
  const [deactivateTarget, setDeactivateTarget] = useState<ExaminationScheme | null>(null);
  const [deactivateReason, setDeactivateReason] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!selectedCampus || !selectedAcademicYear) {
      setItems([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [result, programRows] = await Promise.all([
        listExaminationSchemes({
          campusId: selectedCampus.id,
          academicYearId: selectedAcademicYear.id,
          ...(status === "ALL" ? {} : { status }),
          ...(search.trim() ? { search: search.trim() } : {}),
          page,
          pageSize,
        }),
        listPrograms(selectedCampus.id),
      ]);
      setItems(result.items);
      setTotal(result.total);
      setPrograms(programRows.filter((row) => row.status === "ACTIVE"));
    } catch (value) {
      setError(value instanceof Error ? value.message : "Could not load examination schemes");
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, search, selectedAcademicYear, selectedCampus, status]);
  useEffect(() => void load(), [load]);
  useEffect(() => setPage(1), [search, status, selectedCampus?.id, selectedAcademicYear?.id]);

  const beginCreate = () => {
    setForm(emptyForm());
    setFormError(null);
    setFormOpen(true);
  };
  const beginEdit = (scheme: ExaminationScheme) => {
    setForm({
      id: scheme.id,
      expectedVersion: scheme.version,
      name: scheme.name,
      programId: scheme.programId ?? "",
      scoringModel: scheme.scoringModel,
      resultAggregation: scheme.resultAggregation,
      passRule: scheme.passRule,
      overallPassPercentage: String(scheme.overallPassPercentage),
      decimalPlaces: String(scheme.decimalPlaces),
      roundingMode: scheme.roundingMode,
      components: scheme.components.map((row) => ({
        id: row.id,
        code: row.code,
        name: row.name,
        maximumMarks: String(row.maximumMarks),
        passingMarks: String(row.passingMarks),
        weightagePercentage: String(row.weightagePercentage),
        mandatory: row.mandatory,
      })),
      gradeBands: scheme.gradeBands.map((row) => ({
        id: row.id,
        code: row.code,
        label: row.label,
        minimumPercentage: String(row.minimumPercentage),
        maximumPercentage: String(row.maximumPercentage),
        gradePoint: row.gradePoint == null ? "" : String(row.gradePoint),
      })),
      approvalRoles: scheme.approvalRoles,
      moderationRequired: scheme.moderationRequired,
      absentTreatment: scheme.absentTreatment,
      exemptTreatment: scheme.exemptTreatment,
    });
    setFormError(null);
    setFormOpen(true);
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedCampus || !selectedAcademicYear) return;
    setBusy(true);
    setFormError(null);
    const payload: SaveExaminationSchemeInput = {
      ...(form.id ? { id: form.id, expectedVersion: form.expectedVersion } : {}),
      campusId: selectedCampus.id,
      academicYearId: selectedAcademicYear.id,
      ...(form.programId ? { programId: form.programId } : {}),
      name: form.name.trim(),
      scoringModel: form.scoringModel,
      resultAggregation: form.resultAggregation as ExaminationResultAggregation,
      passRule: form.passRule,
      overallPassPercentage: Number(form.overallPassPercentage || 0),
      decimalPlaces: Number(form.decimalPlaces),
      roundingMode: form.roundingMode,
      components: form.components.map((row) => ({
        ...row,
        maximumMarks: Number(row.maximumMarks),
        passingMarks: Number(row.passingMarks),
        weightagePercentage: Number(row.weightagePercentage),
      })),
      gradeBands: form.gradeBands.map((row) => ({
        id: row.id,
        code: row.code,
        label: row.label,
        minimumPercentage: Number(row.minimumPercentage),
        maximumPercentage: Number(row.maximumPercentage),
        ...(row.gradePoint.trim() ? { gradePoint: Number(row.gradePoint) } : {}),
      })),
      approvalRoles: form.approvalRoles,
      moderationRequired: form.moderationRequired,
      absentTreatment: form.absentTreatment,
      exemptTreatment: form.exemptTreatment,
    };
    try {
      await saveExaminationScheme(payload);
      setFormOpen(false);
      setSuccess(form.id ? "Draft scheme updated." : "Draft examination scheme created.");
      await load();
    } catch (value) {
      setFormError(
        value instanceof Error ? value.message : "Could not save this examination scheme",
      );
    } finally {
      setBusy(false);
    }
  };

  const activate = async (scheme: ExaminationScheme) => {
    setBusy(true);
    setError(null);
    try {
      await transitionExaminationScheme({
        id: scheme.id,
        action: "ACTIVATE",
        expectedVersion: scheme.version,
      });
      setSuccess(`${scheme.name} is active for new examination events.`);
      await load();
    } catch (value) {
      setError(value instanceof Error ? value.message : "Could not activate this scheme");
    } finally {
      setBusy(false);
    }
  };

  const deactivate = async () => {
    if (!deactivateTarget || !deactivateReason.trim()) return;
    setBusy(true);
    setError(null);
    try {
      await transitionExaminationScheme({
        id: deactivateTarget.id,
        action: "DEACTIVATE",
        expectedVersion: deactivateTarget.version,
        reason: deactivateReason.trim(),
      });
      setSuccess(
        `${deactivateTarget.name} was deactivated. Existing exam records retain their scheme version.`,
      );
      setDeactivateTarget(null);
      setDeactivateReason("");
      await load();
    } catch (value) {
      setError(value instanceof Error ? value.message : "Could not deactivate this scheme");
    } finally {
      setBusy(false);
    }
  };

  if (campusLoading || yearLoading || (loading && items.length === 0))
    return <LoadingState label="Loading examination schemes" />;
  if (!selectedCampus || !selectedAcademicYear)
    return (
      <EmptyState
        title="Select a campus and academic year"
        description="Examination schemes are configured for a specific academic year and campus."
      />
    );

  return (
    <section className="space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Examination schemes</h1>
          <p className="mt-1 text-sm text-slate-500">
            Configure marks, credits, pass rules, grade bands, moderation and result approval roles
            for {selectedCampus.name} · {selectedAcademicYear.name}. No level-specific formula is
            assumed.
          </p>
        </div>
        {canManage ? (
          <Button onClick={beginCreate}>
            <Plus /> New scheme
          </Button>
        ) : null}
      </header>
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
      <div className="flex flex-wrap gap-3 border-y border-slate-200 bg-white py-3">
        <Input
          className="w-full min-w-0 flex-1 sm:w-auto sm:min-w-56"
          aria-label="Search schemes"
          placeholder="Search scheme name"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <select
          aria-label="Scheme status"
          value={status}
          onChange={(event) => setStatus(event.target.value as typeof status)}
          className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm sm:w-auto"
        >
          <option value="ALL">All statuses</option>
          <option value="DRAFT">Draft</option>
          <option value="ACTIVE">Active</option>
          <option value="INACTIVE">Inactive</option>
        </select>
        <Button
          className="w-full sm:w-auto"
          variant="outline"
          onClick={() => void load()}
          disabled={loading}
        >
          <RefreshCw /> Refresh
        </Button>
      </div>
      {items.length ? (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <Table className="min-w-[900px]">
            <TableHeader>
              <TableRow>
                <TableHead>Scheme</TableHead>
                <TableHead>Scope</TableHead>
                <TableHead>Result rules</TableHead>
                <TableHead>Approvals</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((scheme) => (
                <TableRow key={scheme.id}>
                  <TableCell className="min-w-[220px]">
                    <div className="font-semibold text-slate-900">{scheme.name}</div>
                    <div className="mt-1 text-xs text-slate-500">
                      {scheme.scoringModel.replaceAll("_", " ")} ·{" "}
                      {scheme.resultAggregation.replaceAll("_", " ")} · version {scheme.version}
                    </div>
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    {scheme.programId
                      ? (programs.find((program) => program.id === scheme.programId)?.name ??
                        "Programme")
                      : "Campus default"}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    {scheme.components.length} component{scheme.components.length === 1 ? "" : "s"}{" "}
                    · {scheme.gradeBands.length} grade bands
                    <div className="mt-1 text-xs text-slate-500">
                      {scheme.passRule === "EACH_COMPONENT"
                        ? "Pass each required component"
                        : `${scheme.overallPassPercentage}% overall threshold`}
                    </div>
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    {scheme.approvalRoles.map((role) => role.replaceAll("_", " ")).join(" → ")}
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        scheme.status === "ACTIVE"
                          ? "success"
                          : scheme.status === "INACTIVE"
                            ? "secondary"
                            : "warning"
                      }
                    >
                      {schemeStatusLabel(scheme.status)}
                    </Badge>
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-right">
                    <div className="flex justify-end gap-2">
                      {scheme.status === "DRAFT" && canManage ? (
                        <>
                          <Button variant="outline" size="sm" onClick={() => beginEdit(scheme)}>
                            <Pencil /> Edit
                          </Button>
                          <Button size="sm" disabled={busy} onClick={() => void activate(scheme)}>
                            <Check /> Activate
                          </Button>
                        </>
                      ) : null}
                      {scheme.status === "ACTIVE" && canManage ? (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setDeactivateTarget(scheme)}
                        >
                          <X /> Deactivate
                        </Button>
                      ) : null}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <ServerPagination
            page={page}
            pageSize={pageSize}
            total={total}
            onPageChange={setPage}
            onPageSizeChange={(value) => {
              setPageSize(value);
              setPage(1);
            }}
          />
        </div>
      ) : error ? (
        <ErrorState message={error} retry={() => void load()} />
      ) : (
        <EmptyState
          title="No examination schemes configured"
          description="Create a scheme for the correct programme and academic year before validating an exam timetable."
          action={
            canManage ? (
              <Button onClick={beginCreate}>
                <Plus /> Create scheme
              </Button>
            ) : undefined
          }
        />
      )}

      <Modal
        open={formOpen}
        onClose={() => !busy && setFormOpen(false)}
        title={form.id ? "Edit draft scheme" : "Create examination scheme"}
        description="The scheme stores institution-configured rules. It never changes an existing activated scheme or published result."
        className="sm:max-w-5xl"
      >
        <form onSubmit={(event) => void submit(event)} className="space-y-5">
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
              <Label htmlFor="scheme-name">Scheme name</Label>
              <Input
                id="scheme-name"
                required
                maxLength={120}
                value={form.name}
                onChange={(event) =>
                  setForm((current) => ({ ...current, name: event.target.value }))
                }
                placeholder="Example: BSc Semester examination rules"
              />
            </div>
            <div>
              <Label htmlFor="scheme-program">Programme scope</Label>
              <select
                id="scheme-program"
                value={form.programId}
                onChange={(event) =>
                  setForm((current) => ({ ...current, programId: event.target.value }))
                }
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
              >
                <option value="">Campus default (all programmes)</option>
                {programs.map((program) => (
                  <option key={program.id} value={program.id}>
                    {program.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <Label htmlFor="scheme-model">Result model</Label>
              <select
                id="scheme-model"
                value={form.scoringModel}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    scoringModel: event.target.value as ExaminationScoringModel,
                  }))
                }
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
              >
                <option value="MARKS">Marks and grades</option>
                <option value="CREDITS">Credits and grades</option>
                <option value="PASS_FAIL">Pass or fail</option>
              </select>
            </div>
            <div>
              <Label htmlFor="scheme-pass-rule">Pass rule</Label>
              <select
                id="scheme-pass-rule"
                value={form.passRule}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    passRule: event.target.value as ExaminationPassRule,
                  }))
                }
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
              >
                <option value="OVERALL">Overall threshold</option>
                <option value="EACH_COMPONENT">Pass every required component</option>
              </select>
            </div>
            <div>
              <Label htmlFor="scheme-result-aggregation">Overall calculation</Label>
              <select
                id="scheme-result-aggregation"
                required
                value={form.resultAggregation}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    resultAggregation: event.target.value as ExaminationResultAggregation | "",
                  }))
                }
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
              >
                <option value="">Choose how subjects are combined</option>
                <option value="EQUAL_SUBJECT">Average each subject equally</option>
                <option value="TOTAL_MARKS">Combine obtained and maximum marks</option>
                <option value="CREDIT_WEIGHTED">Weight subjects by course credits</option>
              </select>
              <p className="mt-1 text-xs text-slate-500">
                Choose the institution's approved rule. Credit-weighted calculation requires credits
                on every subject.
              </p>
            </div>
            <div>
              <Label htmlFor="scheme-overall-pass">Overall pass threshold (%)</Label>
              <Input
                id="scheme-overall-pass"
                type="number"
                min="0"
                max="100"
                step="0.01"
                value={form.overallPassPercentage}
                onChange={(event) =>
                  setForm((current) => ({ ...current, overallPassPercentage: event.target.value }))
                }
              />
            </div>
            <div>
              <Label htmlFor="scheme-decimals">Result decimal places</Label>
              <Input
                id="scheme-decimals"
                type="number"
                min="0"
                max="4"
                step="1"
                required
                value={form.decimalPlaces}
                onChange={(event) =>
                  setForm((current) => ({ ...current, decimalPlaces: event.target.value }))
                }
              />
            </div>
            <div>
              <Label htmlFor="scheme-rounding">Rounding rule</Label>
              <select
                id="scheme-rounding"
                value={form.roundingMode}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    roundingMode: event.target.value as ExaminationRoundingMode,
                  }))
                }
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
              >
                <option value="HALF_UP">Half up</option>
                <option value="HALF_EVEN">Half to even</option>
                <option value="DOWN">Round down</option>
                <option value="UP">Round up</option>
              </select>
            </div>
            <div>
              <Label htmlFor="scheme-absent-treatment">Absent candidate result</Label>
              <select
                id="scheme-absent-treatment"
                value={form.absentTreatment}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    absentTreatment: event.target.value as ExaminationAbsentTreatment,
                  }))
                }
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
              >
                <option value="WITHHOLD">Withhold result until reviewed</option>
                <option value="ZERO">Count as zero marks</option>
              </select>
              <p className="mt-1 text-xs text-slate-500">
                This follows the institution's configured policy. Withheld is the safe default.
              </p>
            </div>
            <div>
              <Label htmlFor="scheme-exempt-treatment">Exempt candidate result</Label>
              <select
                id="scheme-exempt-treatment"
                value={form.exemptTreatment}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    exemptTreatment: event.target.value as ExaminationExemptTreatment,
                  }))
                }
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
              >
                <option value="WITHHOLD">Withhold result until reviewed</option>
                <option value="EXCLUDE">Exclude the exempt component</option>
                <option value="ZERO">Count as zero marks</option>
              </select>
            </div>
          </div>

          <fieldset className="space-y-3 rounded-xl border border-slate-200 p-3">
            <legend className="px-1 text-sm font-semibold">Assessment components</legend>
            <p className="text-xs text-slate-500">
              Component weights must total 100%. Pass marks and weights are saved with the scheme
              version.
            </p>
            {form.components.map((component, index) => (
              <div
                key={component.id}
                className="grid gap-2 rounded-lg bg-slate-50 p-3 sm:grid-cols-6"
              >
                <div>
                  <Label htmlFor={`component-code-${index}`}>Code</Label>
                  <Input
                    id={`component-code-${index}`}
                    required
                    value={component.code}
                    onChange={(event) =>
                      updateComponent(setForm, index, "code", event.target.value)
                    }
                  />
                </div>
                <div className="sm:col-span-2">
                  <Label htmlFor={`component-name-${index}`}>Component</Label>
                  <Input
                    id={`component-name-${index}`}
                    required
                    value={component.name}
                    onChange={(event) =>
                      updateComponent(setForm, index, "name", event.target.value)
                    }
                  />
                </div>
                <div>
                  <Label htmlFor={`component-max-${index}`}>Maximum marks</Label>
                  <Input
                    id={`component-max-${index}`}
                    required
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={component.maximumMarks}
                    onChange={(event) =>
                      updateComponent(setForm, index, "maximumMarks", event.target.value)
                    }
                  />
                </div>
                <div>
                  <Label htmlFor={`component-pass-${index}`}>Pass marks</Label>
                  <Input
                    id={`component-pass-${index}`}
                    required
                    type="number"
                    min="0"
                    step="0.01"
                    value={component.passingMarks}
                    onChange={(event) =>
                      updateComponent(setForm, index, "passingMarks", event.target.value)
                    }
                  />
                </div>
                <div>
                  <Label htmlFor={`component-weight-${index}`}>Weight (%)</Label>
                  <Input
                    id={`component-weight-${index}`}
                    required
                    type="number"
                    min="0"
                    max="100"
                    step="0.01"
                    value={component.weightagePercentage}
                    onChange={(event) =>
                      updateComponent(setForm, index, "weightagePercentage", event.target.value)
                    }
                  />
                </div>
                <div className="flex items-center gap-2 sm:col-span-5">
                  <input
                    id={`component-required-${index}`}
                    type="checkbox"
                    checked={component.mandatory}
                    onChange={(event) =>
                      updateComponent(setForm, index, "mandatory", event.target.checked)
                    }
                  />
                  <Label htmlFor={`component-required-${index}`}>Required for passing</Label>
                </div>
                <div className="flex justify-end sm:col-span-1">
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() =>
                      setForm((current) => ({
                        ...current,
                        components: current.components.filter((_, rowIndex) => rowIndex !== index),
                      }))
                    }
                  >
                    <X /> Remove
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
                  components: [
                    ...current.components,
                    {
                      id: crypto.randomUUID(),
                      code: "",
                      name: "",
                      maximumMarks: "",
                      passingMarks: "",
                      weightagePercentage: "",
                      mandatory: true,
                    },
                  ],
                }))
              }
            >
              <Plus /> Add component
            </Button>
          </fieldset>

          {form.scoringModel !== "PASS_FAIL" ? (
            <fieldset className="space-y-3 rounded-xl border border-slate-200 p-3">
              <legend className="px-1 text-sm font-semibold">Grade bands</legend>
              <p className="text-xs text-slate-500">
                Bands must cover 0–100%, without overlap or gaps.
              </p>
              {form.gradeBands.map((band, index) => (
                <div key={band.id} className="grid gap-2 rounded-lg bg-slate-50 p-3 sm:grid-cols-6">
                  <div>
                    <Label htmlFor={`grade-code-${index}`}>Grade code</Label>
                    <Input
                      id={`grade-code-${index}`}
                      required
                      value={band.code}
                      onChange={(event) => updateBand(setForm, index, "code", event.target.value)}
                    />
                  </div>
                  <div>
                    <Label htmlFor={`grade-label-${index}`}>Label</Label>
                    <Input
                      id={`grade-label-${index}`}
                      required
                      value={band.label}
                      onChange={(event) => updateBand(setForm, index, "label", event.target.value)}
                    />
                  </div>
                  <div>
                    <Label htmlFor={`grade-min-${index}`}>From %</Label>
                    <Input
                      id={`grade-min-${index}`}
                      required
                      type="number"
                      min="0"
                      max="100"
                      step="0.01"
                      value={band.minimumPercentage}
                      onChange={(event) =>
                        updateBand(setForm, index, "minimumPercentage", event.target.value)
                      }
                    />
                  </div>
                  <div>
                    <Label htmlFor={`grade-max-${index}`}>To %</Label>
                    <Input
                      id={`grade-max-${index}`}
                      required
                      type="number"
                      min="0"
                      max="100"
                      step="0.01"
                      value={band.maximumPercentage}
                      onChange={(event) =>
                        updateBand(setForm, index, "maximumPercentage", event.target.value)
                      }
                    />
                  </div>
                  <div>
                    <Label htmlFor={`grade-point-${index}`}>Grade point (optional)</Label>
                    <Input
                      id={`grade-point-${index}`}
                      type="number"
                      min="0"
                      max="100"
                      step="0.01"
                      value={band.gradePoint}
                      onChange={(event) =>
                        updateBand(setForm, index, "gradePoint", event.target.value)
                      }
                    />
                  </div>
                  <div className="flex items-end justify-end">
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() =>
                        setForm((current) => ({
                          ...current,
                          gradeBands: current.gradeBands.filter(
                            (_, rowIndex) => rowIndex !== index,
                          ),
                        }))
                      }
                    >
                      <X /> Remove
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
                    gradeBands: [
                      ...current.gradeBands,
                      {
                        id: crypto.randomUUID(),
                        code: "",
                        label: "",
                        minimumPercentage: "",
                        maximumPercentage: "",
                        gradePoint: "",
                      },
                    ],
                  }))
                }
              >
                <Plus /> Add grade band
              </Button>
            </fieldset>
          ) : null}

          <fieldset className="space-y-2 rounded-xl border border-slate-200 p-3">
            <legend className="px-1 text-sm font-semibold">Result approval steps</legend>
            <p className="text-xs text-slate-500">
              Select the roles that must approve, in sequence. The order below is the approval
              order.
            </p>
            <div className="grid gap-2 sm:grid-cols-2">
              {approvalRoles.map(([role, label]) => (
                <label key={role} className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={form.approvalRoles.includes(role)}
                    onChange={() =>
                      setForm((current) => ({
                        ...current,
                        approvalRoles: current.approvalRoles.includes(role)
                          ? current.approvalRoles.filter((item) => item !== role)
                          : [...current.approvalRoles, role],
                      }))
                    }
                  />
                  {label}
                </label>
              ))}
            </div>
            <label className="mt-2 flex items-center gap-2 border-t border-slate-100 pt-3 text-sm">
              <input
                type="checkbox"
                checked={form.moderationRequired}
                onChange={(event) =>
                  setForm((current) => ({ ...current, moderationRequired: event.target.checked }))
                }
              />
              <span>
                <ShieldCheck size={14} className="mr-1 inline" />
                Require moderation before result approval
              </span>
            </label>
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
            <Button type="submit" disabled={busy}>
              {busy ? "Saving…" : "Save draft scheme"}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(deactivateTarget)}
        onClose={() => !busy && setDeactivateTarget(null)}
        title="Deactivate examination scheme"
        description="New exams will not be able to select this scheme. Existing exam and result versions keep their history."
      >
        <div className="space-y-3">
          <div>
            <Label htmlFor="scheme-deactivate-reason">Reason</Label>
            <Input
              id="scheme-deactivate-reason"
              required
              maxLength={300}
              value={deactivateReason}
              onChange={(event) => setDeactivateReason(event.target.value)}
              placeholder="Why is this scheme being retired?"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setDeactivateTarget(null)} disabled={busy}>
              Back
            </Button>
            <Button
              variant="destructive"
              onClick={() => void deactivate()}
              disabled={busy || !deactivateReason.trim()}
            >
              {busy ? "Deactivating…" : "Deactivate"}
            </Button>
          </div>
        </div>
      </Modal>
    </section>
  );
}

function updateComponent<K extends keyof SchemeComponentForm>(
  setForm: React.Dispatch<React.SetStateAction<SchemeForm>>,
  index: number,
  key: K,
  value: SchemeComponentForm[K],
) {
  setForm((current) => ({
    ...current,
    components: current.components.map((row, rowIndex) =>
      rowIndex === index ? { ...row, [key]: value } : row,
    ),
  }));
}
function updateBand<K extends keyof SchemeBandForm>(
  setForm: React.Dispatch<React.SetStateAction<SchemeForm>>,
  index: number,
  key: K,
  value: SchemeBandForm[K],
) {
  setForm((current) => ({
    ...current,
    gradeBands: current.gradeBands.map((row, rowIndex) =>
      rowIndex === index ? { ...row, [key]: value } : row,
    ),
  }));
}
