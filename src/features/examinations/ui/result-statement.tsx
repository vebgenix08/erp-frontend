import { useState } from "react";
import { FileText } from "lucide-react";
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
import {
  AcademicLetterhead,
  CandidateIdentity,
  DocumentSignatures,
  PrintDocuments,
  type AcademicDocumentOrigin,
} from "./academic-document";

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
  cumulativeGradePointAverage?: Numeric;
  status: string;
  subjects: Array<{
    subjectName: string;
    courseCode?: string | null;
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
const keyOf = (c: Component) => label(c).trim().toLowerCase();
const text = (s: string) =>
  s
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/^./, (v) => v.toUpperCase());
type Props = AcademicDocumentOrigin & {
  result: Statement;
  name: string;
  registration: string;
  roll?: string | null | undefined;
  exam: string;
  issued?: string | null | undefined;
  group?: string | undefined;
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
            <PrintDocuments />
          </div>
        </DialogContent>
      )}
    </Dialog>
  );
}
function componentValue(c?: Component) {
  if (!c) return "—";
  if (c.status !== "SCORED") return text(c.status);
  return c.score == null ? "—" : number(c.score) + " / " + number(c.maximumMarks);
}

function sumMarks(components: Component[]) {
  if (
    !components.length ||
    components.some(
      (c) =>
        c.status !== "SCORED" ||
        c.score == null ||
        !Number.isFinite(c.score) ||
        !Number.isFinite(c.maximumMarks),
    )
  )
    return null;
  return (
    number(components.reduce((a, c) => a + (c.score ?? 0), 0)) +
    " / " +
    number(components.reduce((a, c) => a + c.maximumMarks, 0))
  );
}

export function AcademicStatement({
  result,
  name,
  registration,
  roll,
  exam,
  issued,
  group,
  ...origin
}: Props) {
  const { subjects } = result;
  const creditBased = subjects.some((s) => (s.credits ?? 0) > 0);
  const points = subjects.some((s) => s.gradePoint != null);
  const attendance = subjects.some((s) => s.classesHeld != null || s.classesAttended != null);
  const grades = subjects.some((s) => s.grade);
  const percentages = subjects.some((s) => s.percentage != null);
  const columns = new Map(
    subjects.flatMap((s) => s.components.map((c) => [keyOf(c), label(c)] as const)),
  );
  const condensed =
    columns.size > (creditBased || points ? 2 : 3) ||
    subjects.some((s) => new Set(s.components.map(keyOf)).size !== s.components.length);
  const multiple = subjects.some((s) => s.components.length > 1);
  const raw =
    subjects.every((s) => s.status !== "WITHHELD" && s.components.length) &&
    result.status !== "WITHHELD"
      ? sumMarks(subjects.flatMap((s) => s.components))
      : null;
  const period =
    result.attendanceFrom && result.attendanceTo
      ? formatAppDate(result.attendanceFrom) + " – " + formatAppDate(result.attendanceTo)
      : "";
  const completeAttendance =
    attendance && subjects.every((s) => s.classesHeld != null && s.classesAttended != null);
  const sessions = completeAttendance
    ? subjects.reduce((a, s) => a + (s.classesAttended ?? 0), 0) +
      " / " +
      subjects.reduce((a, s) => a + (s.classesHeld ?? 0), 0)
    : null;
  const creditTotals =
    creditBased &&
    subjects.every((s) => s.credits != null && s.status !== "WITHHELD") &&
    result.status !== "WITHHELD";
  const credits = creditTotals
    ? number(subjects.reduce((a, s) => a + (s.status === "PASS" ? (s.credits ?? 0) : 0), 0)) +
      " / " +
      number(subjects.reduce((a, s) => a + (s.credits ?? 0), 0))
    : null;
  const creditPoints =
    creditTotals && subjects.every((s) => s.gradePoint != null)
      ? number(subjects.reduce((total, s) => total + (s.gradePoint ?? 0) * (s.credits ?? 0), 0))
      : null;
  const summary = [
    ["Raw marks", creditPoints ? null : raw],
    ...(result.percentage != null ? [["Overall", percent(result.percentage)]] : []),
    ...(result.grade ? [["Grade", result.grade]] : []),
    ...(credits ? [["Credits passed", credits]] : []),
    ["Credit points", creditPoints],
    ...(result.gradePointAverage != null
      ? [["Examination", "GPA " + number(result.gradePointAverage)]]
      : []),
    ...(issued && creditTotals && result.cumulativeGradePointAverage != null
      ? [["Cumulative", "CGPA " + number(result.cumulativeGradePointAverage)]]
      : []),
    ...(!creditBased && subjects.length && result.status !== "WITHHELD"
      ? [
          [
            "Subjects passed",
            subjects.filter((s) => s.status === "PASS").length + " of " + subjects.length,
          ],
        ]
      : []),
    ["Result", text(result.status)],
  ].filter(([, v]) => v);
  return (
    <article className="academic-statement">
      <AcademicLetterhead
        {...origin}
        exam={exam}
        title={creditBased ? "Statement of marks and credits" : "Statement of marks"}
        state={
          <b className={issued ? "" : "document-draft"}>
            {issued ? "Published" : "Draft · Unpublished"}
          </b>
        }
      />
      <CandidateIdentity
        name={name}
        registration={registration}
        roll={roll}
        group={[origin.programName, group].filter(Boolean).join(" · ")}
        period={attendance ? period : ""}
        issued={issued ? formatAppDate(issued) : ""}
      />
      {subjects.length ? (
        <section>
          <h3 className="document-heading">{creditBased ? "Course results" : "Subject results"}</h3>
          <div
            role="region"
            aria-label="Subject marks and attendance"
            tabIndex={0}
            className="statement-grid"
          >
            <table>
              <caption className="sr-only">Marks by component and teaching sessions</caption>
              <thead>
                <tr>
                  <th scope="col">{creditBased ? "Course" : "Subject"}</th>
                  {attendance && (
                    <>
                      <th scope="col">Classes held</th>
                      <th scope="col">Attended</th>
                    </>
                  )}
                  {condensed ? (
                    <th scope="col" className="component-list">
                      Assessment marks
                    </th>
                  ) : (
                    Array.from(columns, ([key, title]) => (
                      <th key={key} scope="col">
                        {title}
                      </th>
                    ))
                  )}
                  {multiple && <th scope="col">Raw total</th>}
                  {percentages && <th scope="col">Score</th>}
                  {grades && <th scope="col">Grade</th>}
                  {creditBased && <th scope="col">Credits</th>}
                  {points && <th scope="col">Grade points</th>}
                  <th scope="col">Result</th>
                </tr>
              </thead>
              <tbody>
                {subjects.map((s, i) => (
                  <tr key={i}>
                    <th scope="row">
                      {s.subjectName}
                      {s.courseCode && <small className="document-code">{s.courseCode}</small>}
                    </th>
                    {attendance && (
                      <>
                        <td data-title="Classes held">{number(s.classesHeld)}</td>
                        <td data-title="Attended">{number(s.classesAttended)}</td>
                      </>
                    )}
                    {condensed ? (
                      <td data-title="Assessment marks" className="component-list">
                        {s.components.map((c, j) => (
                          <div key={j}>
                            <span>{label(c)}</span> <b>{componentValue(c)}</b>
                          </div>
                        ))}
                      </td>
                    ) : (
                      Array.from(columns, ([key, title]) => (
                        <td key={key} data-title={title}>
                          {componentValue(s.components.find((c) => keyOf(c) === key))}
                        </td>
                      ))
                    )}
                    {multiple && (
                      <td data-title="Raw total">
                        <b>{s.status !== "WITHHELD" ? (sumMarks(s.components) ?? "—") : "—"}</b>
                      </td>
                    )}
                    {percentages && <td data-title="Score">{percent(s.percentage)}</td>}
                    {grades && (
                      <td data-title="Grade">
                        <b>{s.grade ?? "—"}</b>
                      </td>
                    )}
                    {creditBased && <td data-title="Credits">{number(s.credits)}</td>}
                    {points && <td data-title="Grade points">{number(s.gradePoint)}</td>}
                    <td data-title="Result">{text(s.status)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {sessions && (
            <p className="document-sessions">
              Classes attended / held <b>{sessions}</b>
            </p>
          )}
        </section>
      ) : (
        <p>No subject breakdown is available.</p>
      )}
      <div className="document-summary">
        <dl>
          {summary.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
        <p className="document-note">
          Marks are shown against the maximum for each component.{" "}
          {raw && "Raw totals are unweighted. "}The examination scheme determines final scores and
          grades.
        </p>
      </div>
      <DocumentSignatures
        labels={
          creditBased
            ? ["Head of Department", "Controller of Examinations"]
            : ["Class Teacher", "Principal"]
        }
        registration={registration}
        exam={exam}
      />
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
          <PrintDocuments />
        </div>
      </DialogContent>
    </Dialog>
  );
}
