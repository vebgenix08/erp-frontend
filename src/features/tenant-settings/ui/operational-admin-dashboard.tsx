import { FullAdminDashboard } from "./full-admin-dashboard";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  Cake,
  GraduationCap,
  UsersRound,
  Banknote,
  Receipt,
  RefreshCw,
  Printer,
  ChartNoAxesCombined,
  FileSpreadsheet,
  ChevronRight,
  UserPlus,
  BookOpen,
  ClipboardCheck,
} from "lucide-react";
import { isTenantPathEnabled } from "../../../app/layouts/tenant-navigation";
import type { TenantCapabilityCode } from "../../session/model/session.types";
import { useDashboardRefresh } from "../../../shared/lib/use-dashboard-refresh";
import { formatAppDateTime } from "../../../shared/lib/date-format";
import { PullRefresh } from "../../../shared/ui/pull-refresh";
import { HubPanel, Metrics, ToolLinks, type HubMetric } from "../../../shared/ui/workspace-hub";
import { StudyOwl } from "../../../shared/ui/study-owl";
import { getTenantAdminDashboard } from "../api/settings.api";
import type { TenantAdminDashboard } from "../model/settings.types";
import { useSelectedAcademicYear } from "../model/selected-academic-year-provider";
import { useSelectedCampus } from "../model/selected-campus-provider";
import { PaymentMethodsBreakdown, SvgLineChart } from "./dashboard-charts";
import { Button } from "../../../shared/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "../../../shared/ui/dialog";
import { EmptyState, ErrorState, LoadingState } from "../../../shared/ui/page-state";
import { formatMinor } from "../../../shared/lib/money";

const tools = [
  { label: "Collect fees", to: "/admin/finance/collections", icon: Banknote },
  { label: "Applications", to: "/admin/admissions/applications", icon: ClipboardCheck },
  { label: "Add staff", to: "/admin/staff/new", icon: UserPlus },
  { label: "Academic setup", to: "/admin/setup/academic-structure", icon: BookOpen },
  { label: "Reconciliation", to: "/admin/finance/reconciliation", icon: FileSpreadsheet },
  { label: "Reports", to: "/admin/reports", icon: ChartNoAxesCombined },
];

export function OperationalAdminDashboard({
  capabilities,
}: {
  capabilities?: Partial<Record<TenantCapabilityCode, boolean>> | undefined;
}) {
  // Keep disabled modules out of the cross-module overview.
  return capabilities &&
    [
      "/admin/admissions",
      "/admin/finance",
      "/admin/students",
      "/admin/staff",
      "/admin/setup/academic-structure",
    ].some((path) => !isTenantPathEnabled(path, capabilities)) ? (
    <ScopedAdminDashboard capabilities={capabilities} />
  ) : (
    <FullAdminDashboard />
  );
}

function ScopedAdminDashboard({
  capabilities,
}: {
  capabilities: Partial<Record<TenantCapabilityCode, boolean>>;
}) {
  const { selectedCampus } = useSelectedCampus();
  const { selectedAcademicYear } = useSelectedAcademicYear();
  const [birthdaysOpen, setBirthdaysOpen] = useState(false);
  const birthdayTrigger = useRef<HTMLElement | null>(null);
  const [revision, loadData] = useDashboardRefresh();
  const campusId = selectedCampus?.id,
    academicYearId = selectedAcademicYear?.id;
  const scope = [campusId, academicYearId].join("/");
  const [snapshot, setSnapshot] = useState<{ scope: string; data: TenantAdminDashboard } | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  useEffect(() => {
    if (!campusId || !academicYearId) return;
    let active = true;
    setRefreshing(true);
    setError(null);
    getTenantAdminDashboard({ campusId, academicYearId })
      .then((data) => {
        if (active) setSnapshot({ scope, data });
      })
      .catch((reason) => {
        if (active)
          setError(reason instanceof Error ? reason.message : "Unable to load the dashboard.");
      })
      .finally(() => {
        if (active) setRefreshing(false);
      });
    return () => {
      active = false;
    };
  }, [scope, revision, campusId, academicYearId]);
  if (!selectedCampus || !selectedAcademicYear)
    return (
      <EmptyState
        title="Select a campus and academic year"
        description="Use the selectors above to see the dashboard."
      />
    );
  if (error) return <ErrorState message={error} retry={loadData} />;
  if (!snapshot || snapshot.scope !== scope) return <LoadingState label="Loading dashboard" />;
  const { data } = snapshot;
  const enabled = (path: string) => isTenantPathEnabled(path, capabilities);
  const finance = enabled("/admin/finance"),
    admissions = enabled("/admin/admissions"),
    students = enabled("/admin/students"),
    staff = enabled("/admin/staff");
  const studentBirthdays = students
    ? data.upcomingBirthdays.filter((b) => b.category === "STUDENT")
    : [];
  const teacherBirthdays = staff
    ? data.upcomingBirthdays.filter((b) => b.category === "TEACHER")
    : [];
  const birthdayCount = studentBirthdays.length + teacherBirthdays.length;
  const birthdayDateLabel = (value: string) =>
    new Date(value + "T00:00:00.000Z").toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    });
  const stats: HubMetric[] = [];
  if (students)
    stats.push({
      label: "Students",
      value: data.activeStudents.toLocaleString("en-IN"),
      note: "Active enrolments",
      to: "/admin/students",
      icon: GraduationCap,
    });
  if (staff)
    stats.push({
      label: "Staff",
      value: data.activeStaff.toLocaleString("en-IN"),
      note: "Active employees",
      to: "/admin/staff",
      icon: UsersRound,
    });
  if (finance)
    stats.push(
      {
        label: "Collected today",
        value: formatMinor(data.collectedTodayMinor),
        note: data.paymentsToday + " payments",
        icon: Banknote,
        to: "/admin/finance/collections",
      },
      {
        label: "Outstanding",
        value: formatMinor(data.outstandingMinor),
        note: data.unpaidStudents + " students with dues",
        icon: Receipt,
        to: "/admin/finance/outstanding",
      },
    );
  if (students || staff)
    stats.push({
      label: "Birthdays",
      value: birthdayCount,
      note: "Next 30 days",
      icon: Cake,
      action: {
        open: () => {
          birthdayTrigger.current =
            document.activeElement instanceof HTMLElement ? document.activeElement : null;
          setBirthdaysOpen(true);
        },
        name: "Upcoming Birthdays, " + birthdayCount + " people in the next 30 days",
      },
    });
  const tasks = [
    {
      label: "Applications awaiting review",
      value: data.applicationsAwaitingAction,
      to: "/admin/admissions/applications",
    },
    {
      label: "Enquiries to follow up",
      value: data.pendingEnquiryFollowUps,
      to: "/admin/admissions/enquiries",
    },
    {
      label: "Students without a section",
      value: data.studentsMissingSections,
      to: "/admin/students",
    },
    {
      label: "Missing fee orders",
      value: data.studentsMissingFeeOrders,
      to: "/admin/finance/reconciliation",
    },
    {
      label: "Unpaid student balances",
      value: data.unpaidStudents,
      to: "/admin/finance/outstanding",
    },
    { label: "Staff invitations that failed", value: data.failedStaffInvites, to: "/admin/staff" },
    {
      label: "Finance events that failed",
      value: data.failedFinanceEvents,
      to: "/admin/finance/reconciliation",
    },
    {
      label: "Admission events that failed",
      value: data.failedAdmissionEvents,
      to: "/admin/admissions/applications",
    },
  ].filter((row) => enabled(row.to) && row.value > 0);
  const activities = data.recentActivity.filter(
    (item) =>
      !(
        (item.module === "FINANCE" && !finance) ||
        (item.module.startsWith("ADMISSION") && !admissions)
      ),
  );
  const maxEnrollment = Math.max(1, ...data.studentClassDistribution.map((item) => item.count));
  return (
    <div className="workspace-hub">
      <PullRefresh disabled={refreshing} onRefresh={loadData} />
      <header className="hub-heading">
        <div>
          <h1>Institution overview</h1>
          <p className="hub-print-scope">
            {selectedCampus.name} · {selectedAcademicYear.code}
          </p>
          <p role="status">
            {refreshing ? "Updating figures…" : "Updated " + formatAppDateTime(data.generatedAt)}
          </p>
        </div>
        <div className="flex gap-2 print:hidden">
          <Button variant="outline" size="sm" onClick={loadData} disabled={refreshing}>
            <RefreshCw size={15} className={refreshing ? "animate-spin" : ""} />
            Refresh
          </Button>
          <Button size="sm" variant="outline" onClick={() => window.print()}>
            <Printer size={15} />
            Print / PDF
          </Button>
        </div>
      </header>
      <ToolLinks items={tools.filter((t) => enabled(t.to))} />
      {stats.length > 0 && <Metrics items={stats} />}
      <div className="hub-split">
        <HubPanel title="Needs attention" aside={<small>{tasks.length} open categories</small>}>
          {tasks.length ? (
            <div className="hub-queue">
              {tasks.map((item) => (
                <Link key={item.label} to={item.to}>
                  <span>{item.label}</span>
                  <b>{item.value.toLocaleString("en-IN")}</b>
                  <ChevronRight size={16} aria-hidden />
                </Link>
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2 py-6">
              <StudyOwl resting />
              No outstanding reviews
            </div>
          )}
          <p className="pt-3 text-xs text-slate-600">Open work items · {data.openWorkItems}</p>
        </HubPanel>
        {finance && (
          <HubPanel
            title="Fee collections"
            to="/admin/finance/dashboard"
            aside={<small>Daily totals · INR</small>}
          >
            {data.collectionTrend.some((item) => item.value > 0) ? (
              <>
                <SvgLineChart
                  labels={data.collectionTrend.map((i) => i.label)}
                  series={[
                    {
                      name: "Collected",
                      color: "#2563eb",
                      values: data.collectionTrend.map((i) => i.value / 100),
                    },
                  ]}
                  height={155}
                  unit="₹"
                />
                <details>
                  <summary>View daily amounts</summary>
                  {data.collectionTrend.map((item) => (
                    <p className="hub-row" key={item.period}>
                      <span>{item.label}</span>
                      <b>{formatMinor(item.value)}</b>
                    </p>
                  ))}
                </details>
              </>
            ) : (
              <p className="py-6 text-slate-600">No collections recorded for this period.</p>
            )}
            {data.collectionByPaymentMethod.length > 0 && (
              <div className="mt-3 border-t border-slate-100 pt-3">
                <h3 className="mb-3 font-semibold">Today by payment method</h3>
                <PaymentMethodsBreakdown
                  items={data.collectionByPaymentMethod}
                  totalAmountMinor={data.collectedTodayMinor}
                />
              </div>
            )}
          </HubPanel>
        )}
        {admissions && (
          <HubPanel title="Admissions" to="/admin/admissions/applications">
            <div className="hub-queue">
              <Link to="/admin/admissions/enquiries">
                Enquiries today<b>{data.enquiriesToday}</b>
                <ChevronRight size={16} />
              </Link>
              <Link to="/admin/admissions/applications">
                Applications today<b>{data.applicationsSubmittedToday}</b>
                <ChevronRight size={16} />
              </Link>
              <Link to="/admin/admissions/admitted-students">
                Confirmed admissions<b>{data.admissionsConfirmed}</b>
                <ChevronRight size={16} />
              </Link>
            </div>
            {data.recentApplications.length > 0 && (
              <>
                <h3 className="mt-4 font-semibold">Recent applications</h3>
                {data.recentApplications.slice(0, 4).map((item) => (
                  <Link
                    className="hub-row"
                    to={"/admin/admissions/applications/" + encodeURIComponent(item.id)}
                    key={item.id}
                  >
                    <span>{item.studentName}</span>
                    <small>{item.status.replaceAll("_", " ")}</small>
                  </Link>
                ))}
              </>
            )}
          </HubPanel>
        )}
        {students && (
          <HubPanel title="Enrolment by class" to="/admin/students">
            <div className="hub-list">
              {data.studentClassDistribution.length
                ? data.studentClassDistribution.map((item) => (
                    <div key={item.key} className="hub-distribution">
                      <span>{item.label}</span>
                      <progress aria-label={item.label} max={maxEnrollment} value={item.count} />
                      <b>{item.count}</b>
                    </div>
                  ))
                : "No class enrolments recorded."}
            </div>
          </HubPanel>
        )}
        {finance && (
          <HubPanel title="Highest outstanding fees by class" to="/admin/finance/outstanding">
            {data.topOutstandingClasses.length
              ? data.topOutstandingClasses.map((item) => (
                  <p key={item.classId} className="hub-row">
                    <span>
                      {item.className}
                      <small>{item.studentCount} students</small>
                    </span>
                    <b>{formatMinor(item.outstandingMinor)}</b>
                  </p>
                ))
              : "No outstanding classes."}
          </HubPanel>
        )}
        <HubPanel title="Access changes" to="/admin/access/roles">
          {data.recentSecurityChanges.length
            ? data.recentSecurityChanges.map((item) => (
                <div key={item.id} className="hub-row">
                  <span>
                    {item.change}
                    <small>
                      {item.subject} · {formatAppDateTime(item.occurredAt)}
                    </small>
                  </span>
                  <small>{item.status}</small>
                </div>
              ))
            : "No recent access changes."}
        </HubPanel>
      </div>
      <HubPanel title="Recent activity" aside={<small>{activities.length} events</small>}>
        {activities.length ? (
          <div className="hub-list">
            {activities.map((item) => (
              <div key={item.id} className="hub-event">
                <time dateTime={item.occurredAt}>{formatAppDateTime(item.occurredAt)}</time>
                <span>
                  {item.activity}
                  <small>{item.subject}</small>
                </span>
                <span>
                  {/^(?:user_)?[a-f0-9]{8}-[a-f0-9-]{27}$/i.test(item.performedBy)
                    ? "Name unavailable"
                    : item.performedBy}
                  <small>{item.module}</small>
                </span>
                <small>{item.status}</small>
              </div>
            ))}
          </div>
        ) : (
          "No activity recorded."
        )}
      </HubPanel>
      <Dialog open={birthdaysOpen} onOpenChange={setBirthdaysOpen}>
        <DialogContent
          onCloseAutoFocus={(event) => {
            if (birthdayTrigger.current?.isConnected) {
              event.preventDefault();
              birthdayTrigger.current.focus({ preventScroll: true });
            }
          }}
        >
          <DialogHeader className="pr-12">
            <DialogTitle>Upcoming birthdays</DialogTitle>
            <DialogDescription>
              {selectedCampus.name} · Students and teachers · next 30 days ·{" "}
              {data.upcomingBirthdays.length} upcoming
            </DialogDescription>
          </DialogHeader>
          <div className="app-scroll-region grid min-h-0 flex-1 gap-4 overflow-y-auto overscroll-y-contain p-4 sm:grid-cols-2">
            {[
              {
                title: "Students",
                items: studentBirthdays,
                to: "/admin/students",
                empty: "No student birthdays in the next 30 days.",
              },
              {
                title: "Teachers",
                items: teacherBirthdays,
                to: "/admin/staff",
                empty: "No teacher birthdays in the next 30 days.",
              },
            ]
              .filter((group) => enabled(group.to))
              .map((group) => (
                <section key={group.title} className="min-w-0">
                  <div className="mb-2 flex items-center justify-between gap-3">
                    <h3 className="text-xs font-bold uppercase tracking-wide text-slate-700">
                      {group.title} ({group.items.length})
                    </h3>
                    <Link
                      to={group.to}
                      onClick={() => setBirthdaysOpen(false)}
                      className="text-xs font-semibold text-brand-600 hover:underline"
                    >
                      View directory
                    </Link>
                  </div>
                  {group.items.length ? (
                    <ul className="divide-y divide-slate-100 rounded-xl border border-slate-100">
                      {group.items.map((item) => (
                        <li
                          key={`${item.category}-${item.id}`}
                          className="flex items-center justify-between gap-3 px-3 py-2.5"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-slate-900">
                              {item.name}
                            </p>
                            {item.detail && (
                              <p className="mt-0.5 truncate text-xs capitalize text-slate-500">
                                {item.detail}
                              </p>
                            )}
                          </div>
                          <time
                            dateTime={item.upcomingDate}
                            className="shrink-0 rounded-lg bg-rose-50 px-2.5 py-1.5 text-xs font-bold text-rose-700"
                          >
                            {birthdayDateLabel(item.upcomingDate)}
                          </time>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="rounded-xl border border-dashed border-slate-200 px-3 py-4 text-xs text-slate-500">
                      {group.empty}
                    </p>
                  )}
                </section>
              ))}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
