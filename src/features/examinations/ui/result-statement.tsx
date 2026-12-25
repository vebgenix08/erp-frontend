import { useState } from "react";
import { FileText, Printer } from "lucide-react";
import { Button } from "../../../shared/ui/button";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogTrigger,
} from "../../../shared/ui/dialog";
import { formatAppDate } from "../../../shared/lib/date-format";
import "./result-statement.css";

type Numeric = number | null | undefined;
type Component = {
  name?: string;
  componentName?: string;
  componentId?: string;
  status: string;
  score?: Numeric;
  maximumMarks: number;
};
type Statement = {
  resultVersion?: Numeric;
  attendanceFrom?: string | null;
  attendanceTo?: string | null;
  percentage?: Numeric;
  grade?: string | null;
  gradePointAverage?: Numeric;
  status: string;
  subjects: Array<{
    subjectName: string;
    classesHeld?: Numeric;
    classesAttended?: Numeric;
    components: Component[];
    grade?: string | null;
    percentage?: Numeric;
    status: string;
    credits?: Numeric;
    gradePoint?: Numeric;
  }>;
};
const number = (value: Numeric) =>
  value == null ? "—" : value.toLocaleString("en-IN", { maximumFractionDigits: 4 });
const percent = (value: Numeric) => (value == null ? "—" : number(value) + "%");
const label = (c: Component) => c.componentName ?? c.name ?? "Component";
const keyOf = (c: Component) => c.componentId ?? label(c);
const text = (s: string) =>
  s
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/^./, (v) => v.toUpperCase());
type Props = {
  result: Statement;
  name: string;
  registration: string;
  roll?: string | null | undefined;
  exam: string;
  issued?: string | null | undefined;
  campus?: string | null | undefined;
  group?: string | undefined;
  year?: string | null | undefined;
};
export function ResultStatement(props: Props) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button
          type="button"
          className="mt-1 inline-flex min-h-9 items-center gap-1.5 rounded-md text-xs font-semibold text-brand-700 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-brand-600"
        >
          <FileText aria-hidden size={15} />
          {props.issued ? "View marksheet" : "Review marksheet"}
        </button>
      </DialogTrigger>
      {open && (
        <DialogContent className="statement-dialog sm:max-w-6xl">
          <DialogHeader className="print:hidden">
            <DialogTitle>{props.issued ? "Published marksheet" : "Review copy"}</DialogTitle>
            <DialogDescription>Print or choose Save as PDF in the print window.</DialogDescription>
          </DialogHeader>
          <DialogBody className="statement-body bg-slate-50 p-3 sm:p-6">
            <AcademicStatement {...props} />
          </DialogBody>
          <div className="flex justify-end border-t border-slate-200 p-3 print:hidden">
            <Button type="button" onClick={() => window.print()}>
              <Printer />
              Print / Save PDF
            </Button>
          </div>
        </DialogContent>
      )}
    </Dialog>
  );
}
export function AcademicStatement({
  result,
  name,
  registration,
  roll,
  exam,
  issued,
  campus,
  group,
  year,
}: Props) {
  const { subjects } = result;
  const columns = new Map(
    subjects.flatMap((subject) => subject.components.map((c) => [keyOf(c), label(c)] as const)),
  );
  const creditBased = subjects.some((s) => s.credits != null);
  const gradePoints = subjects.some((s) => s.gradePoint != null);
  const period =
    result.attendanceFrom && result.attendanceTo
      ? formatAppDate(result.attendanceFrom) + " – " + formatAppDate(result.attendanceTo)
      : "";
  const details = [
    ["Student", name],
    ["Registration", registration],
    ["Roll number", roll],
    ["Programme / Class", group],
    ["Academic year", year],
    ["Teaching period", period],
  ].filter((pair) => pair[1]);
  return (
    <article className="academic-statement rounded-xl border border-slate-200 border-t-4 border-t-teal-600 bg-white p-4 text-slate-900 sm:p-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1 basis-72">
          {campus && <p className="mb-2 text-sm font-bold text-teal-800">{campus}</p>}
          <h2 className="text-lg font-bold tracking-tight sm:text-xl">
            Statement of marks and attendance
          </h2>
          <p className="mt-1 text-sm text-slate-700">{exam}</p>
        </div>
        <div className="text-xs leading-6">
          <strong className={issued ? "text-teal-800" : "text-amber-800"}>
            {issued ? "Published" : "Draft · Unpublished"}
            {result.resultVersion != null ? " · Version " + result.resultVersion : ""}
          </strong>
          {issued && <p>{formatAppDate(issued)}</p>}
        </div>
      </header>
      <dl className="my-4 grid grid-cols-2 gap-3 rounded-lg bg-slate-50 p-3 sm:grid-cols-3">
        {details.map(([k, v]) => (
          <div key={k}>
            <dt className="text-xs text-slate-600">{k}</dt>
            <dd className="text-sm font-semibold">{v}</dd>
          </div>
        ))}
      </dl>
      {subjects.length ? (
        <>
          <div
            role="region"
            aria-label="Subject marks and attendance"
            tabIndex={0}
            className="statement-grid overflow-x-auto rounded-lg border border-slate-200 focus-visible:outline-2 focus-visible:outline-brand-500"
          >
            <table className="w-full text-xs tabular-nums">
              <caption className="sr-only">Marks by component and teaching sessions</caption>
              <thead>
                <tr>
                  <th scope="col">{creditBased ? "Course" : "Subject"}</th>
                  <th scope="col">Classes held</th>
                  <th scope="col">Attended</th>
                  {Array.from(columns, ([key, column]) => (
                    <th key={key} scope="col">
                      {column}
                    </th>
                  ))}
                  {creditBased && <th scope="col">Credits</th>}
                  <th scope="col">Score</th>
                  <th scope="col">Grade</th>
                  {gradePoints && <th scope="col">Grade points</th>}
                  <th scope="col">Result</th>
                </tr>
              </thead>
              <tbody>
                {subjects.map((subject, i) => (
                  <tr key={i}>
                    <th scope="row">{subject.subjectName}</th>
                    <td data-title="Classes held">{number(subject.classesHeld)}</td>
                    <td data-title="Attended">{number(subject.classesAttended)}</td>
                    {Array.from(columns.keys(), (key) => {
                      const c = subject.components.find((component) => keyOf(component) === key);
                      return (
                        <td key={key} data-title={columns.get(key)}>
                          {!c
                            ? "—"
                            : c.status !== "SCORED"
                              ? text(c.status)
                              : c.score == null
                                ? "—"
                                : number(c.score) + " / " + number(c.maximumMarks)}
                        </td>
                      );
                    })}
                    {creditBased && <td data-title="Credits">{number(subject.credits)}</td>}
                    <td data-title="Score">{percent(subject.percentage)}</td>
                    <td data-title="Grade">{subject.grade ?? "—"}</td>
                    {gradePoints && <td data-title="Grade points">{number(subject.gradePoint)}</td>}
                    <td data-title="Result" className="font-semibold">
                      {text(subject.status)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="my-3 text-xs leading-5 text-slate-600">
            Component marks are shown against their maximum. Scores follow the examination scheme. A
            dash means unavailable or not applicable.
          </p>
        </>
      ) : (
        <p className="my-4 text-sm">No subject breakdown is available.</p>
      )}
      <footer className="flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-slate-200 pt-3 text-sm">
        <strong>Overall {percent(result.percentage)}</strong>
        {result.grade && <span>Grade {result.grade}</span>}
        {result.gradePointAverage != null && <span>GPA {number(result.gradePointAverage)}</span>}
        <strong className="ml-auto">{text(result.status)}</strong>
      </footer>
    </article>
  );
}

export function MarksheetBatch({
  statements,
  onClose,
}: {
  statements: Props[];
  onClose: () => void;
}) {
  return (
    <Dialog
      open
      onOpenChange={(value) => {
        if (!value) onClose();
      }}
    >
      <DialogContent className="statement-dialog sm:max-w-6xl">
        <DialogHeader className="print:hidden">
          <DialogTitle>Published marksheets ({statements.length})</DialogTitle>
          <DialogDescription>
            One student per document section. Save this combined file for authorized staff only.
          </DialogDescription>
        </DialogHeader>
        <DialogBody className="statement-body space-y-5 bg-slate-50 p-3 sm:p-6">
          {statements.map((props, index) => (
            <AcademicStatement key={index} {...props} />
          ))}
        </DialogBody>
        <div className="flex justify-end gap-3 border-t p-3 print:hidden">
          <Button variant="outline" onClick={onClose}>
            Close preview
          </Button>
          <Button onClick={() => window.print()}>
            <Printer />
            Print / Save PDF
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
