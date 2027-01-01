import { Building2, Mail, ShieldCheck, UserRound } from "lucide-react";
import { useInstitutionBranding } from "../../tenant-settings/model/use-institution-branding";
import { getSessionTenantLabel } from "../api/session.api";
import { useSession } from "../model/session-provider";
import { AccountPassword } from "./account-password";

function readableRole(role?: string) {
  if (role === "HR_MANAGER") return "HR Manager";
  if (role === "HOD") return "HOD";
  return (
    role
      ?.replaceAll("_", " ")
      .toLowerCase()
      .replace(/\b\w/g, (letter) => letter.toUpperCase()) ?? "Not assigned"
  );
}

export function RoleProfilePage() {
  const { session } = useSession();
  const user = session?.user;
  const name = user?.fullName?.trim() || user?.email?.split("@")[0] || "Account user";
  const tenant = session?.selectedTenant ?? session?.tenant ?? null;
  const { name: profileName, logoLoading } = useInstitutionBranding(tenant?.tenantId);
  const institution =
    profileName || (logoLoading ? "Loading institution…" : getSessionTenantLabel(tenant));

  const platform = user?.role === "SUPER_ADMIN";
  const details = [
    { label: "Name", value: name, icon: UserRound },
    { label: "Sign-in email", value: user?.email ?? "Not available", icon: Mail },
    {
      label: "Workspace role",
      value: readableRole(user?.role ?? user?.roles[0]?.name),
      icon: ShieldCheck,
    },
    ...(platform
      ? []
      : [{ label: "Institution", value: institution ?? "Not available", icon: Building2 }]),
  ];

  return (
    <section className="mx-auto max-w-4xl space-y-6">
      <header className="border-b border-slate-200 pb-4">
        <h2 className="text-2xl font-semibold tracking-tight text-slate-950">My profile</h2>
        <p className="mt-1 text-sm text-slate-600">Manage your sign-in details and password.</p>
      </header>

      <div className="divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white px-5 sm:px-7">
        {details.map(({ label, value, icon: Icon }) => (
          <div
            key={label}
            className="grid gap-2 py-4 sm:grid-cols-[12rem_minmax(0,1fr)] sm:items-center"
          >
            <div className="flex items-center gap-2 text-sm font-medium text-slate-500">
              <Icon aria-hidden="true" size={16} />
              <span>{label}</span>
            </div>
            <p className="break-words text-sm font-semibold text-slate-900">{value}</p>
          </div>
        ))}
      </div>

      <AccountPassword loginId={user?.email ?? ""} />
      {!platform && (
        <p className="text-sm text-slate-500">
          To change your name or assigned access, contact your institution administrator.
        </p>
      )}
    </section>
  );
}
