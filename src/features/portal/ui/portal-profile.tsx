import type { ReactNode } from "react";
import { Link, useOutletContext } from "react-router-dom";
import type { PortalTheme } from "../model/use-portal-theme";
import { ChevronRight, GraduationCap, Users, UserRound, LogOut } from "lucide-react";
import { formatAppDate } from "../../../shared/lib/date-format";
import {
  getPortalAcademicPath,
  getPortalAcademicPresentation,
  normalizePortalSectionName,
} from "../model/portal-academic-context";
import { usePortalContext } from "../model/use-portal-context";
import { PortalEmptyState } from "./portal-components";
import { formatPortalYear } from "../model/portal-format";
import { AccountPassword } from "../../session/ui/account-password";
import { PortalProfilePhoto } from "./portal-profile-photo";

function Details({
  title,
  icon,
  fields,
}: {
  title: string;
  icon: ReactNode;
  fields: [string, string | null | undefined][];
}) {
  return (
    <section className="portal-paper px-4 sm:px-5">
      <h3 className="portal-heading flex items-center gap-2 border-b border-slate-100 py-4">
        {icon}
        {title}
      </h3>
      <dl className="divide-y divide-slate-100">
        {fields.map(([label, value]) => (
          <div
            key={label}
            className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 py-3.5 sm:grid sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]"
          >
            <dt className="text-[13px] text-slate-600">{label}</dt>
            <dd className="min-w-0 max-w-full text-sm font-semibold sm:text-right">
              {value?.trim() || <span className="font-normal text-slate-500">Not provided</span>}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function PortalAppearance() {
  const { theme, chooseTheme } = useOutletContext<{
    theme: PortalTheme;
    chooseTheme: (next: PortalTheme) => void;
  }>();
  return (
    <fieldset className="portal-paper p-4 sm:p-5">
      <legend className="sr-only">Portal theme</legend>
      <h3 className="portal-heading">Appearance</h3>
      <div className="portal-palettes">
        {(
          [
            ["light", "Light"],
            ["dark", "Navy"],
            ["matte", "Matte black"],
          ] as const
        ).map(([value, label]) => (
          <label key={value} data-portal-theme={value}>
            <input
              type="radio"
              className="sr-only"
              name="portal-theme"
              value={value}
              checked={theme === value}
              onChange={() => chooseTheme(value)}
            />
            <span aria-hidden="true" />
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function PortalProfile() {
  const {
    selectedStudent: student,
    displayName,
    loginId,
    contactEmail,
    availableStudents,
    activeRole,
    selectStudent,
  } = usePortalContext();
  if (!student)
    return (
      <>
        <PortalEmptyState
          icon={UserRound}
          title="Profile unavailable"
          message="Ask your institution to link your account."
        />
        <AccountPassword portal loginId={loginId} />
      </>
    );
  const parent = activeRole === "PARENT";
  const academic = getPortalAcademicPresentation(student);
  const name = parent ? displayName : student.fullName;
  return (
    <div className="portal-page">
      <section className="portal-paper overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-4 p-5 sm:p-6">
          <div className="min-w-0 grow basis-52">
            <p className="portal-kicker">{parent ? "Parent account" : academic.unitLabel}</p>
            <h2 className="my-1 text-2xl font-bold leading-tight tracking-tight">{name}</h2>
            <p className="text-sm text-slate-600">
              {parent ? contactEmail : getPortalAcademicPath(student)}
            </p>
          </div>
          <PortalProfilePhoto displayName={name} />
        </div>
        <AccountPassword portal loginId={loginId} />
      </section>
      <PortalAppearance />
      <div className="grid items-start gap-5 xl:grid-cols-2">
        <div className="grid min-w-0 gap-5">
          {parent ? (
            <>
              <Details
                title="My account"
                icon={<UserRound size={18} />}
                fields={[
                  ["Name", name],
                  ["Portal login ID", loginId],
                  ["Contact email", contactEmail],
                ]}
              />
              <section className="portal-paper px-4 sm:px-5">
                <h3 className="portal-heading pt-4">Linked students</h3>
                <ul className="mt-2 divide-y divide-slate-100">
                  {availableStudents.map((child) => (
                    <li key={child.studentId}>
                      <Link
                        to="/parent/children"
                        onClick={() => selectStudent(child.studentId)}
                        className="flex items-center justify-between gap-4 py-3.5"
                      >
                        <span>
                          <strong className="block text-sm">{child.fullName}</strong>
                          <span className="text-xs text-slate-600">
                            {[getPortalAcademicPath(child), child.campusName]
                              .filter(Boolean)
                              .join(" · ")}
                          </span>
                        </span>
                        <ChevronRight size={17} className="shrink-0 text-emerald-700" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            </>
          ) : (
            <Details
              title="Enrollment"
              icon={<GraduationCap size={19} />}
              fields={[
                ["Campus", student.campusName],
                ["Academic year", formatPortalYear(student.academicYear)],
                [academic.programLabel, student.programName],
                ...(student.degree
                  ? ([
                      ["Admission batch", student.degree.batchName],
                      ["Year of study", String(student.degree.studyYear)],
                      ["Semester", String(student.degree.semesterNumber)],
                    ] as [string, string][])
                  : []),
                [academic.levelFieldLabel, student.className],
                [academic.sectionLabel, normalizePortalSectionName(student.sectionName)],
                ["Roll number", student.rollNumber],
                ["Portal login ID", loginId],
              ]}
            />
          )}
        </div>
        <div className="grid min-w-0 gap-5">
          {!parent && (
            <Details
              title="Personal details"
              icon={<UserRound size={18} />}
              fields={[
                ["Date of birth", student.dateOfBirth ? formatAppDate(student.dateOfBirth) : null],
                ["Gender", student.gender],
                ["Phone", student.phone],
                ["Email", student.email],
              ]}
            />
          )}
          <Details
            title={parent ? "Guardian for " + student.fullName : "Guardian details"}
            icon={<Users size={18} className="shrink-0" />}
            fields={[
              ["Guardian name", student.guardianName],
              ["Guardian phone", student.guardianPhone],
              ["Relationship", student.guardianRelation],
              ["Address", student.address],
            ]}
          />
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 text-[13px] text-slate-600">
        <p>Contact your institution to correct personal details.</p>
        <a
          href="/logout"
          className="inline-flex min-h-11 items-center gap-2 font-semibold text-rose-700"
        >
          <LogOut size={16} />
          Sign out
        </a>
      </div>
    </div>
  );
}
