import { ArrowRight, GraduationCap, UsersRound } from "lucide-react";
import { Link } from "react-router-dom";
import { hasSessionPermission } from "../../session/api/session.api";
import { useSession } from "../../session/model/session-provider";
import { useSelectedCampus } from "../../tenant-settings/model/selected-campus-provider";
import { useSelectedAcademicYear } from "../../tenant-settings/model/selected-academic-year-provider";

const roleLabels: Record<string, string> = {
  HR_MANAGER: "HR Manager",
  LIBRARIAN: "Librarian",
  TRANSPORT_MANAGER: "Transport Manager",
  HOSTEL_WARDEN: "Hostel Warden",
};

export function RoleWorkspaceDashboardPage() {
  const { session } = useSession();
  const { selectedCampus } = useSelectedCampus();
  const { selectedAcademicYear } = useSelectedAcademicYear();
  const roles = [session?.user.role, ...(session?.user.roles ?? []).map((role) => role.code)]
    .filter((code): code is string => Boolean(code))
    .map((code) => code.trim().toUpperCase())
    .filter((code, index, all) => code in roleLabels && all.indexOf(code) === index);
  const canReadStudents =
    roles.some((role) => role !== "HR_MANAGER") &&
    hasSessionPermission(session, "academics.student.directory.read");
  const canReadStaff =
    roles.includes("HR_MANAGER") && hasSessionPermission(session, "identity.employee.read");
  const workAreas = [
    ...(canReadStudents
      ? [
          {
            title: "Student Lookup",
            description: "Find students and check their current class and section.",
            to: "/operations/students",
            action: "Open directory",
            icon: GraduationCap,
            access: "View access",
          },
        ]
      : []),
    ...(canReadStaff
      ? [
          {
            title: "Staff Directory",
            description: "Review staff records and account status within your assigned scope.",
            to: "/operations/staff",
            action: "Open directory",
            icon: UsersRound,
            access: hasSessionPermission(session, "identity.employee.create")
              ? "Staff management"
              : "View access",
          },
        ]
      : []),
  ];

  return (
    <section className="mx-auto max-w-6xl space-y-5">
      <header>
        <p className="text-xs font-semibold uppercase tracking-wide text-brand-700">
          {roles.map((role) => roleLabels[role]).join(" · ")}
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
          Workspace overview
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Use the pages enabled for your assigned role and campus scope.
        </p>
      </header>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Campus</p>
          <p className="mt-1 text-base font-semibold text-slate-900">
            {selectedCampus?.name ?? "No campus selected"}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Academic year
          </p>
          <p className="mt-1 text-base font-semibold text-slate-900">
            {selectedAcademicYear?.name ?? "No academic year selected"}
          </p>
        </div>
      </div>

      <div>
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-slate-900">Available work areas</h2>
          <span className="text-xs text-slate-500">Access follows your role permissions</span>
        </div>
        {workAreas.length ? (
          <div className="grid gap-3 md:grid-cols-2">
            {workAreas.map(({ title, description, to, action, icon: Icon, access }) => (
              <Link
                key={to}
                to={to}
                className="group rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-brand-300 hover:shadow-md"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex min-w-0 items-start gap-3">
                    <span className="rounded-lg bg-brand-50 p-2.5 text-brand-700">
                      <Icon size={19} />
                    </span>
                    <div className="min-w-0">
                      <h3 className="font-semibold text-slate-900">{title}</h3>
                      <p className="mt-1 text-sm leading-5 text-slate-600">{description}</p>
                    </div>
                  </div>
                  <span className="shrink-0 rounded-full bg-slate-100 px-2 py-1 text-[11px] font-semibold text-slate-600">
                    {access}
                  </span>
                </div>
                <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-700">
                  {action}{" "}
                  <ArrowRight size={15} className="transition group-hover:translate-x-0.5" />
                </span>
              </Link>
            ))}
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-sm text-slate-600">
            No work areas are assigned to this account yet. Ask your institution administrator to
            grant the required role permissions.
          </div>
        )}
      </div>
    </section>
  );
}
