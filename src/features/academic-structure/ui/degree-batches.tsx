import { useState, useEffect } from "react";
import { Button } from "../../../shared/ui/button";
import { Input } from "../../../shared/ui/input";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogTrigger,
} from "../../../shared/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../../shared/ui/select";
import { listAcademicYears } from "../../tenant-settings/api/settings.api";
import type { AcademicYear } from "../../tenant-settings/model/settings.types";
import type { AcademicClass, Program, Section } from "../model/academic-structure.types";
import {
  degreeBatches,
  saveYear,
  roster,
  history,
  place,
  type Batch,
  type Term,
  type Enrollment,
  type Learner,
} from "../api/degree.api";

type Props = {
  program: Program;
  classes: AcademicClass[];
  sections: Section[];
  canEdit: boolean;
  canRead: boolean;
  canAdvance: boolean;
};
const entryLabel = (e?: string | null) =>
  e === "RESUME"
    ? "Resumed after a break"
    : e === "REPEAT"
      ? "Repeating semester"
      : e === "DEFERRED"
        ? "Deferred entry"
        : "";
const batchLabel = (batch: Batch) => batch.admissionYear + "–" + batch.graduationYear;
const yearLabel = (year: AcademicYear) =>
  year.startDate.slice(0, 4) + "–" + year.endDate.slice(0, 4);
const format = (date: string) =>
  new Date(date).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
const explain = (error: unknown) =>
  error instanceof Error ? error.message : "Request failed. Please try again.";
const label = "block space-y-1.5 text-xs font-semibold text-slate-700";
const line = "flex flex-wrap items-center justify-between gap-3";
function Choice({
  title,
  value,
  items,
  change,
}: {
  title: string;
  value: string;
  items: { id: string; name: string }[];
  change: (key: string) => void;
}) {
  return (
    <div className={label}>
      <span>{title}</span>
      <Select value={value} onValueChange={change}>
        <SelectTrigger aria-label={title} className="w-full min-w-0 text-xs">
          <SelectValue placeholder={"Choose " + title.toLowerCase()} />
        </SelectTrigger>
        <SelectContent>
          {items.map((i) => (
            <SelectItem key={i.id} value={i.id}>
              {i.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
export function DegreeBatches(props: Props) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline">
          Degree batches
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle>Degree batches</DialogTitle>
          <DialogDescription>{props.program.name}</DialogDescription>
        </DialogHeader>
        <DialogBody>
          <Calendar {...props} />
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
function Calendar(props: Props) {
  const { program, canRead, canEdit, classes } = props;
  const [batches, setBatches] = useState<Batch[]>([]),
    [years, setYears] = useState<AcademicYear[]>([]);
  const [filter, setFilter] = useState("all"),
    [revision, setRevision] = useState(0),
    [error, setError] = useState(""),
    [success, setSuccess] = useState(""),
    [busy, setBusy] = useState(true);
  const [selected, setSelected] = useState<{ batch: Batch; term: Term } | null>(null);
  const [editing, setEditing] = useState<Batch | "new" | null>(null);
  useEffect(() => {
    let live = true;
    Promise.all([degreeBatches(program.id), listAcademicYears()])
      .then(([b, y]) => {
        if (live) {
          setBatches(b);
          setYears(y.sort((a, b) => b.startDate.localeCompare(a.startDate)));
          setError("");
        }
      })
      .catch((e) => {
        if (live) setError(explain(e));
      })
      .finally(() => {
        if (live) setBusy(false);
      });
    return () => {
      live = false;
    };
  }, [program.id, revision]);
  const reload = () => {
    setBusy(true);
    setRevision((v) => v + 1);
  };
  if (busy) return <p role="status">Loading batches…</p>;
  if (error)
    return (
      <div role="alert">
        {error} <Button onClick={reload}>Retry</Button>
      </div>
    );
  if (editing)
    return (
      <YearForm
        {...props}
        batch={editing === "new" ? null : editing}
        years={years}
        cancel={() => setEditing(null)}
        done={() => {
          setEditing(null);
          setFilter("all");
          setSuccess("Semester calendar saved.");
          reload();
        }}
      />
    );
  if (selected)
    return (
      <Students
        {...props}
        calendars={batches}
        {...selected}
        years={years}
        close={() => setSelected(null)}
      />
    );
  const shown = batches.filter(
    (b) => filter === "all" || b.semesters.some((t) => t.academicYearId === filter),
  );
  return (
    <div className="space-y-4 text-sm">
      <div className={line}>
        <div className="w-full sm:w-60">
          <Choice
            title="Academic year"
            items={[
              { id: "all", name: "All academic years" },
              ...years.map((y) => ({ id: y.id, name: yearLabel(y) })),
            ]}
            value={filter}
            change={setFilter}
          />
        </div>
        {canEdit && <Button onClick={() => setEditing("new")}>Add batch</Button>}
      </div>
      {success && (
        <p role="status" className="text-emerald-700">
          {success}
        </p>
      )}
      {!shown.length && (
        <p className="rounded-lg border border-dashed p-6 text-center text-slate-600">
          No batches for this selection. Set up one teaching class per semester before adding a
          batch.
        </p>
      )}
      {shown.map((b) => (
        <section key={b.id} className="overflow-hidden rounded-xl border border-slate-200">
          <div className={line + " bg-slate-50 px-4 py-2"}>
            <h3 className="font-bold">
              Batch {batchLabel(b)}{" "}
              <span className="ml-2 text-xs font-normal text-slate-500">
                {b.durationYears} years
              </span>
            </h3>
            {canEdit && b.semesters.length < b.durationYears * 2 && (
              <Button size="sm" variant="outline" onClick={() => setEditing(b)}>
                Add year {b.semesters.length / 2 + 1}
              </Button>
            )}
          </div>
          {b.semesters
            .filter((t) => filter === "all" || t.academicYearId === filter)
            .map((t) => {
              const year = years.find((y) => y.id === t.academicYearId);
              return (
                <div
                  className="grid grid-cols-2 items-center gap-3 border-t border-slate-100 px-4 py-3 text-xs sm:grid-cols-[1fr_2fr_auto]"
                  key={t.id}
                >
                  <div>
                    {year ? yearLabel(year) : "Year unavailable"} · Year {t.studyYear}
                    <strong className="mt-1 block text-sm">Semester {t.semesterNumber}</strong>
                  </div>
                  <div>
                    {classes.find((c) => c.id === t.classId)?.name ?? "Inactive class"}
                    <span className="mt-1 block text-slate-500">
                      {format(t.startDate)} – {format(t.endDate)}
                    </span>
                  </div>
                  {canRead && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setSuccess("");
                        setSelected({ batch: b, term: t });
                      }}
                    >
                      Students
                    </Button>
                  )}
                </div>
              );
            })}
        </section>
      ))}
    </div>
  );
}
function YearForm({
  program,
  classes,
  years,
  batch,
  done,
  cancel,
}: Props & { batch: Batch | null; years: AcademicYear[]; done: () => void; cancel: () => void }) {
  const count = batch?.semesters.length ?? 0;
  const choices = years.filter(
    (y) => !batch || Number(y.startDate.slice(0, 4)) === batch.admissionYear + count / 2,
  );
  const [key, setKey] = useState(
    (choices.find((y) => y.status === "ACTIVE") ?? choices[0])?.id ?? "",
  );
  const year = choices.find((y) => y.id === key);
  const [duration, setDuration] = useState(String(batch?.durationYears ?? 4)),
    [ids, setIds] = useState(["", ""]),
    [boundary, setBoundary] = useState("");
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const back = (
    <Button variant="ghost" disabled={busy} onClick={cancel}>
      Back to batches
    </Button>
  );
  if (!year)
    return (
      <>
        {back}
        <p>Create the next academic year under Settings first.</p>
      </>
    );
  const admissionYear = batch?.admissionYear ?? Number(year.startDate.slice(0, 4));
  const start = year.startDate.slice(0, 10),
    end = year.endDate.slice(0, 10);
  const split =
    boundary || new Date((Date.parse(start) + Date.parse(end)) / 2).toISOString().slice(0, 10);
  const following = new Date(Date.parse(split) + 86400000).toISOString().slice(0, 10);
  const available = classes.filter((c) => !batch?.semesters.some((t) => t.classId === c.id));
  const valid =
    Number.isInteger(Number(duration)) &&
    Number(duration) > 0 &&
    Number(duration) <= 10 &&
    ids.every(Boolean) &&
    following <= end &&
    split >= start;
  async function submit() {
    if (!valid || busy) return;
    setBusy(true);
    setError("");
    try {
      await saveYear({
        programId: program.id,
        admissionYear,
        durationYears: Number(duration),
        version: batch?.version ?? 0,
        semesters: ids.map((classId, i) => ({
          classId,
          academicYearId: key,
          startDate: i ? following : start,
          endDate: i ? end : split,
        })),
      });
      done();
    } catch (e) {
      setError(explain(e));
      setBusy(false);
    }
  }
  return (
    <div className="space-y-5 text-sm">
      {back}
      <h3 className="font-bold">
        Batch {admissionYear}–{admissionYear + Number(duration)} · Year {count / 2 + 1}
      </h3>
      <div className="grid gap-4 sm:grid-cols-2">
        <Choice
          title="Academic year"
          value={key}
          items={choices.map((y) => ({
            id: y.id,
            name: yearLabel(y) + " · " + y.status.toLowerCase(),
          }))}
          change={(id) => {
            setKey(id);
            setBoundary("");
          }}
        />
        <label className={label}>
          Programme duration in years
          <Input
            value={duration}
            type="number"
            min={1}
            max={10}
            disabled={!!batch}
            onChange={(e) => setDuration(e.target.value)}
          />
        </label>
        {[0, 1].map((i) => (
          <div key={i} className="min-w-0">
            <Choice
              title={"Semester " + (count + i + 1) + " class"}
              items={available.filter((c) => c.id !== ids[1 - i])}
              value={ids[i] ?? ""}
              change={(v) => setIds((old) => old.map((id, pos) => (pos === i ? v : id)))}
            />
            <p className="mt-2 text-xs text-slate-500">
              {format(i ? following : start)} – {format(i ? end : split)}
            </p>
          </div>
        ))}
        <label className={label}>
          Last day of semester {count + 1}
          <Input
            type="date"
            min={start}
            max={end}
            value={split}
            onChange={(e) => setBoundary(e.target.value)}
          />
        </label>
      </div>
      <p className="rounded-lg bg-blue-50 p-3 text-xs text-blue-900">
        Check the dates and classes before saving. The calendar is fixed once saved. Confirmed
        admissions to these classes will use this batch automatically.
      </p>
      {available.length < 2 && (
        <p role="alert">Add two distinct semester classes to this programme first.</p>
      )}
      {error && (
        <p role="alert" className="text-red-700">
          {error}
        </p>
      )}
      <Button disabled={!valid || busy} onClick={() => void submit()}>
        {busy ? "Saving…" : "Save academic year"}
      </Button>
    </div>
  );
}

function Students({
  program,
  sections,
  classes,
  canAdvance,
  batch,
  term,
  years,
  close,
  calendars,
}: Props & {
  calendars: Batch[];
  batch: Batch;
  term: Term;
  years: AcademicYear[];
  close: () => void;
}) {
  const [page, setPage] = useState(1),
    [search, setSearch] = useState(""),
    [text, setText] = useState("");
  const [data, setData] = useState<Awaited<ReturnType<typeof roster>> | null>(null),
    [revision, setRevision] = useState(0);
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [pending, setPending] = useState<Learner | null>(null),
    [section, setSection] = useState(""),
    [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);
  const [chosen, setChosen] = useState<Learner[]>([]);
  const [action, setAction] = useState("");
  const [paused, setPaused] = useState(false);
  const [target, setTarget] = useState("");
  const [reason, setReason] = useState("");
  const [progress, setProgress] = useState("");
  const [timeline, setTimeline] = useState<{ name: string; rows: Enrollment[] } | null>(null);
  useEffect(() => {
    let live = true;
    setData(null);
    roster(program.campusId, term, page, search, paused)
      .then((result) => {
        if (live) {
          setError("");
          setData(result);
        }
      })
      .catch((e) => {
        if (live) setError(explain(e));
      });
    return () => {
      live = false;
    };
  }, [program.campusId, term, page, search, revision, paused]);
  const next = batch.semesters[term.semesterNumber];
  const end = action === "BREAK" || action === "COMPLETE";
  const custom = action === "REPEAT" || action === "RESUME";
  const alternatives = calendars
    .filter((b) => b.durationYears === batch.durationYears)
    .flatMap((b) => b.semesters)
    .filter(
      (t) =>
        t.startDate > term.endDate &&
        (t.semesterNumber === term.semesterNumber ||
          (action === "RESUME" && t.semesterNumber === term.semesterNumber + 1)),
    )
    .sort((x, y) => x.startDate.localeCompare(y.startDate));
  const destination = custom
    ? alternatives.find((t) => t.id === target)
    : end
      ? term
      : pending?.enrollment.degree
        ? next
        : term;
  function begin(student: Learner, kind = "", group: Learner[] = []) {
    setMessage("");
    setError("");
    setAction(kind);
    setReason("");
    setTarget("");
    setProgress("");
    setChosen(group);
    setSection(student.enrollment.degree ? "" : (student.enrollment.sectionId ?? ""));
    setPending(student);
  }
  const available = sections.filter(
    (s) => s.status === "ACTIVE" && s.classId === destination?.classId,
  );
  const academicYear = (id: string) => {
    const year = years.find((y) => y.id === id);
    return year ? yearLabel(year) : "Year unavailable";
  };
  async function save() {
    if (!pending || !destination || busy) return;
    setBusy(true);
    setError("");
    const failures: string[] = [];
    const queue = chosen.length ? chosen : [pending];
    for (const [i, row] of queue.entries()) {
      setProgress("Saving " + (i + 1) + " of " + queue.length);
      try {
        await place(
          row,
          program.campusId,
          batch,
          destination,
          end ? (row.enrollment.sectionId ?? "") : section,
          action,
          reason,
        );
      } catch (e) {
        failures.push(row.name + " - " + explain(e));
      }
    }
    setProgress("");
    setBusy(false);
    setFailed(failures.length > 0);
    setMessage(
      queue.length - failures.length + " of " + queue.length + " saved. " + failures.join(" "),
    );
    setChosen([]);
    setPending(null);
    setData(null);
    setPage(1);
    setRevision((v) => v + 1);
    if (!failures.length && action === "BREAK") setPaused(true);
    if (!failures.length && action === "RESUME") setPaused(false);
  }
  const goBack = () => {
    setError("");
    if (pending) {
      setPending(null);
      setChosen([]);
    } else if (timeline) setTimeline(null);
    else close();
  };
  return (
    <div className="space-y-4 text-sm">
      <Button variant="ghost" disabled={busy} onClick={goBack}>
        {pending || timeline ? "Back to students" : "Back to batches"}
      </Button>
      <h3 className="font-bold">
        Teaching calendar {academicYear(term.academicYearId)} · Semester {term.semesterNumber}
      </h3>
      {error && (
        <p role="alert" className="text-red-700">
          {error}
        </p>
      )}
      {message && (
        <p
          role={failed ? "alert" : "status"}
          className={failed ? "text-red-700" : "text-emerald-700"}
        >
          {message}
        </p>
      )}
      {timeline ? (
        <>
          <h4>{timeline.name} · Enrolment history</h4>
          {timeline.rows.map((e) => (
            <div key={e.id} className={line + " border-b pb-3 text-xs"}>
              <span>
                {e.degree?.batchName} · {academicYear(e.academicYearId)} · Semester{" "}
                {e.degree?.semesterNumber}
              </span>
              <span>
                {classes.find((c) => c.id === e.classId)?.name}{" "}
                {sections.find((s) => s.id === e.sectionId)?.name}
              </span>
              <strong>
                {e.status === "ON_BREAK"
                  ? "On break"
                  : e.status === "FINISHED"
                    ? "Graduated"
                    : e.status.slice(0, 1) + e.status.slice(1).toLowerCase()}
                {entryLabel(e.degree?.entry) && (
                  <span className="ml-2 font-normal">{entryLabel(e.degree?.entry)}</span>
                )}
              </strong>
            </div>
          ))}
        </>
      ) : pending ? (
        <div className="space-y-4 rounded-xl border p-4">
          <h4 className="font-bold">
            {action === "BREAK"
              ? "Start study break"
              : action === "COMPLETE"
                ? "Record programme completion"
                : action === "REPEAT"
                  ? "Repeat semester"
                  : action === "RESUME"
                    ? "Resume studies"
                    : pending.enrollment.degree
                      ? "Review progression"
                      : "Confirm admission batch"}
          </h4>
          <p>
            {chosen.length
              ? chosen.map((x) => x.name).join(", ")
              : pending.name + " / " + pending.registrationNumber}
          </p>
          {custom &&
            (alternatives.length ? (
              <Choice
                title="Teaching period"
                value={target}
                items={alternatives.map((t) => ({
                  id: t.id,
                  name:
                    academicYear(t.academicYearId) +
                    " / Semester " +
                    t.semesterNumber +
                    " / " +
                    (classes.find((c) => c.id === t.classId)?.name ?? ""),
                }))}
                change={(id) => {
                  setTarget(id);
                  setSection("");
                }}
              />
            ) : (
              <p role="alert">Set up a later teaching calendar for this programme first.</p>
            ))}
          {destination && !end && (
            <>
              <p>
                {academicYear(destination.academicYearId)} / Year {destination.studyYear} / Semester{" "}
                {destination.semesterNumber}
              </p>
              <p>
                {classes.find((c) => c.id === destination.classId)?.name} /{" "}
                {format(destination.startDate)} to {format(destination.endDate)}
              </p>
              <Choice
                title="Section"
                value={section || "none"}
                items={[{ id: "none", name: "No section" }, ...available]}
                change={(v) => setSection(v === "none" ? "" : v)}
              />
            </>
          )}
          {action && (
            <label className={label}>
              Reason or approval reference
              <Input
                required
                minLength={5}
                maxLength={250}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
            </label>
          )}
          <p className="text-xs text-slate-600">
            {end
              ? "Removes the student from active class lists immediately. " +
                (action === "COMPLETE"
                  ? "Confirm that all graduation requirements have been approved."
                  : "Use On break to resume later.")
              : "The new class becomes active immediately. Confirm the section and fee mapping before continuing. The original batch and previous records are retained."}
          </p>
          <Button
            disabled={busy || !destination || Boolean(action && reason.trim().length < 5)}
            onClick={() => void save()}
          >
            {busy
              ? progress
              : action
                ? "Confirm change"
                : chosen.length
                  ? "Confirm progression for " + chosen.length
                  : pending.enrollment.degree
                    ? "Confirm progression"
                    : "Confirm batch"}
          </Button>
        </div>
      ) : (
        <>
          {canAdvance && (
            <div className={line}>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setPaused(!paused);
                  setPage(1);
                  setChosen([]);
                  setMessage("");
                }}
              >
                {paused ? "Active students" : "On break"}
              </Button>
              {next &&
                !paused &&
                data?.items.some(
                  (row) => row.enrollment.degree && row.enrollment.status === "ACTIVE",
                ) && (
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        setChosen(
                          chosen.length
                            ? []
                            : data.items.filter(
                                (r) => r.enrollment.degree && r.enrollment.status === "ACTIVE",
                              ),
                        )
                      }
                    >
                      {chosen.length ? "Clear selection" : "Select this page"}
                    </Button>
                    <Button
                      size="sm"
                      disabled={!chosen.length}
                      onClick={() => begin(chosen[0]!, "", chosen)}
                    >
                      Review progression ({chosen.length})
                    </Button>
                  </div>
                )}
            </div>
          )}
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              setPage(1);
              setSearch(text.trim());
              setChosen([]);
              setRevision((v) => v + 1);
            }}
          >
            <Input
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Search by student or registration number"
              aria-label="Find student"
            />
            <Button>Search</Button>
          </form>
          {!data && !error && <p role="status">Loading students…</p>}
          {data && (
            <>
              <p className="text-xs text-slate-500">
                {data.total}{" "}
                {paused
                  ? data.total === 1
                    ? "student on break"
                    : "students on break"
                  : data.total === 1
                    ? "active student"
                    : "active students"}{" "}
                · {classes.find((c) => c.id === term.classId)?.name}
              </p>
              {data.total === 0 && (
                <p className="rounded-lg border border-dashed p-4 text-center text-slate-600">
                  {search
                    ? "No students matched your search."
                    : paused
                      ? "No students on a study break."
                      : "No active students in this semester."}
                </p>
              )}
              {data.items.map((row) => {
                const linked = row.enrollment.degree;
                return (
                  <div className={line + " border-t py-3"} key={row.id}>
                    <div>
                      <strong>
                        {canAdvance && linked && next && !paused && (
                          <input
                            type="checkbox"
                            aria-label={"Select " + row.name}
                            checked={chosen.some((c) => c.id === row.id)}
                            className="mr-2"
                            onChange={(e) =>
                              setChosen(
                                e.target.checked
                                  ? [...chosen, row]
                                  : chosen.filter((c) => c.id !== row.id),
                              )
                            }
                          />
                        )}
                        {row.name}
                      </strong>
                      <p className="text-xs text-slate-600">
                        {row.registrationNumber} ·{" "}
                        {sections.find((s) => s.id === row.enrollment.sectionId)?.name ||
                          "No section"}{" "}
                        ·{" "}
                        {linked
                          ? "Admission batch " + linked.batchName
                          : "Batch confirmation required"}
                      </p>
                      {entryLabel(linked?.entry) && (
                        <span className="text-xs font-semibold text-brand-700">
                          {entryLabel(linked?.entry)}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {linked && (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busy}
                          onClick={async () => {
                            setBusy(true);
                            setMessage("");
                            setError("");
                            try {
                              setTimeline({ name: row.name, rows: await history(row.id) });
                            } catch (e) {
                              setError(explain(e));
                            } finally {
                              setBusy(false);
                            }
                          }}
                        >
                          History
                        </Button>
                      )}
                      {canAdvance && linked && !paused && (
                        <>
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={busy}
                            onClick={() => begin(row, "REPEAT")}
                          >
                            Repeat
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={busy}
                            onClick={() => begin(row, "BREAK")}
                          >
                            Study break
                          </Button>
                          {term.semesterNumber === batch.durationYears * 2 && (
                            <Button
                              size="sm"
                              disabled={busy}
                              onClick={() => begin(row, "COMPLETE")}
                            >
                              Graduate
                            </Button>
                          )}
                        </>
                      )}
                      {canAdvance && paused && linked && row.enrollment.status === "ON_BREAK" && (
                        <Button size="sm" disabled={busy} onClick={() => begin(row, "RESUME")}>
                          Resume
                        </Button>
                      )}
                      {canAdvance && !paused && (!linked || next) && (
                        <Button size="sm" disabled={busy} onClick={() => begin(row)}>
                          {linked ? "Advance to semester " + next?.semesterNumber : "Link batch"}
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
              {data.totalPages > 1 && (
                <div className={line}>
                  <Button
                    size="sm"
                    disabled={page === 1}
                    onClick={() => {
                      setChosen([]);
                      setPage(page - 1);
                    }}
                  >
                    Previous
                  </Button>
                  {page} / {data.totalPages}
                  <Button
                    size="sm"
                    disabled={page >= data.totalPages}
                    onClick={() => {
                      setChosen([]);
                      setPage(page + 1);
                    }}
                  >
                    Next
                  </Button>
                </div>
              )}
              {!next && term.semesterNumber < batch.durationYears * 2 && (
                <p>Set up the next academic year before advancing students.</p>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}
