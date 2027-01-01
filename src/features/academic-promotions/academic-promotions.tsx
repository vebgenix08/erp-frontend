import { TransferCredit } from "../finance/ui/transfer-credit";
import { formatAppDate } from "../../shared/lib/date-format";
import { isNextClass, studyLevel } from "./study-level";
import { useState, useEffect, useRef } from "react";
import { ArrowRight, CheckCircle2, RefreshCw } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Button } from "../../shared/ui/button";
import { Input } from "../../shared/ui/input";
import { ModernSelect } from "../../shared/ui/select";
import { Modal } from "../../shared/ui/modal";
import { LoadingState, ErrorState } from "../../shared/ui/page-state";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableCell,
  TableHead,
} from "../../shared/ui/table";
import { friendlyApiMessage } from "../../shared/api/api-error";
import { hasSessionPermission } from "../session/api/session.api";
import { useSession } from "../session/model/session-provider";
import { listCampusAcademicUnits } from "../tenant-settings/api/settings.api";
import { useSelectedCampus } from "../tenant-settings/model/selected-campus-provider";
import { useSelectedAcademicYear } from "../tenant-settings/model/selected-academic-year-provider";
import {
  listPrograms,
  listClasses,
  listSections,
} from "../academic-structure/api/academic-structure.api";
import {
  academicClassOptionLabel,
  withProgramContext,
} from "../academic-structure/model/class-options";
import { getFeeConfiguration } from "../finance/api/fee-configuration.api";
import { changeStudentEnrollment } from "../students/api/students.api";
import {
  nextYear,
  yearLabel,
  roster,
  feeSummary,
  studentCharges,
  feesThrough,
  planSections,
  countSections,
  destinationSizes,
  sameSizes,
  money,
  placementFee,
  type Candidate,
  type Outcome,
} from "./promotion";
const field = "grid min-w-0 content-start gap-1.5 text-xs font-semibold text-slate-600";
const noSection = "Section pending";
const option = (r: { id: string; name: string }) => ({ value: r.id, label: r.name });
const outcomes = [
  { value: "PROMOTE", label: "Promote" },
  { value: "REPEAT", label: "Repeat" },
  { value: "CUSTOM", label: "Custom placement" },
];
async function structure(campusId: string, yearId: string, readSetup: boolean) {
  const [units, programs, classes, sections, config] = await Promise.all([
    listCampusAcademicUnits(campusId),
    listPrograms(campusId),
    listClasses(campusId),
    listSections(campusId),
    readSetup ? getFeeConfiguration(campusId, yearId).catch(() => undefined) : undefined,
  ]);
  const eligible = programs.filter(
    (p) =>
      p.status === "ACTIVE" &&
      units.some(
        (u) =>
          u.status === "ACTIVE" && u.id === p.academicUnitId && ["SCHOOL", "PU"].includes(u.type),
      ),
  );
  const choices = withProgramContext(
    classes.filter((c) => c.status === "ACTIVE" && eligible.some((p) => p.id === c.programId)),
    eligible,
  );
  const idsFor = (type: string) =>
    new Set(
      eligible
        .filter((p) => units.some((u) => u.id === p.academicUnitId && u.type === type))
        .map((p) => p.id),
    );
  return {
    schoolPrograms: idsFor("SCHOOL"),
    puPrograms: idsFor("PU"),
    choices,
    sections: sections.filter((s) => s.status === "ACTIVE"),
    config,
  };
}
type Setup = Awaited<ReturnType<typeof structure>>;
export function AcademicPromotions() {
  const { session } = useSession();
  const { selectedCampus } = useSelectedCampus();
  const { academicYears, selectedAcademicYear: source } = useSelectedAcademicYear();
  const target = source && nextYear(academicYears, source);
  if (
    !hasSessionPermission(session, "academics.enrollment.create") ||
    !hasSessionPermission(session, "academics.student.read")
  )
    return (
      <ErrorState message="Ask your administrator for permission to manage academic placements." />
    );
  return (
    <section className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Academic promotion</h1>
          <p className="mt-1 text-sm text-slate-600">{selectedCampus?.name} · School and PU</p>
        </div>
        {source && target && (
          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold">
            <span>
              {yearLabel(source)}
              <small className="block text-slate-500">
                {formatAppDate(source.startDate)} – {formatAppDate(source.endDate)}
              </small>
            </span>
            <ArrowRight size={16} className="text-slate-400" />
            <span>
              {yearLabel(target)}
              <small className="block text-slate-500">
                {formatAppDate(target.startDate)} – {formatAppDate(target.endDate)}
              </small>
            </span>
            {target.status === "DRAFT" && (
              <span className="rounded-md bg-amber-50 px-2 py-1 text-xs text-amber-800">Draft</span>
            )}
          </div>
        )}
      </header>
      {!selectedCampus || !source ? (
        <p>Select a campus and academic year.</p>
      ) : !target ? (
        <p className="rounded-xl border bg-white p-6 text-sm">
          No following year is available. Select the students’ current year above, or create the
          next year in Academic Setup.
        </p>
      ) : (
        <Worklist
          key={[selectedCampus.id, source.id, target.id].join("/")}
          campusId={selectedCampus.id}
          source={source.id}
          target={target.id}
          startLabel={yearLabel(source)}
          endLabel={yearLabel(target)}
          readSetup={hasSessionPermission(session, "finance.fee-configuration.read")}
          readFees={hasSessionPermission(session, "finance.fee-order.read")}
        />
      )}
    </section>
  );
}
type Props = {
  campusId: string;
  source: string;
  target: string;
  startLabel: string;
  endLabel: string;
  readFees: boolean;
  readSetup: boolean;
};
function Worklist(props: Props) {
  const { campusId, target, readSetup } = props;
  const [setup, setSetup] = useState<Setup>(),
    [problem, setProblem] = useState(""),
    [version, reload] = useState(0);
  const [current, setCurrent] = useState(""),
    [section, setSection] = useState(""),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    let active = true;
    setProblem("");
    setSetup(undefined);
    void structure(campusId, target, readSetup)
      .then((r) => {
        if (active) setSetup(r);
      })
      .catch((e) => {
        if (active) setProblem(friendlyApiMessage(e));
      });
    return () => {
      active = false;
    };
  }, [campusId, target, readSetup, version]);
  if (problem) return <ErrorState message={problem} retry={() => reload(version + 1)} />;
  if (!setup) return <LoadingState label="Loading classes" />;
  if (!setup.choices.length)
    return (
      <p className="rounded-xl border bg-white p-6 text-sm">
        No active school or PU classes in this campus. Manage college semesters under Degree
        batches.
      </p>
    );
  const sections = setup.sections.filter((s) => s.classId === current);
  return (
    <>
      <div className="flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <label className={field + " flex-1 basis-52"}>
          Current class
          <ModernSelect
            aria-label="Current class"
            disabled={busy}
            placeholder="Select class"
            value={current}
            onValueChange={(v) => {
              setCurrent(v);
              setSection("");
            }}
            options={setup.choices.map((c) => ({
              value: c.id,
              label: academicClassOptionLabel(c),
            }))}
          />
        </label>
        <label className={field + " flex-1 basis-52"}>
          Current section
          <ModernSelect
            aria-label="Current section"
            disabled={busy || !current}
            value={section}
            onValueChange={setSection}
            options={[
              { value: "", label: "All sections" },
              ...sections.map(option),
              { value: "pending", label: noSection },
            ]}
          />
        </label>
        <Button variant="outline" disabled={busy} onClick={() => reload(version + 1)}>
          <RefreshCw size={15} />
          Refresh
        </Button>
      </div>
      {current ? (
        <Group
          key={current + ":" + section}
          {...props}
          setup={setup}
          current={current}
          section={section}
          busy={busy}
          setBusy={setBusy}
        />
      ) : (
        <p className="rounded-xl border border-dashed bg-white px-6 py-12 text-center text-sm text-slate-600">
          Select a class to review students, prior balances and next-year fees.
        </p>
      )}
    </>
  );
}
type RunResult = { ok: boolean; message: string };
function Group({
  campusId,
  source,
  target,
  readFees,
  readSetup,
  startLabel,
  endLabel,
  setup,
  current,
  section,
  busy,
  setBusy,
}: Props & {
  setup: Setup;
  current: string;
  section: string;
  busy: boolean;
  setBusy: (v: boolean) => void;
}) {
  const navigate = useNavigate();
  const { selectAcademicYear, academicYears } = useSelectedAcademicYear();
  const { session } = useSession();
  const { campuses, selectCampus } = useSelectedCampus();
  const [destinationCampus, setDestinationCampus] = useState(campusId);
  const [external, setExternal] = useState<Setup>();
  const [campusError, setCampusError] = useState("");
  const [repeats, setRepeats] = useState<string[]>([]);
  const [dues, setDues] = useState("include");
  const [attempt, retryCampus] = useState(0);
  const [runMessage, setRunMessage] = useState("");
  const cross = destinationCampus !== campusId;
  const destinationSetup = cross ? external : setup;
  const campusName = campuses.find((c) => c.id === destinationCampus)?.name;
  useEffect(() => {
    if (!cross) return;
    let active = true;
    void structure(destinationCampus, target, readSetup)
      .then((value) => {
        if (active) setExternal(value);
      })
      .catch((e) => {
        if (active) setCampusError(friendlyApiMessage(e));
      });
    return () => {
      active = false;
    };
  }, [destinationCampus, cross, target, readSetup, attempt]);
  const [checkingOrders, setCheckingOrders] = useState(false);
  const [students, setStudents] = useState<Candidate[]>(),
    [problem, setProblem] = useState(""),
    [query, setQuery] = useState("");
  const [fees, setFees] = useState<ReturnType<typeof feeSummary>>(),
    [existing, setExisting] = useState<ReturnType<typeof feeSummary>>();
  const [ids, setIds] = useState<string[]>([]),
    [outcome, setOutcome] = useState<Outcome>("PROMOTE"),
    [dest, setDest] = useState(""),
    [destSection, setDestSection] = useState(""),
    [reason, setReason] = useState("");
  const [review, setReview] = useState(false),
    [confirmed, setConfirmed] = useState(false),
    [results, setResults] = useState<Record<string, RunResult>>({});
  const mixed = destSection === "mixed";
  const classToCount = outcome === "REPEAT" ? current : dest;
  const balanceKey =
    mixed && classToCount ? [destinationCampus, target, classToCount].join("/") : undefined;
  const [snapshot, setSnapshot] = useState<{ key: string; counts: Map<string, number> }>();
  const [sizeIssue, setSizeIssue] = useState("");
  const [countVersion, refreshCounts] = useState(0);
  const counts = balanceKey && snapshot?.key === balanceKey ? snapshot.counts : undefined;
  useEffect(() => {
    setSizeIssue("");
    setSnapshot(undefined);
    if (!balanceKey) return;
    let active = true;
    void destinationSizes(destinationCampus, target, classToCount)
      .then((value) => {
        if (active) setSnapshot({ key: balanceKey, counts: value });
      })
      .catch(() => {
        if (active)
          setSizeIssue(
            "Unable to check existing enrolments. Refresh the counts before mixing sections.",
          );
      });
    return () => {
      active = false;
    };
  }, [destinationCampus, target, classToCount, balanceKey, countVersion]);
  const stop = useRef(false);
  useEffect(() => {
    stop.current = false;
    let active = true;
    const request = async () => {
      const rows = (await roster(campusId, source, current)).filter(
        (r) => !section || (r.enrollment.sectionId || "pending") === section,
      );
      const charges = readFees
        ? await studentCharges(rows.map((s) => s.id)).catch(() => undefined)
        : undefined;
      const previous = charges && feesThrough(charges, academicYears, source);
      const next = charges && feeSummary(charges.filter((r) => r.academicYearId === target));
      if (!active) return;
      setFees(previous);
      setExisting(next);
      setStudents(rows);
    };
    void request().catch((e) => {
      if (active) setProblem(friendlyApiMessage(e));
    });
    return () => {
      active = false;
      stop.current = true;
    };
  }, [campusId, current, section, source, target, readFees, academicYears]);
  if (problem) return <ErrorState message={problem} />;
  if (!students) return <LoadingState label="Checking students and fee balances" />;
  const requested = students.filter((s) => ids.includes(s.id) && !results[s.id]?.ok);
  const held = (id: string) => dues === "hold" && (fees?.get(id)?.due ?? 0) > 0;
  const selected = requested.filter((s) => !held(s.id));
  const heldCount = requested.length - selected.length;
  const shown = students.filter((s) =>
    (s.name + " " + (s.enrollment.rollNumber || ""))
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );
  const selectable = shown.filter((s) => !results[s.id]?.ok);
  const all = !!selectable.length && selectable.every((s) => ids.includes(s.id));
  const original = setup.choices.find((c) => c.id === current);
  const allowCross =
    outcome === "PROMOTE" &&
    original &&
    studyLevel(original.name) === 10 &&
    setup.schoolPrograms.has(original.programId) &&
    hasSessionPermission(session, "academics.campus-transfer.create");
  const destinations = (destinationSetup?.choices ?? [])
    .filter((c) => !cross || destinationSetup?.puPrograms.has(c.programId))
    .filter((c) =>
      outcome === "REPEAT"
        ? c.id === current
        : c.id !== current && (outcome === "CUSTOM" || isNextClass(original?.name ?? "", c.name)),
    );
  const targetClass = destinations.find((c) => c.id === (outcome === "REPEAT" ? current : dest));
  const targetLabel = targetClass && academicClassOptionLabel(targetClass);
  const sections = (destinationSetup?.sections ?? []).filter((s) => s.classId === targetClass?.id);
  const { allocated, missing, sizes } = planSections(
    selected,
    setup.sections,
    sections,
    destSection,
    repeats,
    counts,
  );
  const classFor = (id: string) => (repeats.includes(id) ? original : targetClass);
  const sectionFor = (id: string) =>
    sections.find((s) => s.id === allocated.get(id))?.name ?? noSection;
  const variable = destSection === "mixed" || destSection === "same" || repeats.length > 0;
  const blocked =
    (mixed && !counts) ||
    !!missing.length ||
    (!fees && dues === "hold") ||
    !!(cross && !allowCross);
  const mapped = targetClass && placementFee(destinationSetup?.config, targetClass, destSection);
  const sectionName = (id?: string) => setup.sections.find((s) => s.id === id)?.name ?? noSection;
  const completed = Object.values(results).filter((r) => r.ok).length;
  const refreshOrders = async () => {
    setCheckingOrders(true);
    try {
      setExisting(
        feeSummary(
          (await studentCharges(students.map((s) => s.id))).filter(
            (r) => r.academicYearId === target,
          ),
        ),
      );
    } catch {
      setExisting(undefined);
    } finally {
      setCheckingOrders(false);
    }
  };
  const apply = async () => {
    if (!targetClass || !confirmed || !selected.length || busy || blocked) return;
    setReview(false);
    setQuery("");
    setBusy(true);
    setRunMessage("");
    setConfirmed(false);
    const moved = new Map<string, string[]>();
    try {
      if (dues === "hold") {
        const charges = await studentCharges(students.map((s) => s.id)).catch(() => undefined);
        if (!charges) {
          setRunMessage("Could not recheck pending fees. No placements were submitted.");
          return;
        }
        const latest = feesThrough(charges, academicYears, source);
        setFees(latest);
        if (requested.some((s) => held(s.id) !== (latest.get(s.id)?.due ?? 0) > 0)) {
          setRunMessage(
            "Fee balances changed. Review the selection again before placing students.",
          );
          return;
        }
      }
      if (mixed && balanceKey && counts) {
        const latest = await destinationSizes(destinationCampus, target, classToCount).catch(
          () => undefined,
        );
        if (stop.current) return;
        if (!latest) {
          setSnapshot(undefined);
          setSizeIssue("Could not recheck section counts. No students were moved.");
          return;
        }
        if (!sameSizes(sections, counts, latest)) {
          setSnapshot({ key: balanceKey, counts: latest });
          setSizeIssue(
            "Section sizes changed. No students were moved. Review the updated assignments.",
          );
          return;
        }
        setSizeIssue("");
      }
      for (const s of selected) {
        if (stop.current) break;
        try {
          const nextClass = classFor(s.id)!;
          const assigned = allocated.get(s.id);
          const decision = repeats.includes(s.id) ? "REPEAT" : outcome;
          await changeStudentEnrollment(s.id, {
            expectedEnrollmentId: s.enrollment.id,
            academicYearId: target,
            campusId: destinationCampus,
            classId: nextClass.id,
            ...(assigned ? { sectionId: assigned } : {}),
            promotionOutcome: decision,
            academicApprovalConfirmed: true,
            reason:
              reason.trim() ||
              (decision === "REPEAT" ? "Repeat approved for " : "Promotion approved for ") +
                endLabel,
          });
          moved.set(nextClass.id, [...(moved.get(nextClass.id) ?? []), s.id]);
          setResults((prev) => ({
            ...prev,
            [s.id]: {
              ok: true,
              message: academicClassOptionLabel(nextClass) + " / " + sectionFor(s.id),
            },
          }));
        } catch (e) {
          setResults((prev) => ({
            ...prev,
            [s.id]: { ok: false, message: friendlyApiMessage(e) },
          }));
        }
      }
      if (!stop.current && moved.size) {
        let checked = 0,
          problems = 0;
        for (const [classId, ids] of moved) {
          const rosterAfter = await roster(destinationCampus, target, classId);
          if (balanceKey && classId === classToCount && !stop.current)
            setSnapshot({ key: balanceKey, counts: countSections(rosterAfter) });
          for (const id of ids) {
            const matches = rosterAfter.filter((r) => r.id === id);
            if (
              matches.length !== 1 ||
              (matches[0]!.enrollment.sectionId || "") !== allocated.get(id)
            )
              problems++;
            checked++;
          }
        }
        setRunMessage(
          problems
            ? String(problems) +
                (problems === 1 ? " placement needs" : " placements need") +
                " review in the destination directory."
            : "Verified " +
                checked +
                (checked === 1 ? " placement" : " placements") +
                " in the destination roster.",
        );
      }
    } catch {
      if (mixed) refreshCounts((v) => v + 1);
      setRunMessage(
        "Could not verify the destination roster. Check Student Directory before retrying.",
      );
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="space-y-4">
      <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-4">
        <div className="grid gap-4 sm:grid-cols-3">
          <label className={field}>
            Decision
            <ModernSelect
              aria-label="Decision"
              disabled={busy || (cross && completed > 0)}
              value={outcome}
              onValueChange={(v) => {
                setOutcome(v as Outcome);
                setRepeats([]);
                setDestinationCampus(campusId);
                setExternal(undefined);
                setCampusError("");
                setDest("");
                setDestSection("");
                setReason("");
              }}
              options={outcomes}
            />
          </label>
          {allowCross && (
            <label className={field}>
              Destination campus
              <ModernSelect
                aria-label="Destination campus"
                value={destinationCampus}
                disabled={busy || completed > 0}
                options={campuses.map(option)}
                onValueChange={(v) => {
                  setDestinationCampus(v);
                  setDest("");
                  setDestSection("");
                  setRepeats([]);
                  setExternal(undefined);
                  setCampusError("");
                }}
              />
            </label>
          )}
          <label className={field}>
            Class for {endLabel}
            <ModernSelect
              aria-label="Destination class"
              disabled={busy || outcome === "REPEAT" || !destinations.length}
              value={targetClass?.id ?? ""}
              placeholder="Select class"
              options={destinations.map((c) => ({
                value: c.id,
                label: academicClassOptionLabel(c),
              }))}
              onValueChange={(v) => {
                setDest(v);
                setDestSection("");
              }}
            />
          </label>
          <label className={field}>
            Section for {endLabel}
            <ModernSelect
              aria-label="Destination section"
              value={destSection}
              disabled={busy || !targetClass}
              onValueChange={setDestSection}
              options={[
                { value: "", label: "Assign later" },
                ...(sections.length ? [{ value: "same", label: "Keep same section" }] : []),
                ...(sections.length > 1 ? [{ value: "mixed", label: "Mix across sections" }] : []),
                ...sections.map(option),
              ]}
            />
          </label>
          {readFees && (
            <label className={field}>
              Students with pending fees
              <ModernSelect
                aria-label="Students with pending fees"
                disabled={busy || !fees}
                value={dues}
                options={[
                  { value: "include", label: "Allow with dues" },
                  { value: "hold", label: "Hold until paid" },
                ]}
                onValueChange={setDues}
              />
            </label>
          )}
        </div>
        {campusError && (
          <p role="alert" className="text-sm text-red-700">
            {campusError}{" "}
            <button
              className="font-semibold underline"
              onClick={() => {
                setCampusError("");
                retryCampus((n) => n + 1);
              }}
            >
              Retry campus setup
            </button>
          </p>
        )}
        {cross && !destinationSetup && !campusError && <p>Checking active PU classes...</p>}
        {cross && destinationSetup && (
          <p className="text-sm text-slate-600">
            {destinations.length
              ? "Class 10 to I PUC. Original fees stay with the school."
              : "No active first-year PU class is available at this campus."}
          </p>
        )}
        {!!missing.length && (
          <p role="alert" className="text-sm text-amber-800">
            No matching section for {missing.slice(0, 2).join(", ")}
            {missing.length > 2 ? " and " + (missing.length - 2) + " more" : ""}. Choose a section
            or assign later.
          </p>
        )}
        {mixed && (
          <div className="space-y-2" aria-live="polite">
            {sizeIssue && (
              <p className="text-sm text-amber-800" role="alert">
                {sizeIssue}{" "}
                {!counts && (
                  <button
                    type="button"
                    className="font-semibold underline"
                    onClick={() => refreshCounts((v) => v + 1)}
                  >
                    Retry
                  </button>
                )}
              </p>
            )}
            {busy ? (
              <p className="text-sm text-slate-600">Checking and saving placements...</p>
            ) : counts ? (
              <>
                <p className="text-sm text-slate-600">
                  Each student joins the smallest active section in {endLabel}. Students already
                  enrolled keep their sections.
                </p>
                <SectionSummary sizes={sizes} />
              </>
            ) : (
              !sizeIssue && (
                <p className="text-sm text-slate-600">Counting students in each section...</p>
              )
            )}
          </div>
        )}
        {!cross && !destinations.length && (
          <p className="text-sm text-amber-800">
            {allowCross
              ? "Select a campus with an active first-year PU class, or check Class Setup."
              : "No next level was found. Check Class Setup or choose Custom placement for an approved exception."}
          </p>
        )}
        {outcome === "CUSTOM" && (
          <label className={field}>
            Placement reason
            <Input
              disabled={busy}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Explain the approved change (at least 5 characters)"
              maxLength={250}
            />
          </label>
        )}
        {targetClass && !variable && (
          <div
            className={
              "rounded-lg px-3 py-2 text-sm " +
              (mapped == null ? "bg-amber-50 text-amber-900" : "bg-slate-50 text-slate-700")
            }
          >
            {mapped === null
              ? "Check the fee mapping. New orders will wait until Finance sets up one active schedule and structure."
              : mapped === undefined
                ? "The new fee could not be verified. Check the mapping with Finance."
                : "Annual fee for " + endLabel + " · " + money(mapped)}{" "}
            Existing orders keep their charges and payments.
          </div>
        )}
      </div>
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center gap-3 p-4">
          <Input
            className="min-w-44 max-w-sm flex-1"
            aria-label="Search students"
            placeholder="Student name or roll number"
            disabled={busy}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <span aria-live="polite" className="text-sm text-slate-600">
            {requested.length} selected · {selected.length} eligible · {heldCount} held ·{" "}
            {completed} moved
          </span>
          {completed > 0 && readFees && (
            <Button
              variant="outline"
              disabled={busy || checkingOrders}
              onClick={() => void refreshOrders()}
            >
              <RefreshCw size={15} className={checkingOrders ? "animate-spin" : ""} />
              {checkingOrders ? "Checking orders..." : "Check annual orders"}
            </Button>
          )}
          <Button
            className="ml-auto"
            disabled={
              busy ||
              blocked ||
              !selected.length ||
              !targetClass ||
              (outcome === "CUSTOM" && reason.trim().length < 5)
            }
            onClick={() => {
              setConfirmed(false);
              setReview(true);
            }}
          >
            {busy ? "Saving placements…" : "Review placement"}
            <ArrowRight size={15} />
          </Button>
        </div>
        {readFees && (!fees || !existing) && (
          <p className="px-4 pb-3 text-sm text-amber-800">
            Some fee details are unavailable. Verify balances with Finance.
          </p>
        )}
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>
                <input
                  type="checkbox"
                  className="size-4"
                  aria-label="Select all matching students"
                  disabled={busy || !selectable.length}
                  checked={all}
                  onChange={() =>
                    setIds(
                      all
                        ? ids.filter((id) => !selectable.some((s) => s.id === id))
                        : [...new Set([...ids, ...selectable.map((s) => s.id)])],
                    )
                  }
                />
              </TableHead>
              <TableHead>Student</TableHead>
              <TableHead>Current section</TableHead>
              {readFees && (
                <>
                  <TableHead className="text-right">Paid here through {startLabel}</TableHead>
                  <TableHead className="text-right">Due through {startLabel}</TableHead>
                  <TableHead className="text-right">Order · {endLabel}</TableHead>
                </>
              )}
              <TableHead>Placement</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {shown.map((s) => {
              const result = results[s.id],
                balance = fees?.get(s.id),
                order = existing?.get(s.id)?.annual;
              return (
                <TableRow key={s.id}>
                  <TableCell>
                    <input
                      type="checkbox"
                      className="size-4"
                      aria-label={"Select " + s.name}
                      disabled={busy || result?.ok}
                      checked={ids.includes(s.id) && !result?.ok}
                      onChange={() =>
                        setIds(
                          ids.includes(s.id) ? ids.filter((id) => id !== s.id) : [...ids, s.id],
                        )
                      }
                    />
                  </TableCell>
                  <TableCell className="font-semibold text-slate-900">
                    {s.name}
                    {s.enrollment.rollNumber && (
                      <span className="block text-xs font-normal text-slate-500">
                        Roll {s.enrollment.rollNumber}
                      </span>
                    )}
                  </TableCell>
                  <TableCell>{sectionName(s.enrollment.sectionId)}</TableCell>
                  {readFees && (
                    <>
                      <TableCell className="text-right tabular-nums">
                        {balance ? money(balance.paid) : "—"}
                        <TransferCredit minor={balance?.credit} />
                        {balance?.credit ? (
                          <span className="block font-semibold">
                            Total applied {money(balance.paid + balance.credit)}
                          </span>
                        ) : null}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {balance ? money(balance.due) : "—"}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {order != null
                          ? money(order)
                          : result?.ok
                            ? existing
                              ? "Awaiting order"
                              : "Check Finance"
                            : existing
                              ? "No order"
                              : "—"}
                      </TableCell>
                    </>
                  )}
                  <TableCell>
                    {outcome === "PROMOTE" && !cross && !result?.ok && (
                      <label className="mb-1 flex items-center gap-2 text-xs">
                        <input
                          type="checkbox"
                          disabled={busy}
                          checked={repeats.includes(s.id)}
                          onChange={(e) => {
                            setRepeats(
                              e.target.checked
                                ? [...repeats, s.id]
                                : repeats.filter((id) => id !== s.id),
                            );
                            if (!ids.includes(s.id)) setIds([...ids, s.id]);
                          }}
                        />
                        Repeat without section
                      </label>
                    )}
                    {held(s.id) && !result?.ok ? (
                      <span className="text-amber-800">Held for fees</span>
                    ) : result ? (
                      <span
                        role="status"
                        className={
                          result.ok
                            ? "text-emerald-700"
                            : "block max-w-64 whitespace-normal text-red-700"
                        }
                      >
                        {result.ok && <CheckCircle2 className="mr-1 inline" size={15} />}
                        {result.message}
                      </span>
                    ) : (
                      "Current"
                    )}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
        {!shown.length && (
          <p className="px-4 py-8 text-center text-sm text-slate-500">
            No active students match these filters.
          </p>
        )}
        {runMessage && (
          <p role="status" className="border-t p-4 text-sm">
            {runMessage}
          </p>
        )}
        {completed > 0 && (
          <p className="border-t p-4 text-sm text-slate-600">
            Placements saved. Annual orders are processed separately.{" "}
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                if (cross) selectCampus(destinationCampus);
                selectAcademicYear(target);
                navigate("/admin/students");
              }}
              className="font-semibold text-blue-700 underline disabled:opacity-50"
            >
              View students in {endLabel}
            </button>
          </p>
        )}
      </section>
      <Modal
        open={review}
        title="Review placement"
        onClose={() => setReview(false)}
        description={startLabel + " → " + endLabel}
      >
        <div className="space-y-4 text-sm text-slate-700">
          <p className="font-semibold text-slate-900">
            {outcomes.find((o) => o.value === outcome)?.label} · {targetLabel} ·{" "}
            {variable ? "Individual placements" : sectionFor(selected[0]?.id ?? "")}
            {cross && " / " + campusName}
          </p>
          {outcome === "CUSTOM" && (
            <p className="break-words">
              <span className="font-semibold">Placement reason</span> {reason.trim()}
            </p>
          )}
          {mixed && counts && <SectionSummary sizes={sizes} />}
          <div className="max-h-48 divide-y overflow-y-auto rounded-lg border">
            {selected.map((s) => (
              <div key={s.id} className="flex flex-wrap justify-between gap-2 px-3 py-2">
                <span>
                  {s.name}
                  <span className="block text-xs text-slate-600">
                    {repeats.includes(s.id) ? "Repeat / " : ""}
                    {classFor(s.id)?.name} / {sectionFor(s.id)}
                  </span>
                  {readSetup && classFor(s.id) && existing?.get(s.id)?.annual == null && (
                    <span className="block text-xs">
                      {(() => {
                        const amount = placementFee(
                          destinationSetup?.config,
                          classFor(s.id)!,
                          allocated.get(s.id) ?? "",
                        );
                        return amount == null
                          ? "Verify fee mapping"
                          : "Annual fee " + money(amount);
                      })()}
                    </span>
                  )}
                  {existing?.get(s.id)?.annual != null && (
                    <span className="block text-xs text-blue-700">
                      Existing {endLabel} order retained
                    </span>
                  )}
                </span>
                {fees && (
                  <span className="text-slate-600">
                    {fees.has(s.id) ? money(fees.get(s.id)!.due) + " due" : "No current order"}
                  </span>
                )}
              </div>
            ))}
          </div>
          <p>
            Placements change immediately. Previous dues stay with the original class and year.{" "}
            {heldCount > 0 && String(heldCount) + " held for fees will stay in the current year. "}
            {variable
              ? ""
              : mapped == null
                ? "Check annual fee setup with Finance."
                : "New annual orders are " + money(mapped) + " each."}
          </p>
          <label className="flex items-start gap-3">
            <input
              type="checkbox"
              className="mt-0.5 size-4 shrink-0"
              checked={confirmed}
              onChange={(e) => setConfirmed(e.target.checked)}
            />
            I have verified the class decisions and all required results and approvals for these
            students.
          </label>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setReview(false)}>
              Back
            </Button>
            <Button disabled={!confirmed || busy || blocked} onClick={() => void apply()}>
              Confirm {selected.length} {selected.length === 1 ? "placement" : "placements"}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

function SectionSummary({ sizes }: { sizes: ReturnType<typeof planSections>["sizes"] }) {
  return (
    <div
      className={
        sizes.length > 2 ? "grid gap-2 sm:grid-cols-2 lg:grid-cols-3" : "grid gap-2 sm:grid-cols-2"
      }
    >
      {sizes.map((s) => (
        <div key={s.id} className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
          <div className="flex items-center justify-between gap-3 text-sm font-semibold text-slate-900">
            <span className="break-words">{s.name.replace(/^(?!section\b)/i, "Section ")}</span>
            <span className="shrink-0 tabular-nums">{s.existing + s.added} total</span>
          </div>
          <p className="mt-0.5 text-xs tabular-nums text-slate-600">
            {s.existing} enrolled +{" "}
            <span className="font-semibold text-blue-700">{s.added} incoming</span>
          </p>
        </div>
      ))}
    </div>
  );
}
