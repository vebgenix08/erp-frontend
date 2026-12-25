import {
  BookOpen,
  CalendarDays,
  ChevronRight,
  GraduationCap,
  Newspaper,
  Wallet,
} from "lucide-react";
import { Link } from "react-router-dom";
import {
  getPortalAcademicPath,
  getPortalAcademicPresentation,
} from "../model/portal-academic-context";
import type { PortalStudentSummary } from "../model/portal.types";
import { PortalAttendanceRing } from "./portal-components";
import { formatPortalYear } from "../model/portal-format";

export function PortalOverview({
  student,
  audience,
}: {
  student: PortalStudentSummary;
  audience: "parent" | "student";
}) {
  const { attendance } = student;
  const parent = audience === "parent";
  const academic = getPortalAcademicPresentation(student);
  const year = formatPortalYear(student.academicYear);
  const shortcuts = [
    parent
      ? { path: "notices", title: "Updates", icon: Newspaper }
      : { path: "timetable", title: "Timetable", icon: CalendarDays },
    parent
      ? { path: "results", title: "Results", icon: GraduationCap }
      : { path: "learning", title: "Resources", icon: BookOpen },
    { path: "fees", title: "Fees", icon: Wallet },
  ];
  return (
    <section
      aria-label={parent ? "Student overview" : "My overview"}
      className="overflow-hidden rounded-[1.35rem] border border-emerald-950/10 bg-white shadow-[0_4px_16px_-10px_rgba(11,49,46,.25)]"
    >
      <div className="portal-summary !rounded-none !px-5 !pb-3 !pt-5 text-white sm:grid sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:gap-6 sm:!px-7 sm:!py-5">
        <div className="min-w-0 [overflow-wrap:anywhere]">
          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-xs font-medium text-emerald-100 sm:justify-start sm:gap-4">
            <span>{academic.unitLabel}</span>
            {year && <span className="tabular-nums">{year}</span>}
          </div>
          <h2 className="mt-3 text-[1.45rem] font-bold leading-tight tracking-tight sm:text-3xl">
            {student.fullName}
          </h2>
          <p className="mt-1 text-sm leading-5 text-emerald-50">{getPortalAcademicPath(student)}</p>
          {student.campusName && (
            <p className="mt-1 text-xs leading-5 text-emerald-100/85 sm:hidden">
              {student.campusName}
            </p>
          )}
        </div>
        <Link
          to={`/${audience}/attendance`}
          className="mt-4 flex items-center gap-3 border-t border-white/15 pt-2 sm:mt-0 sm:border-l sm:border-t-0 sm:pl-5 sm:pt-0"
        >
          <PortalAttendanceRing percentage={attendance.percentage} size={68} />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold">Attendance</p>
            <p className="mt-0.5 text-xs leading-5 text-emerald-50/85">
              {attendance.held
                ? `${attendance.attended} of ${attendance.held} classes attended`
                : "No classes recorded yet"}
            </p>
          </div>
          <ChevronRight aria-hidden size={18} className="shrink-0 text-emerald-100" />
        </Link>
      </div>
      <nav
        aria-label={parent ? "Parent shortcuts" : "Student shortcuts"}
        className="grid grid-cols-3 divide-x divide-slate-100 py-2"
      >
        {shortcuts.map(({ path, title, icon: Icon }) => (
          <Link
            key={path}
            to={`/${audience}/${path}`}
            className="flex min-h-14 flex-col items-center justify-center gap-1 text-xs font-semibold text-slate-800 transition-colors hover:bg-emerald-50 active:bg-emerald-100 sm:min-h-11 sm:flex-row sm:gap-2 sm:text-sm"
          >
            <Icon size={19} className="text-emerald-700" aria-hidden />
            {title}
          </Link>
        ))}
      </nav>
    </section>
  );
}
