import { useEffect, useState } from "react";
import { FileText } from "lucide-react";
import { graphqlClient } from "../../../shared/api/graphql-client";
import { formatAppDate } from "../../../shared/lib/date-format";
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
import {
  AcademicLetterhead,
  PrintDocuments,
  type AcademicDocumentOrigin,
} from "./academic-document";
import type { PortalPublishedResult } from "../../portal/model/portal.types";

type Course = Pick<
  PortalPublishedResult["subjects"][number],
  "subjectName" | "courseCode" | "credits" | "gradePoint" | "grade" | "status"
>;
type Attempt = Course & {
  resultId: string;
  offeringId: string;
  academicYearId: string;
  classId: string;
  exam: string;
  publishedAt: string;
  gradePointAverage?: number | null;
  cumulativeGradePointAverage?: number | null;
  eligible: boolean;
  registered: boolean;
  version: number;
};
type Group = {
  name: string;
  publishedAt: string;
  year?: string | null | undefined;
  semester?: number | null | undefined;
  sgpa?: number | null | undefined;
  cgpa?: number | null | undefined;
  courses: (Course | Attempt)[];
};
type Source =
  | { results: PortalPublishedResult[] }
  | {
      studentId: string;
      manage: boolean;
      history: Array<{
        academicYearId: string;
        classId: string;
        degree?: { semesterNumber: number };
      }>;
      years: Array<{ id: string; startDate: string; endDate: string }>;
    };
function groupRecords(rows: Attempt[], source: Extract<Source, { studentId: string }>) {
  const groups = new Map<string, Group>();
  for (const row of rows) {
    const year = source.years.find((y) => y.id === row.academicYearId);
    const entry = source.history.find(
      (h) => h.classId === row.classId && h.academicYearId === row.academicYearId,
    );
    const group = groups.get(row.resultId) ?? {
      name: row.exam,
      publishedAt: row.publishedAt,
      year: year ? year.startDate.slice(0, 4) + "\u2013" + year.endDate.slice(0, 4) : undefined,
      semester: entry?.degree?.semesterNumber,
      sgpa: row.gradePointAverage,
      cgpa: row.cumulativeGradePointAverage,
      courses: [] as Attempt[],
    };
    group.courses.push(row);
    groups.set(row.resultId, group);
  }
  return [...groups.values()];
}
const query =
  "query PublishedDegreeCourses($id:ID!){degreeAcademicRecord(id:$id){resultId offeringId courseCode subjectName credits grade gradePoint gradePointAverage cumulativeGradePointAverage publishedAt exam status academicYearId classId eligible registered version}}";
const reportError = (e: unknown) =>
  e instanceof Error ? e.message : "Unable to retrieve the academic record.";
export function DegreeStatement({
  name,
  registration,
  origin,
  source,
}: {
  name: string;
  registration?: string | null | undefined;
  origin: AcademicDocumentOrigin;
  source: Source;
}) {
  const [open, setOpen] = useState(false);
  const [attempts, setAttempts] = useState<Attempt[]>();
  const [revision, setRevision] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<Attempt>();
  const id = "studentId" in source ? source.studentId : undefined;
  useEffect(() => {
    if (!open || !id) return;
    let live = true;
    setError("");
    setAttempts(undefined);
    void graphqlClient<{ degreeAcademicRecord: Attempt[] }, { id: string }>(
      query,
      { id },
      undefined,
      { bypassCache: true },
    )
      .then((r) => {
        if (live) setAttempts(r.degreeAcademicRecord);
      })
      .catch((e) => {
        if (live) setError(reportError(e));
      });
    return () => {
      live = false;
    };
  }, [id, open, revision]);
  const groups: Group[] =
    "results" in source
      ? source.results.map((row) => ({
          name: row.examinationName,
          year: row.academicYear,
          semester: row.semesterNumber,
          publishedAt: row.publishedAt,
          sgpa: row.gradePointAverage,
          cgpa: row.cumulativeGradePointAverage,
          courses: row.subjects,
        }))
      : groupRecords(attempts ?? [], source);
  groups.sort(
    (a, b) =>
      (a.semester ?? Infinity) - (b.semester ?? Infinity) ||
      Date.parse(a.publishedAt) - Date.parse(b.publishedAt),
  );
  async function save(row: Attempt) {
    if (!id || busy || !("manage" in source && source.manage)) return;
    const input = {
      studentId: id,
      resultId: row.resultId,
      offeringId: row.offeringId,
      version: row.version,
      register: !row.registered,
    };
    setBusy(true);
    setError("");
    try {
      await graphqlClient<{ recordDegreeBacklog: boolean }, { input: typeof input }>(
        "mutation UpdateBacklog($input:DegreeBacklogInput!){recordDegreeBacklog(input:$input)}",
        { input },
      );
      setSelected(undefined);
      setRevision((r) => r + 1);
    } catch (e) {
      setError(reportError(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        setOpen(v);
        setSelected(undefined);
        setError("");
        setAttempts(undefined);
      }}
    >
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <FileText size={15} />
          Consolidated record
        </Button>
      </DialogTrigger>
      {open && (
        <DialogContent className="statement-dialog sm:max-w-6xl">
          <DialogHeader className="print:hidden">
            <DialogTitle>Consolidated academic record</DialogTitle>
            <DialogDescription>
              Published courses and grades across academic years. Save a PDF from the print window.
            </DialogDescription>
          </DialogHeader>
          <DialogBody className="statement-body bg-slate-50 p-3 sm:p-6">
            {error && (
              <p role="alert" className="mb-2 text-red-700 print:hidden">
                {error}{" "}
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setSelected(undefined);
                    setRevision((r) => r + 1);
                  }}
                >
                  Reload
                </Button>
              </p>
            )}
            {groups.length ? (
              <article className="academic-statement">
                <AcademicLetterhead
                  {...origin}
                  title="Consolidated academic record"
                  exam={origin.programName || "Degree programme"}
                  state={<b>Published results</b>}
                />
                <div className="my-4 flex flex-wrap justify-between gap-2 font-bold">
                  <span>{name}</span>
                  {registration && <span>Registration No. {registration}</span>}
                </div>
                {groups.map((g, i) => (
                  <section key={i} className="mb-5">
                    <h3 className="font-bold">
                      {[g.semester ? "Semester " + g.semester : null, g.year, g.name]
                        .filter(Boolean)
                        .join(" / ")}
                    </h3>
                    <p className="mb-2 text-xs">Published {formatAppDate(g.publishedAt)}</p>
                    <div className="statement-grid overflow-x-auto">
                      <table>
                        <thead>
                          <tr>
                            {["Course", "Credits", "Grade", "Points", "Result"].map((h) => (
                              <th scope="col" key={h}>
                                {h}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {g.courses.map((c, j) => (
                            <tr key={j}>
                              <td data-title="Course">
                                {c.subjectName}
                                {c.courseCode && <div className="text-xs">{c.courseCode}</div>}
                              </td>
                              <td data-title="Credits">{c.credits ?? "\u2014"}</td>
                              <td data-title="Grade">
                                {c.status === "WITHHELD" ? "\u2014" : (c.grade ?? "\u2014")}
                              </td>
                              <td data-title="Points">
                                {c.status === "WITHHELD" ? "\u2014" : (c.gradePoint ?? "\u2014")}
                              </td>
                              <td data-title="Result">
                                {c.status.replaceAll("_", " ")}
                                {"eligible" in c && c.eligible && (
                                  <div className="mt-1 print:hidden">
                                    {c.registered && <strong>Registered for backlog</strong>}
                                    {"manage" in source &&
                                      source.manage &&
                                      (selected === c ? (
                                        <div className="grid max-w-60 gap-1">
                                          <span>
                                            {c.registered
                                              ? "Withdraw this backlog registration?"
                                              : "Register this course for follow-up? Exam enrolment is separate."}
                                          </span>
                                          <Button
                                            size="sm"
                                            disabled={busy}
                                            onClick={() => void save(c)}
                                          >
                                            Confirm
                                          </Button>
                                          <Button
                                            size="sm"
                                            variant="outline"
                                            disabled={busy}
                                            onClick={() => setSelected(undefined)}
                                          >
                                            Cancel
                                          </Button>
                                        </div>
                                      ) : (
                                        <Button
                                          variant="outline"
                                          size="sm"
                                          disabled={busy}
                                          onClick={() => setSelected(c)}
                                        >
                                          {c.registered ? "Withdraw" : "Register backlog"}
                                        </Button>
                                      ))}
                                  </div>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <p className="mt-2 flex gap-4 font-semibold">
                      {g.sgpa != null && <span>SGPA {g.sgpa.toFixed(2)}</span>}
                      {g.cgpa != null && <span>CGPA {g.cgpa.toFixed(2)}</span>}
                    </p>
                  </section>
                ))}
              </article>
            ) : (
              !error && (
                <p role="status">
                  {id && !attempts ? "Loading published results..." : "No published courses yet."}
                </p>
              )
            )}
          </DialogBody>
          {!!groups.length && (
            <div className="flex justify-end border-t p-3 print:hidden">
              <PrintDocuments />
            </div>
          )}
        </DialogContent>
      )}
    </Dialog>
  );
}
