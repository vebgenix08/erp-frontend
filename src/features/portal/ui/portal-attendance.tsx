import { attendanceStamp } from "../model/portal-format";
import { useRememberedView } from "../../../shared/ui/view-state";
import { CalendarCheck, BookOpen, History } from "lucide-react";
import { useEffect, useState } from "react";
import type { PortalAttendanceSummary, PortalStudentSummary } from "../model/portal.types";
import { graphqlClient } from "../../../shared/api/graphql-client";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../../shared/ui/select";
import { Button } from "../../../shared/ui/button";
import { usePortalContext } from "../model/use-portal-context";
import {
  getPortalAcademicPresentation,
  getPortalAcademicPath,
} from "../model/portal-academic-context";
import { formatAppDate } from "../../../shared/lib/date-format";
import { PortalEmptyState, PortalAttendanceRing, PortalSwitch } from "./portal-components";

export function PortalAttendancePage({ audience }: { audience: "student" | "parent" }) {
  const { selectedStudent: student } = usePortalContext();
  if (!student) return null;
  return (
    <StudentAttendance
      key={student.studentId + ":" + student.degree?.semesterNumber}
      student={student}
      audience={audience}
    />
  );
}

const attendanceQuery = `query MyPortalSemesterAttendance($studentId:ID!, $semesterId:ID!) {
  myPortalSemesterAttendance(studentId:$studentId,semesterId:$semesterId) {
    held attended absent percentage
    bySubject { subjectName held attended percentage }
    recentSessions { date subjectName status startTime endTime corrected }
  }
}`;

function StudentAttendance({
  student,
  audience,
}: {
  student: PortalStudentSummary;
  audience: "parent" | "student";
}) {
  const [view, setView] = useRememberedView<string>(student.studentId + "/attendance", "Summary", [
    "Summary",
    "Recent classes",
  ]);
  const terms = student.studySemesters ?? [];
  const current = terms.find((t) => t.semesterNumber === student.degree?.semesterNumber);
  const [period, setPeriod] = useState("");
  const [reload, setReload] = useState(0);
  const [prior, setPrior] = useState<{
    id: string;
    data?: PortalAttendanceSummary;
    failed?: boolean;
  } | null>(null);
  const term = terms.find((t) => t.semesterId === period) ?? current;
  const previous = term && term !== current ? term.semesterId : "";
  const studentId = student.studentId;
  useEffect(() => {
    if (!previous) return;
    const controller = new AbortController();
    void graphqlClient<
      { myPortalSemesterAttendance: PortalAttendanceSummary },
      { studentId: string; semesterId: string }
    >(attendanceQuery, { studentId, semesterId: previous }, controller.signal, {
      bypassCache: true,
      cacheTimeMs: 0,
    })
      .then((result) => {
        if (!controller.signal.aborted)
          setPrior({ id: previous, data: result.myPortalSemesterAttendance });
      })
      .catch(() => {
        if (!controller.signal.aborted) setPrior({ id: previous, failed: true });
      });
    return () => controller.abort();
  }, [previous, studentId, reload]);
  const a = previous ? (prior?.id === previous ? prior.data : null) : student.attendance;
  const path =
    previous && term
      ? [
          student.programName,
          student.degree && "Batch " + student.degree.batchName,
          "Year " + term.studyYear,
          "Semester " + term.semesterNumber,
        ]
          .filter(Boolean)
          .join(" · ")
      : getPortalAcademicPath(student);
  const college = ["DEGREE", "DIPLOMA"].includes(getPortalAcademicPresentation(student).unitType);
  return (
    <div className="portal-page">
      {term && terms.length > 1 && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm font-semibold">Attendance period</span>
          <Select
            value={term.semesterId}
            onValueChange={(id) => {
              setPrior(null);
              setPeriod(id);
              setView("Summary");
            }}
          >
            <SelectTrigger className="w-full sm:w-72" aria-label="Semester">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {terms.map((t) => (
                <SelectItem key={t.semesterId} value={t.semesterId}>
                  Semester {t.semesterNumber} / Year {t.studyYear}
                  {t === current ? " (current)" : ""}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}
      {!a ? (
        prior?.failed ? (
          <div role="alert" className="portal-paper space-y-3 p-5 text-sm">
            <p>Could not load attendance for this semester.</p>
            <Button
              variant="outline"
              onClick={() => {
                setPrior(null);
                setReload((v) => v + 1);
              }}
            >
              Try again
            </Button>
          </div>
        ) : (
          <p role="status">Loading attendance…</p>
        )
      ) : (
        <>
          <section className="portal-summary">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="mb-1 text-xs font-medium text-emerald-100">
                  {audience === "parent" ? student.fullName : path}
                </p>
                <h2 className="text-xl font-bold tracking-tight">
                  {term ? "Semester attendance" : "Overall attendance"}
                </h2>
                {term && (
                  <p className="mt-1 text-xs text-emerald-100">
                    {formatAppDate(term.startDate)} – {formatAppDate(term.endDate)}
                  </p>
                )}
                {audience === "parent" && <p className="mt-1 text-xs text-emerald-100">{path}</p>}
              </div>
              <PortalAttendanceRing percentage={a.percentage} size={82} />
            </div>
            <dl className="mt-4 grid grid-cols-3 divide-x divide-white/20 border-t border-white/20 pt-4 text-center">
              {[
                ["Classes", a.held],
                ["Present", a.attended],
                ["Absent", a.absent],
              ].map(([label, count]) => (
                <div key={label}>
                  <dt className="text-xs text-emerald-100">{label}</dt>
                  <dd className="mt-1 text-xl font-bold tabular-nums">{count}</dd>
                </div>
              ))}
            </dl>
          </section>
          <PortalSwitch
            label="View attendance"
            options={["Summary", "Recent classes"]}
            value={view}
            onChange={setView}
          />
          {view === "Summary" ? (
            <section className="space-y-3">
              <h3 className="portal-heading">{college ? "By course" : "By subject"}</h3>
              <div className="portal-paper divide-y divide-slate-100">
                {a.bySubject.length ? (
                  a.bySubject.map((subject, i) => (
                    <div key={subject.subjectName + i} className="p-4 sm:p-5">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h4 className="text-sm font-semibold">{subject.subjectName}</h4>
                          <p className="mt-1 text-xs text-slate-600">
                            {subject.attended} of {subject.held} attended
                          </p>
                        </div>
                        <strong className="shrink-0 whitespace-nowrap text-base tabular-nums text-emerald-800">
                          {subject.held ? Number(subject.percentage.toFixed(2)) + "%" : "—"}
                        </strong>
                      </div>
                      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-emerald-600"
                          style={{ width: Math.min(100, Math.max(0, subject.percentage)) + "%" }}
                        />
                      </div>
                    </div>
                  ))
                ) : (
                  <PortalEmptyState
                    icon={BookOpen}
                    title="No attendance recorded"
                    message={`Your ${college ? "course" : "subject"} summary will appear after a teacher submits attendance.`}
                  />
                )}
              </div>
            </section>
          ) : (
            <section className="space-y-3">
              <h3 className="portal-heading">Recent classes</h3>
              <div className="portal-paper divide-y divide-slate-100">
                {a.recentSessions.length ? (
                  a.recentSessions.map((item, index) => (
                    <div key={index} className="flex items-center gap-3 p-4">
                      <CalendarCheck size={18} aria-hidden className="shrink-0 text-slate-500" />
                      <div className="min-w-0 flex-1">
                        <h4 className="text-sm font-semibold">{item.subjectName}</h4>
                        <p className="mt-1 text-xs text-slate-600">{attendanceStamp(item)}</p>
                      </div>
                      <span
                        className={
                          item.status === "PRESENT"
                            ? "font-semibold text-emerald-700"
                            : "font-semibold text-rose-700"
                        }
                      >
                        {item.status === "PRESENT" ? "Present" : "Absent"}
                      </span>
                    </div>
                  ))
                ) : (
                  <PortalEmptyState
                    icon={History}
                    title="No recent classes"
                    message="Dates and attendance will appear here once recorded."
                  />
                )}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
