import { portalInitials } from "../../portal/model/portal-format";
import { Check, Users, ArrowRight, CalendarCheck, GraduationCap, Wallet } from "lucide-react";
import { Link } from "react-router-dom";
import { usePortalContext } from "../../portal/model/use-portal-context";
import { getPortalAcademicPath } from "../../portal/model/portal-academic-context";
import { PortalHeading, PortalEmptyState } from "../../portal/ui/portal-components";

export function ChildOverviewPage() {
  const { availableStudents, selectedStudent, selectStudent } = usePortalContext();
  return (
    <div className="portal-page">
      <PortalHeading
        icon={Users}
        title="Linked students"
        detail={
          availableStudents.length > 1
            ? "Choose a student to see their records."
            : "Student linked to your account"
        }
      />
      <div className="grid items-start gap-4 xl:grid-cols-2">
        {availableStudents.map((student) => {
          const active = student.studentId === selectedStudent?.studentId;
          return (
            <section key={student.studentId} className="portal-paper overflow-hidden">
              <div className="p-5">
                <div className="flex items-start gap-3">
                  <span className="portal-icon font-bold">{portalInitials(student.fullName)}</span>
                  <div className="min-w-0 flex-1">
                    <h3 className="portal-heading">{student.fullName}</h3>
                    <p className="mt-1 text-sm font-medium text-emerald-800">
                      {getPortalAcademicPath(student)}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">
                      {student.campusName}
                    </p>
                  </div>
                  {active && (
                    <span className="rounded-full bg-emerald-700 p-1 text-white">
                      <Check size={14} aria-label="Selected student" />
                    </span>
                  )}
                </div>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-medium text-slate-600">
                    {student.attendance.percentage == null
                      ? "No attendance yet"
                      : student.attendance.percentage + "% attendance"}
                  </p>
                  <Link
                    onClick={() => selectStudent(student.studentId)}
                    to="/parent/dashboard"
                    className="portal-action"
                  >
                    Overview <ArrowRight size={16} />
                  </Link>
                </div>
              </div>
              <div className="grid grid-cols-3 divide-x divide-slate-100 border-t border-slate-100 bg-slate-50/70 py-1.5">
                {(
                  [
                    ["attendance", "Attendance", CalendarCheck],
                    ["results", "Results", GraduationCap],
                    ["fees", "Fees", Wallet],
                  ] as const
                ).map(([path, title, Icon]) => (
                  <Link
                    key={path}
                    to={"/parent/" + path}
                    aria-label={title + " for " + student.fullName}
                    onClick={() => selectStudent(student.studentId)}
                    className="flex min-h-14 flex-col items-center justify-center gap-1 text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-50"
                  >
                    <Icon size={18} />
                    {title}
                  </Link>
                ))}
              </div>
            </section>
          );
        })}
        {!availableStudents.length && (
          <PortalEmptyState
            icon={Users}
            title="No linked students"
            message="Ask your institution to link a student to this login."
          />
        )}
      </div>
    </div>
  );
}
