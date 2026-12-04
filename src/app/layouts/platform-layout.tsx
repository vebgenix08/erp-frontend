import {
  Activity,
  Building2,
  ChevronRight,
  Cloud,
  Flag,
  Home,
  LayoutDashboard,
  LogOut,
  Menu,
  PackageCheck,
  ScrollText,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation, type NavLinkRenderProps } from "react-router-dom";
import { useSession } from "../../features/session/model/session-provider";
import { cn } from "../../shared/ui/utils";
import { Avatar, AvatarFallback } from "../../shared/ui/avatar";
import { Button } from "../../shared/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "../../shared/ui/tooltip";
import { RouteContentBoundary } from "../../shared/ui/route-content-boundary";
import { env } from "../../shared/config/env";
import { SidebarSection } from "../../shared/ui/sidebar-section";

export function PlatformLayout() {
  const { session } = useSession();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  useEffect(() => setMobileOpen(false), [location.pathname]);

  const links = [
    ["/platform/dashboard", "Platform Health", LayoutDashboard],
    ["/platform/tenants", "Tenants", Building2],
    ["/platform/audit-logs", "Audit logs", ScrollText],
    ["/platform/features", "Features", Flag],
    ["/platform/entitlements", "Entitlements", PackageCheck],
    ["/platform/integrations", "Integrations", Cloud],
    ["/platform/operations", "Operations", Activity],
  ] as const;

  const navigationGroups = [
    { label: "Overview", links: links.slice(0, 1) },
    { label: "Institutions", links: links.slice(1, 2) },
    { label: "Product access", links: links.slice(3, 5) },
    { label: "Integrations & operations", links: links.slice(5, 7) },
    { label: "Audit", links: links.slice(2, 3) },
  ];

  const activeLabel = links.find(([to]) => location.pathname.startsWith(to))?.[1] ?? "Console";
  const userName =
    session?.user.fullName?.trim() || session?.user.email?.split("@")[0] || "Super Admin";
  const userInitial = userName
    .split(/\s+/)
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <TooltipProvider>
      <div className="flex h-screen h-dvh min-h-0 w-full overflow-hidden bg-slate-100">
        {/* Mobile scrim */}
        {mobileOpen && (
          <button
            className="fixed inset-0 z-30 bg-slate-900/50 md:hidden"
            aria-label="Close navigation"
            onClick={() => setMobileOpen(false)}
          />
        )}

        {/* Sidebar */}
        <aside
          className={cn(
            "fixed inset-y-0 left-0 z-40 flex w-72 flex-col border-r border-slate-800 bg-slate-900 text-slate-100 transition-transform duration-200",
            "md:relative md:translate-x-0",
            mobileOpen ? "translate-x-0" : "-translate-x-full",
          )}
        >
          {/* Brand */}
          <div className="flex items-center gap-3 border-b border-slate-800/80 bg-slate-950/40 px-5 py-4">
            <img
              src="/brand/vebgenix-logo.svg"
              alt="Vebgenix logo"
              className="h-10 w-10 shrink-0 object-contain"
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-base font-bold text-white leading-tight">Vebgenix ERP</p>
              <p className="mt-0.5 truncate text-xs font-semibold uppercase tracking-wide text-slate-400">
                Platform Console
              </p>
            </div>
            <button
              className="rounded p-1 text-slate-200 hover:bg-slate-800 hover:text-white md:hidden"
              aria-label="Close navigation"
              onClick={() => setMobileOpen(false)}
            >
              <X size={16} />
            </button>
          </div>

          {/* Navigation */}
          <nav
            aria-label="Platform navigation"
            className="sidebar-scroll-region min-h-0 flex-1 space-y-2 overflow-y-auto overscroll-y-contain p-3"
          >
            {navigationGroups.map((group) => {
              const activeGroup = group.links.some(([to]) => location.pathname.startsWith(to));
              return (
                <SidebarSection key={group.label} label={group.label} active={activeGroup}>
                  {group.links.map(([to, label, Icon]) => (
                    <NavLink
                      key={to}
                      to={to}
                      className={({ isActive }: NavLinkRenderProps) =>
                        cn(
                          "flex min-h-10 items-center gap-3 rounded-lg px-3 text-[14px] font-medium leading-5 transition-colors",
                          isActive
                            ? "bg-accent-600 text-white font-semibold"
                            : "text-slate-100 hover:bg-slate-800 hover:text-white",
                        )
                      }
                    >
                      <Icon size={19} className="shrink-0" />
                      <span>{label}</span>
                    </NavLink>
                  ))}
                </SidebarSection>
              );
            })}
          </nav>

          {/* User section */}
          <div className="border-t border-slate-800 bg-slate-950/60 p-2.5">
            <div className="flex items-center gap-2 rounded border border-slate-700 bg-slate-800/60 px-2 py-1.5">
              <Avatar className="h-7 w-7 shrink-0">
                <AvatarFallback className="bg-slate-800 text-white text-xs font-bold">
                  {userInitial || "A"}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-white">{userName}</p>
                <p className="truncate text-[10px] text-slate-400 font-mono">
                  {session?.user.email ?? "Platform administrator"}
                </p>
              </div>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    asChild
                    variant="ghost"
                    size="icon-sm"
                    className="h-6 w-6 text-slate-200 hover:bg-slate-500 hover:text-white"
                  >
                    <a href="/logout" aria-label="Sign out">
                      <LogOut size={14} />
                    </a>
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Sign out</TooltipContent>
              </Tooltip>
            </div>
          </div>
        </aside>

        {/* Main */}
        <main className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
          {/* Topbar with Breadcrumbs */}
          <header className="flex h-16 shrink-0 items-center justify-between border-b border-slate-300 bg-white px-6 z-20">
            <div className="flex items-center gap-3 min-w-0">
              <button
                className="rounded p-1 text-slate-600 hover:bg-slate-100 md:hidden"
                aria-label="Open navigation"
                onClick={() => setMobileOpen(true)}
              >
                <Menu size={18} />
              </button>

              {/* Breadcrumbs */}
              <nav
                aria-label="Breadcrumb"
                className="flex items-center gap-1.5 text-xs text-slate-500 font-medium truncate"
              >
                <Home size={14} className="text-slate-400 shrink-0" />
                <ChevronRight size={12} className="text-slate-300 shrink-0" />
                <span className="font-semibold text-slate-600">Platform Control</span>
                <ChevronRight size={12} className="text-slate-300 shrink-0" />
                <span className="font-bold text-slate-900 truncate">{activeLabel}</span>
              </nav>
            </div>

            <span
              className={cn(
                "hidden shrink-0 rounded border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider sm:inline-flex",
                env.deployEnvironment === "production"
                  ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                  : "border-amber-300 bg-amber-50 text-amber-800",
              )}
            >
              {env.deployEnvironment === "production"
                ? "Production Environment"
                : "Development Environment"}
            </span>
          </header>

          {/* Content */}
          <div
            aria-label="Page content"
            className="app-scroll-region min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-y-contain p-4 md:p-5"
            tabIndex={0}
          >
            <RouteContentBoundary resetKey={`${location.pathname}${location.search}`}>
              <Outlet />
            </RouteContentBoundary>
          </div>
        </main>
      </div>
    </TooltipProvider>
  );
}
