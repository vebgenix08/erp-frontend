import { DegreeStatement } from "../../examinations/ui/degree-statement";
import { ResultStatement } from "../../examinations/ui/result-statement";
import { PracticeList } from "./practice-list";
import { BookOpenCheck, CalendarDays, ChevronDown, GraduationCap } from "lucide-react";
import { useRememberedView } from "../../../shared/ui/view-state";
import { usePortalContext } from "../model/use-portal-context";
import {
  getPortalAcademicPresentation,
  getPortalAcademicPath,
} from "../model/portal-academic-context";
import { formatAppDate } from "../../../shared/lib/date-format";
import { PortalEmptyState, PortalHeading, PortalSwitch } from "./portal-components";
import { readableStatus, portalTime } from "../model/portal-format";

function Status({ value }: { value: string }) {
  return (
    <span
      className={
        "rounded-lg px-2 py-1 text-xs font-semibold " +
        (value === "PASS" || value === "RESULTS_PUBLISHED"
          ? "bg-emerald-50 text-emerald-800"
          : value === "FAIL"
            ? "bg-rose-50 text-rose-800"
            : "bg-slate-100 text-slate-600")
      }
    >
      {readableStatus(value)}
    </span>
  );
}

export function PortalResultsPage({ audience }: { audience: "parent" | "student" }) {
  const { selectedStudent: student } = usePortalContext();
  const [tab, setTab] = useRememberedView<string>(
    student?.studentId + "/results",
    student?.results.length || !student?.examinations.length ? "Results" : "Schedule",
    ["Results", "Schedule"],
  );
  if (!student) return null;
  const { results, examinations } = student;
  const academic = getPortalAcademicPresentation(student);
  return (
    <div className="portal-page">
      <PortalHeading
        icon={GraduationCap}
        title={
          audience === "parent"
            ? student.fullName
            : academic.unitType === "SCHOOL"
              ? "Academic progress"
              : "Academic record"
        }
        detail={getPortalAcademicPath(student)}
      />
      <PracticeList
        key={student.studentId}
        studentId={student.studentId}
        audience={audience}
        items={student.practice}
      />
      <PortalSwitch
        label="Examinations"
        options={["Results", "Schedule"]}
        value={tab}
        onChange={setTab}
      />
      {tab === "Results" && academic.unitType === "DEGREE" && results.length > 0 && (
        <div className="flex justify-end">
          <DegreeStatement
            key={student.studentId}
            name={student.fullName}
            registration={student.registrationNumber}
            origin={{
              campus: student.campusName,
              institutionName: student.institutionName,
              address: student.campusAddress,
              contactPhone: student.campusContactPhone,
              contactEmail: student.campusContactEmail,
              curriculum: student.curriculum,
              affiliationName: student.affiliationName,
              affiliationNumber: student.affiliationNumber,
              programName: student.programName,
            }}
            source={{ results }}
          />
        </div>
      )}
      {tab === "Results" ? (
        results.length ? (
          results.map((result, index) => (
            <section className="portal-paper overflow-hidden" key={index}>
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-emerald-900/10 bg-emerald-50 p-5">
                <div>
                  <p className="portal-kicker">Published {formatAppDate(result.publishedAt)}</p>
                  <h3 className="mt-1 text-lg font-bold tracking-tight">
                    {result.examinationName}{" "}
                    {result.semesterNumber && (
                      <span className="block text-xs font-semibold">
                        Semester {result.semesterNumber} / {result.academicYear}
                      </span>
                    )}
                  </h3>
                  {student && (
                    <ResultStatement
                      result={result}
                      name={student.fullName}
                      registration={student.registrationNumber}
                      roll={student.degree ? result.rollNumber : student.rollNumber}
                      exam={result.examinationName}
                      issued={result.publishedAt}
                      campus={student.campusName}
                      institutionName={student.institutionName}
                      address={student.campusAddress}
                      contactPhone={student.campusContactPhone}
                      contactEmail={student.campusContactEmail}
                      curriculum={student.curriculum}
                      affiliationName={student.affiliationName}
                      affiliationNumber={student.affiliationNumber}
                      group={[
                        student.programName,
                        student.degree ? result.className : student.className,
                        student.degree ? result.sectionName : student.sectionName,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                      year={student.degree ? result.academicYear : student.academicYear}
                    />
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-3 font-bold text-emerald-900">
                  {result.percentage != null && (
                    <span className="text-2xl tabular-nums">{result.percentage.toFixed(2)}%</span>
                  )}
                  {result.grade && <span className="text-lg">{result.grade}</span>}
                  {result.gradePointAverage != null && <span>GPA {result.gradePointAverage}</span>}
                  {result.cumulativeGradePointAverage != null && (
                    <span>CGPA {result.cumulativeGradePointAverage}</span>
                  )}
                  <Status value={result.status} />
                </div>
              </div>
              <div className="divide-y divide-slate-100 px-4 sm:px-5">
                {result.subjects.map((subject, i) => {
                  const row = (
                    <>
                      <span className="min-w-24 flex-1">
                        <span className="block text-sm font-semibold">
                          {subject.subjectName}
                          {subject.courseCode && " · " + subject.courseCode}
                        </span>
                        {subject.percentage != null && (
                          <span className="mt-1 block text-xs text-slate-600">
                            {subject.percentage.toFixed(2)}%
                          </span>
                        )}
                      </span>
                      {subject.grade && <strong className="text-base">{subject.grade}</strong>}
                      <Status value={subject.status} />
                    </>
                  );
                  if (!subject.components.length)
                    return (
                      <div className="flex flex-wrap items-center gap-3 py-4" key={i}>
                        {row}
                      </div>
                    );
                  return (
                    <details className="group" key={i}>
                      <summary className="flex flex-wrap items-center gap-3 py-4">
                        {row}
                        <ChevronDown
                          size={17}
                          className="text-slate-500 transition-transform group-open:rotate-180"
                        />
                      </summary>
                      <div className="mb-4 rounded-xl bg-slate-50 px-3">
                        <dl className="divide-y divide-slate-200/75">
                          {subject.components.map((part, j) => (
                            <div key={j} className="flex justify-between gap-4 py-3 text-sm">
                              <dt>{part.name}</dt>
                              <dd className="shrink-0 font-semibold tabular-nums">
                                {part.score == null
                                  ? readableStatus(part.status)
                                  : `${part.score} / ${part.maximumMarks}`}
                              </dd>
                            </div>
                          ))}
                        </dl>
                      </div>
                    </details>
                  );
                })}
              </div>
            </section>
          ))
        ) : (
          <div className="portal-paper">
            <PortalEmptyState
              icon={BookOpenCheck}
              title="No results published"
              message="Marks and grades will appear here once your institution releases them."
            />
          </div>
        )
      ) : examinations.length ? (
        examinations.map((exam, i) => (
          <section key={i} className="portal-paper p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="portal-heading">{exam.name}</h3>
              <Status value={exam.status} />
            </div>
            <p className="mt-1 text-[13px] text-slate-600">
              {formatAppDate(exam.startDate)}
              {exam.endDate !== exam.startDate ? " – " + formatAppDate(exam.endDate) : ""} ·{" "}
              {readableStatus(exam.mode)}
            </p>
            {exam.papers.map((paper, j) => (
              <div
                key={j}
                className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4"
              >
                <div className="min-w-0 break-words">
                  <h4 className="text-sm font-semibold">{paper.subjectName}</h4>
                  {paper.componentName && (
                    <p className="mt-1 text-xs font-medium text-slate-700">{paper.componentName}</p>
                  )}
                  <p className="mt-1 text-xs text-slate-600">
                    {paper.durationMinutes} min · {paper.maximumMarks} marks
                  </p>
                </div>
                <p className="font-medium tabular-nums text-emerald-800">
                  {formatAppDate(paper.date)} · {portalTime(paper.startTime)}
                </p>
              </div>
            ))}
          </section>
        ))
      ) : (
        <div className="portal-paper">
          <PortalEmptyState
            icon={CalendarDays}
            title="No schedule published"
            message="Exam dates and timings will appear here once published."
          />
        </div>
      )}
    </div>
  );
}
