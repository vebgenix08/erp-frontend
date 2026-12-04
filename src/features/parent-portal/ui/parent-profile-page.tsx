import { UserRound, Users } from "lucide-react";
import { usePortalContext } from "../../../features/portal/model/use-portal-context";
import {
  getPortalAcademicPresentation,
  normalizePortalSectionName,
} from "../../../features/portal/model/portal-academic-context";
import { PortalEmptyState, PortalPageHeading } from "../../../features/portal/ui/portal-components";
import { PortalPasswordReset } from "../../../features/portal/ui/portal-password-reset";
import { PortalProfilePhoto } from "../../../features/portal/ui/portal-profile-photo";

function Field({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <div className="min-w-0 rounded-xl bg-slate-50 px-3 py-3">
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd className="mt-1 break-words text-sm font-medium text-slate-900 [overflow-wrap:anywhere]">
        {value?.trim() || "Not provided"}
      </dd>
    </div>
  );
}

export function ParentProfilePage() {
  const { displayName, loginId, contactEmail, selectedStudent, availableStudents } =
    usePortalContext();
  const academic = selectedStudent ? getPortalAcademicPresentation(selectedStudent) : null;

  return (
    <div className="space-y-5">
      <PortalPageHeading
        title="Parent profile"
        description="Contact information associated with this parent login and the linked student records."
      />
      <PortalPasswordReset loginId={loginId} />
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <PortalProfilePhoto displayName={displayName} />
      </section>
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-950">
          <UserRound size={18} /> Account
        </h3>
        <dl className="mt-4 grid gap-3 sm:grid-cols-2">
          <Field label="Name" value={displayName} />
          <Field label="Portal login ID" value={loginId} />
          <Field label="Contact email" value={contactEmail} />
        </dl>
      </section>
      {selectedStudent ? (
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-950">
            <Users size={18} /> Guardian details on file{academic ? ` · ${academic.unitLabel}` : ""}
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            These details are from the selected student’s institutional record.
          </p>
          <dl className="mt-4 grid gap-3 sm:grid-cols-2">
            <Field label="Guardian name" value={selectedStudent.guardianName} />
            <Field label="Phone" value={selectedStudent.guardianPhone} />
            <Field label="Relationship" value={selectedStudent.guardianRelation} />
            <Field label="Address" value={selectedStudent.address} />
          </dl>
        </section>
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white">
          <PortalEmptyState
            title="No linked student selected"
            message="Contact your institution to link a student profile."
          />
        </div>
      )}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <h3 className="text-sm font-semibold text-slate-950">Linked students</h3>
        <ul className="mt-3 divide-y divide-slate-100">
          {availableStudents.map((student) => (
            <li key={student.studentId} className="py-3 first:pt-0 last:pb-0">
              <p className="break-words text-sm font-medium text-slate-900 [overflow-wrap:anywhere]">
                {student.fullName}
              </p>
              <p className="mt-0.5 break-words text-xs leading-5 text-slate-500 [overflow-wrap:anywhere]">
                {[
                  student.programName,
                  student.className,
                  normalizePortalSectionName(student.sectionName),
                  student.campusName,
                ]
                  .filter(Boolean)
                  .join(" · ") || "Enrollment details unavailable"}
              </p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
