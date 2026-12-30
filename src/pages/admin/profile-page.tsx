import { Building2, UserRound } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { useSession } from "../../features/session/model/session-provider";
import { useMemberProfilePhoto } from "../../features/session/model/use-member-profile-photo";
import { InstitutionProfileSettings } from "../../features/tenant-settings/ui/institution-profile";
import { Badge } from "../../shared/ui/badge";
import { AccountPassword } from "../../features/session/ui/account-password";
import { RoleProfilePage } from "../../features/session/ui/role-profile";
import { Card, CardContent, CardHeader, CardTitle } from "../../shared/ui/card";
import { Input } from "../../shared/ui/input";
import { Label } from "../../shared/ui/label";
import { cn } from "../../shared/ui/utils";

type ProfileTab = "institution" | "account";

export function AdminProfilePage() {
  const { session } = useSession();
  const memberPhoto = useMemberProfilePhoto(session?.user.profilePhotoFileId);
  const [params, setParams] = useSearchParams();
  const activeTab: ProfileTab = params.get("tab") === "institution" ? "institution" : "account";
  const setActiveTab = (tab: ProfileTab) => setParams({ tab }, { replace: true });
  if (session?.user.role?.trim().toUpperCase() === "EXAM_COORDINATOR") return <RoleProfilePage />;

  // User Profile details from session
  const email = session?.user.email ?? "Email unavailable";
  const assignedRole =
    session?.user.role ?? session?.user.roles[0]?.name ?? session?.user.roles[0]?.code;
  const role = assignedRole?.replaceAll("_", " ") ?? "No role assigned";
  const userInitials = email.split("@")[0]?.slice(0, 2).toUpperCase() || "AD";

  return (
    <section className="space-y-6 max-w-6xl mx-auto pb-12">
      {/* Top Single Header */}
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-extrabold text-slate-900 tracking-tight">
              Profile & Institution Settings
            </h1>
            <Badge
              variant="secondary"
              className="text-[10px] font-bold text-brand-700 bg-brand-50 border-brand-200"
            >
              Enterprise Hub
            </Badge>
          </div>
          <p className="text-xs text-slate-500 font-medium mt-0.5">
            Manage your sign-in details and institution profile.
          </p>
        </div>

        {/* Tab Switcher Pills */}
        <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-100 p-1 shadow-2xs">
          <button
            type="button"
            onClick={() => setActiveTab("institution")}
            className={cn(
              "flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold transition-all",
              activeTab === "institution"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-600 hover:text-slate-900",
            )}
          >
            <Building2
              size={14}
              className={activeTab === "institution" ? "text-brand-600" : "text-slate-400"}
            />
            Institution Identity
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("account")}
            className={cn(
              "flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold transition-all",
              activeTab === "account"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-600 hover:text-slate-900",
            )}
          >
            <UserRound
              size={14}
              className={activeTab === "account" ? "text-brand-600" : "text-slate-400"}
            />
            My Admin Account
          </button>
        </div>
      </header>

      {/* TAB 1: INSTITUTION PROFILE */}
      {activeTab === "institution" && (
        <div className="animate-in fade-in duration-200">
          <InstitutionProfileSettings />
        </div>
      )}

      {/* TAB 2: MY ADMIN ACCOUNT & SECURITY */}
      {activeTab === "account" && (
        <div className="space-y-6 animate-in fade-in duration-200">
          {/* User Identity Snapshot Card */}
          <div className="rounded-2xl border border-slate-200 bg-gradient-to-r from-slate-900 to-slate-800 p-6 text-white shadow-md">
            <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5">
              <span className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-brand-600 text-white font-extrabold text-2xl shadow-md border-2 border-slate-700">
                {memberPhoto ? (
                  <img
                    src={memberPhoto}
                    alt={`${email} profile`}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  userInitials
                )}
              </span>
              <div className="min-w-0 max-w-full flex-1 text-center sm:text-left">
                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                  <h2 className="text-lg font-extrabold text-white [overflow-wrap:anywhere]">
                    {session?.user.fullName?.trim() || email}
                  </h2>
                  <Badge variant="brand" className="text-[10px] uppercase font-bold tracking-wider">
                    {role}
                  </Badge>
                  <span className="rounded-md bg-emerald-500/20 border border-emerald-400/30 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                    Active Session
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-300 font-medium">
                  {session?.selectedTenant?.displayName ?? session?.tenant?.displayName}
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Left Column: Account Details (6 Cols) */}
            <Card className="lg:col-span-6 p-0 overflow-hidden border border-slate-200/90 shadow-xs bg-white">
              <CardHeader className="p-4 pb-2 border-b border-slate-100">
                <CardTitle className="text-xs font-bold text-slate-900">
                  Administrator Details
                </CardTitle>
                <p className="text-[11px] text-slate-500 font-medium">
                  Your sign-in email and role
                </p>
              </CardHeader>
              <CardContent className="p-5 space-y-4 text-xs">
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold text-slate-700">Sign-in email</Label>
                  <Input
                    value={email}
                    disabled
                    className="h-10 rounded-xl bg-slate-50 font-semibold"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold text-slate-700">Assigned role</Label>
                  <Input
                    value={role}
                    disabled
                    className="h-10 rounded-xl bg-slate-50 font-semibold"
                  />
                </div>
              </CardContent>
            </Card>

            <div className="min-w-0 lg:col-span-6">
              <AccountPassword loginId={session?.user.email ?? ""} />
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
