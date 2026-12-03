import { BookOpenCheck, CalendarDays, Trophy } from "lucide-react";
import { usePortalContext } from "../model/use-portal-context";
import { getPortalAcademicPresentation } from "../model/portal-academic-context";
import { formatAppDate } from "../../../shared/lib/date-format";
import { PortalEmptyState, PortalPageHeading } from "./portal-components";

function time(value: string) {
  const match = value.match(/^(\d{1,2}):(\d{2})/);
  if (!match) return value;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour > 23 || minute > 59) return value;
  return `${hour % 12 || 12}:${String(minute).padStart(2, "0")} ${hour >= 12 ? "PM" : "AM"}`;
}

const badge = (status: string) =>
  status === "PASS" || status === "RESULTS_PUBLISHED"
    ? "bg-emerald-50 text-emerald-700"
    : status === "FAIL"
      ? "bg-rose-50 text-rose-700"
      : "bg-slate-100 text-slate-700";

export function PortalResultsPage({ audience }: { audience: "student" | "parent" }) {
  const { selectedStudent } = usePortalContext();
  const examinations = selectedStudent?.examinations ?? [];
  const results = selectedStudent?.results ?? [];
  const academic = selectedStudent ? getPortalAcademicPresentation(selectedStudent) : null;
  const title =
    audience === "parent"
      ? academic?.unitType === "SCHOOL"
        ? "Results & progress"
        : "Academic progress"
      : (academic?.resultsLabel ?? "Assessments & results");

  return (
    <div className="space-y-5">
      <PortalPageHeading
        title={title}
        description={`${selectedStudent?.programName ? `${selectedStudent.programName} · ` : ""}${selectedStudent?.className ?? "Current level"} · Published schedules and officially released results.`}
      />
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center gap-2 border-b border-slate-100 px-4 py-3 sm:px-5">
          <CalendarDays className="text-slate-500" size={17} />
          <h3 className="text-sm font-semibold text-slate-900">
            Published {academic?.unitType === "SCHOOL" ? "exam" : "assessment"} schedule
          </h3>
        </div>
        {examinations.length ? (
          <div className="divide-y divide-slate-100">
            {examinations.map((exam, index) => (
              <article
                key={`${exam.name}-${exam.startDate}-${index}`}
                className="px-4 py-4 sm:px-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h4 className="font-semibold text-slate-900">{exam.name}</h4>
                    <p className="mt-1 text-xs text-slate-500">
                      {formatAppDate(exam.startDate)}
                      {exam.endDate !== exam.startDate
                        ? ` – ${formatAppDate(exam.endDate)}`
                        : ""} · {exam.mode.replaceAll("_", " ")}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-1 text-xs font-semibold ${badge(exam.status)}`}
                  >
                    {exam.status.replaceAll("_", " ")}
                  </span>
                </div>
                {exam.papers.length ? (
                  <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                    {exam.papers.map((paper, paperIndex) => (
                      <div
                        key={`${paper.subjectName}-${paper.date}-${paperIndex}`}
                        className="rounded-xl border border-slate-200 bg-slate-50/70 p-3"
                      >
                        <p className="text-sm font-semibold text-slate-900">{paper.subjectName}</p>
                        <p className="mt-1 text-xs text-slate-600">
                          {formatAppDate(paper.date)} · {time(paper.startTime)} ·{" "}
                          {paper.durationMinutes} min
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          Maximum {paper.maximumMarks} marks
                        </p>
                      </div>
                    ))}
                  </div>
                ) : null}
              </article>
            ))}
          </div>
        ) : (
          <PortalEmptyState
            title="No published examination schedule"
            message="Examinations appear here after the institution publishes their schedule for your class or programme."
          />
        )}
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center gap-2 border-b border-slate-100 px-4 py-3 sm:px-5">
          <Trophy className="text-slate-500" size={17} />
          <h3 className="text-sm font-semibold text-slate-900">
            Published {academic?.unitType === "SCHOOL" ? "results" : "grades and results"}
          </h3>
        </div>
        {results.length ? (
          <div className="divide-y divide-slate-100">
            {results.map((result, index) => (
              <article
                key={`${result.examinationName}-${result.publishedAt}-${index}`}
                className="px-4 py-4 sm:px-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h4 className="font-semibold text-slate-900">{result.examinationName}</h4>
                    <p className="mt-1 text-xs text-slate-500">
                      Published {formatAppDate(result.publishedAt.slice(0, 10))}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {result.percentage !== null && result.percentage !== undefined ? (
                      <span className="text-lg font-bold tabular-nums text-slate-950">
                        {result.percentage.toFixed(2)}%
                      </span>
                    ) : null}
                    {result.grade ? (
                      <span className="rounded-lg bg-blue-50 px-2.5 py-1.5 text-sm font-bold text-blue-800">
                        {result.grade}
                      </span>
                    ) : null}
                    <span
                      className={`rounded-full px-2.5 py-1 text-xs font-semibold ${badge(result.status)}`}
                    >
                      {result.status}
                    </span>
                  </div>
                </div>
                <div className="mt-3 overflow-x-auto rounded-xl border border-slate-200">
                  <table className="w-full min-w-[34rem] text-left text-xs">
                    <thead className="bg-slate-50 text-slate-500">
                      <tr>
                        <th className="px-3 py-2 font-semibold">Subject</th>
                        <th className="px-3 py-2 font-semibold">Components</th>
                        <th className="px-3 py-2 font-semibold">Grade</th>
                        <th className="px-3 py-2 font-semibold">Outcome</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {result.subjects.map((subject, subjectIndex) => (
                        <tr key={`${subject.subjectName}-${subjectIndex}`}>
                          <td className="px-3 py-3 font-semibold text-slate-900">
                            {subject.subjectName}
                          </td>
                          <td className="px-3 py-3 text-slate-600">
                            {subject.components.length
                              ? subject.components.map((component, componentIndex) => (
                                  <span
                                    key={`${component.name}-${componentIndex}`}
                                    className="mr-2 inline-flex items-center gap-1"
                                  >
                                    <BookOpenCheck size={12} /> {component.name}:{" "}
                                    {component.score === null || component.score === undefined
                                      ? component.status
                                      : `${component.score}/${component.maximumMarks}`}
                                  </span>
                                ))
                              : subject.percentage !== null && subject.percentage !== undefined
                                ? `${subject.percentage.toFixed(2)}%`
                                : "—"}
                          </td>
                          <td className="px-3 py-3 text-slate-700">{subject.grade ?? "—"}</td>
                          <td className="px-3 py-3">
                            <span
                              className={`rounded-full px-2 py-1 font-semibold ${badge(subject.status)}`}
                            >
                              {subject.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <PortalEmptyState
            title="No results published"
            message="Results stay hidden until the institution completes its review and publishes the official result version."
          />
        )}
      </section>
    </div>
  );
}
