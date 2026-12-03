import { CalendarDays, GraduationCap, UserRound } from "lucide-react";
import { usePortalContext } from "../../../features/portal/model/use-portal-context";
import {
  getPortalAcademicPresentation,
  normalizePortalSectionName,
} from "../../../features/portal/model/portal-academic-context";
import { PortalEmptyState, PortalPageHeading } from "../../../features/portal/ui/portal-components";
import { PortalPasswordReset } from "../../../features/portal/ui/portal-password-reset";
import { formatAppDate } from "../../../shared/lib/date-format";

function ProfileField({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <div className="min-w-0 rounded-xl bg-slate-50 px-3 py-3">
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd className="mt-1 break-words text-sm font-medium text-slate-900 [overflow-wrap:anywhere]">
        {value?.trim() || "Not provided"}
      </dd>
    </div>
  );
}

export function StudentProfilePage() {
  const { selectedStudent, loginId } = usePortalContext();
  if (!selectedStudent)
    return (
      <div className="space-y-5">
        <PortalPageHeading
          title="My profile"
          description="Personal and current enrollment information recorded by your institution."
        />
        <section className="rounded-2xl border border-slate-200 bg-white">
          <PortalEmptyState
            title="Profile details are not available"
            message="Your institution has not linked an active student profile to this login yet. Contact the institution administrator for help."
          />
        </section>
      </div>
    );
  const academic = getPortalAcademicPresentation(selectedStudent);

  return (
    <div className="space-y-5">
      <PortalPageHeading
        title="My profile"
        description="Personal and current enrollment information recorded by your institution."
      />
      <PortalPasswordReset loginId={loginId} />
      <section className="rounded-2xl bg-slate-950 p-5 text-white shadow-sm sm:p-6">
        <div className="flex items-center gap-4">
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-emerald-500/15 text-lg font-bold text-emerald-300">
            {selectedStudent.fullName.slice(0, 1).toUpperCase()}
          </span>
          <div className="min-w-0">
            <h3 className="truncate text-lg font-semibold sm:text-xl">
              {selectedStudent.fullName}
            </h3>
            <p className="mt-1 truncate text-sm text-slate-300">
              {academic.groupLabel || "Enrollment pending"}
            </p>
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-950">
          <GraduationCap size={18} /> Enrollment
        </h3>
        <dl className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <ProfileField label="Institution / campus" value={selectedStudent.campusName} />
          <ProfileField label="Academic year" value={selectedStudent.academicYear} />
          <ProfileField label={academic.programLabel} value={selectedStudent.programName} />
          <ProfileField label={academic.levelFieldLabel} value={selectedStudent.className} />
          <ProfileField
            label={academic.sectionLabel}
            value={normalizePortalSectionName(selectedStudent.sectionName)}
          />
          <ProfileField label="Roll number" value={selectedStudent.rollNumber} />
          <ProfileField label="Portal login ID" value={loginId} />
        </dl>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-950">
          <UserRound size={18} /> Personal and guardian details
        </h3>
        <dl className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <ProfileField
            label="Date of birth"
            value={selectedStudent.dateOfBirth ? formatAppDate(selectedStudent.dateOfBirth) : null}
          />
          <ProfileField label="Gender" value={selectedStudent.gender} />
          <ProfileField label="Phone" value={selectedStudent.phone} />
          <ProfileField label="Email" value={selectedStudent.email} />
          <ProfileField label="Guardian" value={selectedStudent.guardianName} />
          <ProfileField label="Guardian phone" value={selectedStudent.guardianPhone} />
          <ProfileField label="Relationship" value={selectedStudent.guardianRelation} />
          <ProfileField label="Address" value={selectedStudent.address} />
        </dl>
      </section>
      <p className="flex min-w-0 items-start gap-2 break-words text-xs leading-5 text-slate-500 [overflow-wrap:anywhere]">
        <CalendarDays size={15} className="mt-0.5 shrink-0" />
        Enrollment and identity details are maintained by your institution. Contact the institution
        administrator if any of these records need correction.
      </p>
    </div>
  );
}
