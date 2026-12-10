import { useEffect, useMemo, useState, type FormEvent } from "react";
import { hasSessionPermission } from "../../session/api/session.api";
import { useSession } from "../../session/model/session-provider";
import { addAcademicResponsibility } from "../../academic-planning/api/academic-planning.api";
import { listPrograms } from "../../academic-structure/api/academic-structure.api";
import type { Program } from "../../academic-structure/model/academic-structure.types";
import { useSelectedAcademicYear } from "../../tenant-settings/model/selected-academic-year-provider";
import type { Campus } from "../../tenant-settings/model/settings.types";
import { Button } from "../../../shared/ui/button";

const fieldClass =
  "mt-1 h-9 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-800 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100 disabled:bg-slate-100";

function dateField(value: string | undefined) {
  if (!value) return "";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "";
  const year = parsed.getFullYear();
  const month = String(parsed.getMonth() + 1).padStart(2, "0");
  const day = String(parsed.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function dateTime(value: string, endOfDay = false) {
  return new Date(`${value}T${endOfDay ? "23:59:59.999" : "00:00:00.000"}`).toISOString();
}

interface Props {
  employeeId: string;
  employeeCampusIds: string[];
  campuses: Campus[];
  onSaved: () => Promise<void>;
}

export function AcademicResponsibilityAssignment({
  employeeId,
  employeeCampusIds,
  campuses,
  onSaved,
}: Props) {
  const { session } = useSession();
  const { selectedAcademicYear } = useSelectedAcademicYear();
  const canManage = hasSessionPermission(session, "academics.faculty-planning.manage");
  const availableCampuses = useMemo(
    () => campuses.filter((campus) => employeeCampusIds.includes(campus.id)),
    [campuses, employeeCampusIds],
  );
  const [campusId, setCampusId] = useState(availableCampuses[0]?.id ?? "");
  const [programs, setPrograms] = useState<Program[]>([]);
  const [programId, setProgramId] = useState("");
  const [responsibilityType, setResponsibilityType] = useState<"HOD" | "PROGRAM_COORDINATOR">(
    "HOD",
  );
  const [effectiveFrom, setEffectiveFrom] = useState("");
  const [effectiveUntil, setEffectiveUntil] = useState("");
  const [loadingPrograms, setLoadingPrograms] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!availableCampuses.some((campus) => campus.id === campusId))
      setCampusId(availableCampuses[0]?.id ?? "");
  }, [availableCampuses, campusId]);

  useEffect(() => {
    if (!canManage) return;
    if (!campusId) {
      setPrograms([]);
      setProgramId("");
      return;
    }
    let active = true;
    setLoadingPrograms(true);
    void listPrograms(campusId)
      .then((rows) => {
        if (!active) return;
        const available = rows.filter((program) => program.status === "ACTIVE");
        setPrograms(available);
        setProgramId((current) =>
          available.some((program) => program.id === current) ? current : "",
        );
      })
      .catch((value) => {
        if (active)
          setError(value instanceof Error ? value.message : "Unable to load campus programs");
      })
      .finally(() => {
        if (active) setLoadingPrograms(false);
      });
    return () => {
      active = false;
    };
  }, [canManage, campusId]);

  useEffect(() => {
    setEffectiveFrom(dateField(selectedAcademicYear?.startDate));
    setEffectiveUntil(dateField(selectedAcademicYear?.endDate));
  }, [selectedAcademicYear?.id, selectedAcademicYear?.startDate, selectedAcademicYear?.endDate]);

  if (!canManage) return null;

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedAcademicYear || !campusId || !programId || !effectiveFrom || !effectiveUntil)
      return;
    setBusy(true);
    setError(null);
    setSaved(false);
    try {
      await addAcademicResponsibility({
        employeeId,
        campusId,
        academicYearId: selectedAcademicYear.id,
        responsibilityType,
        programId,
        effectiveFrom: dateTime(effectiveFrom),
        effectiveUntil: dateTime(effectiveUntil, true),
      });
      setSaved(true);
      void onSaved().catch(() =>
        setError(
          "The responsibility was saved, but this profile could not refresh. Reload to verify.",
        ),
      );
    } catch (value) {
      setError(value instanceof Error ? value.message : "Unable to save academic responsibility");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form
      className="rounded-lg border border-slate-200 bg-slate-50/70 p-4"
      onSubmit={(event) => void submit(event)}
    >
      <div className="mb-3">
        <h4 className="text-xs font-bold text-slate-900">Assign program responsibility</h4>
        <p className="mt-1 text-xs text-slate-500">
          HOD and Program Coordinator workspaces are limited to the selected program and date range.
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-xs font-semibold text-slate-700">
          Campus
          <select
            aria-label="Responsibility campus"
            className={fieldClass}
            value={campusId}
            disabled={busy || availableCampuses.length === 0}
            onChange={(event) => {
              setCampusId(event.target.value);
              setError(null);
              setSaved(false);
            }}
          >
            {availableCampuses.map((campus) => (
              <option key={campus.id} value={campus.id}>
                {campus.name}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs font-semibold text-slate-700">
          Academic year
          <input
            className={fieldClass}
            value={selectedAcademicYear?.name ?? "No academic year selected"}
            readOnly
            aria-label="Responsibility academic year"
          />
        </label>
        <label className="text-xs font-semibold text-slate-700">
          Responsibility
          <select
            className={fieldClass}
            value={responsibilityType}
            disabled={busy}
            onChange={(event) =>
              setResponsibilityType(event.target.value as typeof responsibilityType)
            }
          >
            <option value="HOD">Head of Department</option>
            <option value="PROGRAM_COORDINATOR">Program Coordinator</option>
          </select>
        </label>
        <label className="text-xs font-semibold text-slate-700">
          Program
          <select
            className={fieldClass}
            value={programId}
            disabled={busy || loadingPrograms || programs.length === 0}
            required
            onChange={(event) => setProgramId(event.target.value)}
          >
            <option value="">{loadingPrograms ? "Loading programs…" : "Select program"}</option>
            {programs.map((program) => (
              <option key={program.id} value={program.id}>
                {program.name}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs font-semibold text-slate-700">
          Effective from
          <input
            className={fieldClass}
            type="date"
            value={effectiveFrom}
            required
            disabled={busy}
            onChange={(event) => setEffectiveFrom(event.target.value)}
          />
        </label>
        <label className="text-xs font-semibold text-slate-700">
          Effective until
          <input
            className={fieldClass}
            type="date"
            value={effectiveUntil}
            min={effectiveFrom}
            required
            disabled={busy}
            onChange={(event) => setEffectiveUntil(event.target.value)}
          />
        </label>
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-slate-500">
          Access ends automatically on the end date. The assignment remains in the audit history.
        </p>
        <Button
          type="submit"
          size="sm"
          disabled={
            busy ||
            !selectedAcademicYear ||
            !campusId ||
            !programId ||
            !effectiveFrom ||
            !effectiveUntil
          }
        >
          {busy ? "Saving…" : "Assign responsibility"}
        </Button>
      </div>
      {error && (
        <p className="mt-2 text-xs font-medium text-rose-700" role="alert">
          {error}
        </p>
      )}
      {saved && (
        <p className="mt-2 text-xs font-medium text-emerald-700" role="status">
          Responsibility assigned.
        </p>
      )}
    </form>
  );
}
