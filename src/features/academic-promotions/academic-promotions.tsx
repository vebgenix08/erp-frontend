import { TransferCredit } from "../finance/ui/transfer-credit";
import { isNextClass } from "./study-level";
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
  balances,
  feeSummary,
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
  return { choices, sections: sections.filter((s) => s.status === "ACTIVE"), config };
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
          <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold">
            {yearLabel(source)}
            <ArrowRight size={16} className="text-slate-400" />
            {yearLabel(target)}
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
  const { selectAcademicYear } = useSelectedAcademicYear();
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
  const stop = useRef(false);
  useEffect(() => {
    stop.current = false;
    let active = true;
    const request = async () => {
      const loadFees = (academicYearId: string, classId?: string) =>
        readFees
          ? balances({ campusId, academicYearId, ...(classId ? { classId } : {}) })
              .then(feeSummary)
              .catch(() => undefined)
          : undefined;
      const [rows, previous, next] = await Promise.all([
        roster(campusId, source, current),
        loadFees(source, current),
        loadFees(target),
      ]);
      if (!active) return;
      setFees(previous);
      setExisting(next);
      setStudents(
        rows.filter((r) => !section || (r.enrollment.sectionId || "pending") === section),
      );
    };
    void request().catch((e) => {
      if (active) setProblem(friendlyApiMessage(e));
    });
    return () => {
      active = false;
      stop.current = true;
    };
  }, [campusId, current, section, source, target, readFees]);
  if (problem) return <ErrorState message={problem} />;
  if (!students) return <LoadingState label="Checking students and fee balances" />;
  const selected = students.filter((s) => ids.includes(s.id) && !results[s.id]?.ok);
  const shown = students.filter((s) =>
    (s.name + " " + (s.enrollment.rollNumber || ""))
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );
  const selectable = shown.filter((s) => !results[s.id]?.ok);
  const all = !!selectable.length && selectable.every((s) => ids.includes(s.id));
  const original = setup.choices.find((c) => c.id === current);
  const destinations = setup.choices.filter((c) =>
    outcome === "REPEAT"
      ? c.id === current
      : c.id !== current && (outcome === "CUSTOM" || isNextClass(original?.name ?? "", c.name)),
  );
  const targetClass = destinations.find((c) => c.id === (outcome === "REPEAT" ? current : dest));
  const targetLabel = targetClass && academicClassOptionLabel(targetClass);
  const sections = setup.sections.filter((s) => s.classId === targetClass?.id);
  const mapped = targetClass && placementFee(setup.config, targetClass, destSection);
  const sectionName = (id?: string) => setup.sections.find((s) => s.id === id)?.name ?? noSection;
  const completed = Object.values(results).filter((r) => r.ok).length;
  const refreshOrders = async () => {
    setCheckingOrders(true);
    try {
      setExisting(feeSummary(await balances({ campusId, academicYearId: target })));
    } catch {
      setExisting(undefined);
    } finally {
      setCheckingOrders(false);
    }
  };
  const apply = async () => {
    if (!targetClass || !confirmed || !selected.length || busy) return;
    setReview(false);
    setQuery("");
    setBusy(true);
    setConfirmed(false);
    try {
      for (const s of selected) {
        if (stop.current) break;
        try {
          await changeStudentEnrollment(s.id, {
            expectedEnrollmentId: s.enrollment.id,
            academicYearId: target,
            campusId,
            classId: targetClass.id,
            ...(destSection ? { sectionId: destSection } : {}),
            promotionOutcome: outcome,
            academicApprovalConfirmed: true,
            reason:
              reason.trim() ||
              (outcome === "REPEAT" ? "Repeat approved for " : "Promotion approved for ") +
                endLabel,
          });
          setResults((prev) => ({
            ...prev,
            [s.id]: { ok: true, message: targetLabel + " · " + sectionName(destSection) },
          }));
        } catch (e) {
          setResults((prev) => ({
            ...prev,
            [s.id]: { ok: false, message: friendlyApiMessage(e) },
          }));
        }
      }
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
              disabled={busy}
              value={outcome}
              onValueChange={(v) => {
                setOutcome(v as Outcome);
                setDest("");
                setDestSection("");
                setReason("");
              }}
              options={outcomes}
            />
          </label>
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
              options={[{ value: "", label: "Assign later" }, ...sections.map(option)]}
            />
          </label>
        </div>
        {!destinations.length && (
          <p className="text-sm text-amber-800">
            No next level was found. Check Class Setup or choose Custom placement for an approved
            exception.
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
        {targetClass && (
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
            {selected.length} selected · {completed} moved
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
                  <TableHead className="text-right">Paid · {startLabel}</TableHead>
                  <TableHead className="text-right">Due · {startLabel}</TableHead>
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
                        <TransferCredit minor={balance?.credit} />
                        {balance ? money(balance.paid) : "—"}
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
                    {result ? (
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
        {completed > 0 && (
          <p className="border-t p-4 text-sm text-slate-600">
            Placements saved. Annual orders are processed separately.{" "}
            <button
              type="button"
              disabled={busy}
              onClick={() => {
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
            {sectionName(destSection)}
          </p>
          {outcome === "CUSTOM" && (
            <p className="break-words">
              <span className="font-semibold">Placement reason</span> {reason.trim()}
            </p>
          )}
          <div className="max-h-48 divide-y overflow-y-auto rounded-lg border">
            {selected.map((s) => (
              <div key={s.id} className="flex flex-wrap justify-between gap-2 px-3 py-2">
                <span>
                  {s.name}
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
            {mapped == null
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
            <Button disabled={!confirmed || busy} onClick={() => void apply()}>
              Confirm {selected.length} {selected.length === 1 ? "placement" : "placements"}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
