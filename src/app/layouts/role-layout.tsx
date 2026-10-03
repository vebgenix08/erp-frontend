import {
  BadgeIndianRupee,
  ClipboardCheck,
  FileSearch,
  FileText,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  RefreshCw,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { NavLink, Navigate, Outlet, useLocation, type NavLinkRenderProps } from "react-router-dom";
import { useSession } from "../../features/session/model/session-provider";
import {
  getSessionDashboardPath,
  isTenantCapabilityEnabled,
} from "../../features/session/api/session.api";
import { SelectedAcademicYearProvider } from "../../features/tenant-settings/model/selected-academic-year-provider";
import { SelectedCampusProvider } from "../../features/tenant-settings/model/selected-campus-provider";
import { useInstitutionBranding } from "../../features/tenant-settings/model/use-institution-branding";
import { useMemberProfilePhoto } from "../../features/session/model/use-member-profile-photo";
import { OperatingContextControls } from "./operating-context-controls";
import { cn } from "../../shared/ui/utils";
import { Avatar, AvatarFallback, AvatarImage } from "../../shared/ui/avatar";
import { Button } from "../../shared/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "../../shared/ui/tooltip";
import { RouteContentBoundary } from "../../shared/ui/route-content-boundary";

const portalDefinitions = {
  accountant: {
    label: "Accountant",
    color: "bg-violet-600",
    accentOpen: "bg-violet-50 text-violet-700",
    accentFallback: "bg-violet-100 text-violet-700",
    links: [
      ["/accountant/dashboard", "Finance Overview", LayoutDashboard],
      ["/accountant/collections", "Collections", BadgeIndianRupee],
      ["/accountant/outstanding", "Outstanding Fees", FileSearch],
      ["/accountant/receipts", "Receipts", FileText],
      ["/accountant/reconciliation", "Reconciliation", RefreshCw],
    ],
  },
  admissions: {
    label: "Admission Officer",
    color: "bg-sky-600",
    accentOpen: "bg-sky-50 text-sky-700",
    accentFallback: "bg-sky-100 text-sky-700",
    links: [
      ["/admissions/enquiries", "Enquiries", FileSearch],
      ["/admissions/applications", "Applications", ClipboardCheck],
    ],
  },
} as const;

export function RoleLayout() {
  return (
    <SelectedCampusProvider>
      <SelectedAcademicYearProvider>
        <RoleWorkspace />
      </SelectedAcademicYearProvider>
    </SelectedCampusProvider>
  );
}

function RoleWorkspace() {
  const { session } = useSession();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const tenantId = session?.selectedTenant?.tenantId ?? session?.tenant?.tenantId;
  const { name: institutionName, logoUrl: institutionLogo } = useInstitutionBranding(tenantId);
  const memberPhoto = useMemberProfilePhoto(session?.user.profilePhotoFileId);
  useEffect(() => setMobileOpen(false), [location.pathname]);

  const prefix = location.pathname.split("/")[1] as keyof typeof portalDefinitions;
  const portal = portalDefinitions[prefix] ?? portalDefinitions.accountant;
  const darkSidebar = prefix === "accountant";
  const requiredRole: Partial<Record<keyof typeof portalDefinitions, string>> = {
    accountant: "ACCOUNTANT",
    admissions: "ADMISSION_OFFICER",
  };
  if (session?.user.role?.trim().toUpperCase() !== requiredRole[prefix]) {
    return <Navigate to={getSessionDashboardPath(session)} replace />;
  }
  const requiredCapability = prefix === "accountant" ? "FINANCE" : "ADMISSIONS";
  if (!isTenantCapabilityEnabled(session, requiredCapability)) {
    return <Navigate to="/workspace-unavailable" replace />;
  }
  const active = portal.links.find(([to]) => location.pathname.startsWith(to));

  return (
    <TooltipProvider>
      <div className="flex h-screen w-full overflow-hidden bg-slate-50">
        {/* Mobile scrim */}
        {mobileOpen && (
          <button
            className="fixed inset-0 z-30 bg-black/40 backdrop-blur-sm md:hidden"
            aria-label="Close navigation"
            onClick={() => setMobileOpen(false)}
          />
        )}

        {/* Sidebar */}
        <aside
          className={cn(
            "fixed inset-y-0 left-0 z-40 flex w-72 flex-col border-r shadow-sm transition-transform duration-300",
            darkSidebar
              ? "border-slate-800 bg-slate-950 text-slate-100 shadow-slate-950/20"
              : "border-slate-200 bg-white",
            "md:relative md:translate-x-0",
            mobileOpen ? "translate-x-0" : "-translate-x-full",
          )}
        >
          {/* Brand */}
          <div
            className={cn(
              "flex items-center gap-3 border-b px-5 py-4",
              darkSidebar ? "border-slate-800 bg-slate-950" : "border-slate-100",
            )}
          >
            <span
              className={cn(
                "flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded text-white shadow-sm",
                portal.color,
              )}
            >
              {institutionLogo ? (
                <img
                  src={institutionLogo}
                  alt={`${institutionName ?? "Institution"} logo`}
                  className="h-full w-full bg-white object-contain p-0.5"
                />
              ) : (
                <GraduationCap size={18} />
              )}
            </span>
            <div className="min-w-0 flex-1">
              <p
                className={cn(
                  "truncate text-base font-bold",
                  darkSidebar ? "text-white" : "text-slate-900",
                )}
              >
                {institutionName ?? session?.tenant?.displayName ?? "Vebgenix ERP"}
              </p>
              <p
                className={cn(
                  "truncate text-sm",
                  darkSidebar ? "text-violet-300" : "text-slate-500",
                )}
              >
                {portal.label} workspace
              </p>
            </div>
            <button
              className={cn(
                "rounded-md p-1 md:hidden",
                darkSidebar
                  ? "text-slate-400 hover:bg-slate-800 hover:text-white"
                  : "text-slate-400 hover:bg-slate-100 hover:text-slate-600",
              )}
              aria-label="Close navigation"
              onClick={() => setMobileOpen(false)}
            >
              <X size={18} />
            </button>
          </div>

          {/* Navigation */}
          <nav className="flex-1 overflow-y-auto p-3.5">
            {darkSidebar && (
              <p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500">
                Finance operations
              </p>
            )}
            <div className="space-y-0.5">
              {portal.links.map(([to, label, Icon]) => (
                <NavLink
                  key={to}
                  to={to}
                  className={({ isActive }: NavLinkRenderProps) =>
                    cn(
                      "flex min-h-10 items-center gap-3 rounded-lg px-3 text-[14px] font-medium leading-5 transition-colors",
                      isActive
                        ? darkSidebar
                          ? "bg-violet-500/15 font-semibold text-violet-200 ring-1 ring-inset ring-violet-400/20"
                          : cn(portal.accentOpen, "font-semibold")
                        : darkSidebar
                          ? "text-slate-400 hover:bg-slate-800/80 hover:text-white"
                          : "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
                    )
                  }
                >
                  <Icon size={19} className="shrink-0" />
                  <span>{label}</span>
                </NavLink>
              ))}
            </div>
          </nav>

          {/* User section */}
          <div
            className={cn(
              "border-t p-3",
              darkSidebar ? "border-slate-800 bg-slate-950" : "border-slate-100",
            )}
          >
            <div
              className={cn(
                "flex items-center gap-2 rounded-lg px-2 py-2",
                darkSidebar && "border border-slate-800 bg-slate-900/80",
              )}
            >
              <Avatar className="h-8 w-8 shrink-0">
                {memberPhoto ? (
                  <AvatarImage
                    src={memberPhoto}
                    alt={`${session?.user.email ?? portal.label} profile`}
                  />
                ) : null}
                <AvatarFallback className={cn("text-xs", portal.accentFallback)}>
                  {session?.user.email?.slice(0, 1).toUpperCase() ?? "U"}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1">
                <p
                  className={cn(
                    "truncate text-xs font-semibold",
                    darkSidebar ? "text-white" : "text-slate-900",
                  )}
                >
                  {portal.label}
                </p>
                <p
                  className={cn(
                    "truncate text-xs",
                    darkSidebar ? "text-slate-400" : "text-slate-500",
                  )}
                >
                  {session?.user.email}
                </p>
              </div>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    asChild
                    variant="ghost"
                    size="icon-sm"
                    className={cn(
                      darkSidebar && "text-slate-400 hover:bg-slate-800 hover:text-white",
                    )}
                  >
                    <a href="/logout" aria-label="Sign out">
                      <LogOut size={15} />
                    </a>
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Sign out</TooltipContent>
              </Tooltip>
            </div>
          </div>
        </aside>

        {/* Main */}
        <main className="flex min-w-0 flex-1 flex-col overflow-hidden">
          {/* Topbar */}
          <header className="flex h-14 shrink-0 items-center gap-3 border-b border-slate-200 bg-white px-4 shadow-sm">
            <button
              className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 md:hidden"
              aria-label="Open navigation"
              onClick={() => setMobileOpen(true)}
            >
              <Menu size={20} />
            </button>
            <div className="min-w-0 flex-1">
              <p className="text-xs text-slate-400">{portal.label}</p>
              <h1 className="text-base font-semibold text-slate-900 leading-tight">
                {active?.[1] ?? "Workspace"}
              </h1>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <OperatingContextControls />
              <Avatar className="h-8 w-8 shrink-0">
                {memberPhoto ? (
                  <AvatarImage
                    src={memberPhoto}
                    alt={`${session?.user.fullName ?? session?.user.email ?? "Member"} profile`}
                  />
                ) : null}
                <AvatarFallback>
                  {session?.user.email?.slice(0, 1).toUpperCase() ?? "U"}
                </AvatarFallback>
              </Avatar>
            </div>
          </header>

          {/* Content */}
          <div className="flex-1 overflow-y-auto p-5">
            <RouteContentBoundary resetKey={`${location.pathname}${location.search}`}>
              <Outlet />
            </RouteContentBoundary>
          </div>
        </main>
      </div>
    </TooltipProvider>
  );
}
