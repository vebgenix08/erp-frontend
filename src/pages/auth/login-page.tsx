import { isInstalledMobileApp } from "../../shared/pwa/is-installed-mobile-app";
import { PortalLaunch } from "../../features/portal/ui/portal-launch";
import { PortalRecovery } from "../../shared/ui/portal-recovery";
import {
  portalAudience,
  portalReturnPath,
  portalReadFailure,
} from "../../shared/lib/portal-recovery";
import { useOnline } from "../../shared/ui/offline-screen";
import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Building2, Eye, EyeOff, Loader2, ShieldCheck } from "lucide-react";
import {
  getSessionDashboardPath,
  isTenantCapabilityEnabled,
} from "../../features/session/api/session.api";
import { OFFLINE_SESSION_MESSAGE } from "../../features/session/model/session.types";
import { useSession } from "../../features/session/model/session-provider";
import {
  CognitoAuthError,
  completeNewPassword,
  signIn,
  validateNewPassword,
} from "../../shared/auth/cognito-client";
import { Button } from "../../shared/ui/button";
import { Input } from "../../shared/ui/input";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "../../shared/ui/form";
import { cn } from "../../shared/ui/utils";

// ─── Zod schemas ──────────────────────────────────────────────────────────────

const loginSchema = z.object({
  email: z.string().trim().min(2, "Enter your email or institution login ID"),
  password: z.string().min(1, "Password is required"),
});
type LoginForm = z.infer<typeof loginSchema>;

const newPasswordSchema = z.object({
  newPassword: z
    .string()
    .min(12, "Password must be at least 12 characters")
    .regex(/[A-Z]/, "Must include at least one uppercase letter")
    .regex(/[a-z]/, "Must include at least one lowercase letter")
    .regex(/[0-9]/, "Must include at least one number")
    .regex(/[^A-Za-z0-9s]/, "Must include a special character"),
});
type NewPasswordForm = z.infer<typeof newPasswordSchema>;

// ─── Component ─────────────────────────────────────────────────────────────────

export function LoginPage() {
  const online = useOnline();
  const { session, status, error, establishSession, refreshSession, failure } = useSession();
  const navigate = useNavigate();
  const resumePortal: unknown = useLocation().state?.resumePortal;
  const [searchParams] = useSearchParams();
  const [challenge, setChallenge] = useState<{ session: string; username: string } | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);

  const loginForm = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  const newPasswordForm = useForm<NewPasswordForm>({
    resolver: zodResolver(newPasswordSchema),
    defaultValues: { newPassword: "" },
  });

  const newPassword = newPasswordForm.watch("newPassword");
  const passwordRules = validateNewPassword(newPassword);

  useEffect(() => {
    if (status === "authenticated") {
      const target = portalReturnPath(resumePortal, getSessionDashboardPath(session));
      if (session && navigator.onLine) {
        if (target === "/student/dashboard" || target === "/parent/dashboard") {
          void import("../../features/portal/model/load-portal-context")
            .then((m) => m.loadPortalContext())
            .catch(() => undefined);
          const page =
            target === "/student/dashboard"
              ? import("../student/dashboard-page")
              : import("../parent/dashboard-page");
          void page.catch(() => undefined);
        } else if (
          target === "/workspace/dashboard" &&
          ["TEACHER", "CLASS_TEACHER"].includes(session.user.role ?? "") &&
          isTenantCapabilityEnabled(session, "ACADEMICS")
        ) {
          void import("../../features/teacher-workspace/ui/teacher-dashboard-page").catch(
            () => undefined,
          );
          void import("../../features/teacher-workspace/ui/teacher-workspace-page").catch(
            () => undefined,
          );
          const tenant = session.selectedTenant?.tenantId ?? session.tenant?.tenantId;
          const settings = import("../../features/tenant-settings/api/settings.api");
          void settings.then((api) => api.listCampuses()).catch(() => undefined);
          void Promise.all([
            settings.then((api) => api.listAcademicYears()),
            import("../../features/teacher-workload/api/teacher-workload.api"),
            import("../../shared/lib/date-format"),
          ])
            .then(([years, api, dates]) => {
              const saved = window.localStorage.getItem("erp:selected-academic-year:" + tenant);
              const year =
                years.find((y) => y.id === saved) ??
                years.find((y) => y.status === "ACTIVE") ??
                years[0];
              if (!year) return;
              return api.getTeacherWorkloadWorkspace({
                academicYearId: year.id,
                viewMode: "PUBLISHED",
                weekStartDate: dates.appDateInput() + "T00:00:00.000Z",
              });
            })
            .catch(() => undefined);
        }
      }
      navigate(target, { replace: true });
    }
  }, [navigate, session, status, resumePortal]);

  async function handleLogin(values: LoginForm) {
    if (!online) return;
    setSubmitting(true);
    setFormError(null);
    try {
      const result = await signIn(values.email, values.password);
      if (result.type === "new-password-required") setChallenge(result);
      else await establishSession(result);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleNewPassword(values: NewPasswordForm) {
    if (!challenge) return;
    if (!online) return;
    setSubmitting(true);
    setFormError(null);
    try {
      await completeNewPassword({ ...challenge, newPassword: values.newPassword });
      setChallenge(null);
      newPasswordForm.reset();
      loginForm.setValue("password", "");
      navigate("/login?passwordSetup=success", { replace: true });
    } catch (err) {
      if (
        err instanceof CognitoAuthError &&
        /invalid session|session.*used once/i.test(err.message)
      ) {
        setChallenge(null);
        loginForm.reset();
        newPasswordForm.reset();
        setFormError(
          "That one-time setup session has expired. Sign in again using your current or temporary password.",
        );
      } else {
        setFormError(err instanceof Error ? err.message : "Authentication failed");
      }
    } finally {
      setSubmitting(false);
    }
  }

  if (status === "loading" && !submitting && isInstalledMobileApp())
    return <PortalLaunch label="Checking your session…" />;

  if (
    status === "error" &&
    (error === OFFLINE_SESSION_MESSAGE || portalReadFailure(failure).issue !== "load") &&
    !challenge &&
    !loginForm.formState.isDirty
  )
    return (
      <PortalRecovery
        audience={typeof resumePortal === "string" ? portalAudience(resumePortal) : undefined}
        {...portalReadFailure(failure)}
        onRetry={() => void refreshSession()}
      />
    );

  return (
    <main className="min-h-[100svh] w-full bg-white lg:flex lg:min-h-screen lg:bg-slate-50">
      <section
        className="relative hidden min-h-screen overflow-hidden bg-gradient-to-br from-slate-950 via-blue-950 to-indigo-900 lg:flex lg:w-[56%] lg:flex-col lg:justify-end"
        aria-label="Vebgenix education platform"
      >
        <img
          src="/images/campus.jpg"
          alt="Students walking through an educational campus"
          className="absolute inset-0 h-full w-full object-cover"
          onError={(event) => {
            event.currentTarget.style.display = "none";
          }}
        />
        <div className="absolute inset-0 bg-slate-950/65" />
        <div className="relative z-10 flex h-full flex-col justify-between p-10 xl:p-14">
          <div className="flex items-center gap-3 text-white">
            <img
              src="/brand/vebgenix-logo.svg"
              alt="Vebgenix logo"
              className="h-11 w-11 shrink-0 object-contain"
            />
            <div>
              <strong className="block text-xl">Vebgenix ERP</strong>
              <span className="text-sm font-medium text-slate-300">
                Education operations platform
              </span>
            </div>
          </div>

          <div className="max-w-2xl pb-4 text-white">
            <p className="mb-4 text-sm font-bold uppercase tracking-widest text-blue-200">
              One institution. One operating system.
            </p>
            <h1 className="max-w-xl text-4xl font-extrabold leading-tight xl:text-5xl">
              Run every campus with clarity and control.
            </h1>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-slate-200">
              Secure access to admissions, academics, students, finance, staff, and institutional
              administration.
            </p>
            <div className="mt-8 flex flex-wrap gap-x-8 gap-y-3 border-t border-white/25 pt-6 text-sm font-semibold text-slate-100">
              <span className="flex items-center gap-2">
                <Building2 size={18} /> Multi-campus operations
              </span>
              <span className="flex items-center gap-2">
                <ShieldCheck size={18} /> Role and scope protection
              </span>
            </div>
          </div>
        </div>
      </section>

      <section className="flex min-h-[100svh] min-w-0 flex-1 flex-col bg-white lg:min-h-screen lg:items-center lg:justify-center lg:px-12 lg:py-10">
        <div className="relative h-[168px] shrink-0 overflow-hidden bg-gradient-to-br from-slate-950 via-blue-950 to-indigo-900 lg:hidden">
          <img
            src="/images/campus.jpg"
            alt=""
            aria-hidden="true"
            className="absolute inset-0 h-full w-full object-cover object-center"
            onError={(event) => {
              event.currentTarget.style.display = "none";
            }}
          />
          <div className="absolute inset-0 bg-gradient-to-br from-slate-950/95 via-slate-900/85 to-brand-950/70" />
          <div className="relative flex h-full flex-col justify-between px-5 pb-5 pt-[max(1.25rem,env(safe-area-inset-top))] sm:px-8">
            <div className="flex items-center gap-3 text-white">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white shadow-sm">
                <img
                  src="/brand/vebgenix-logo.svg"
                  alt="Vebgenix logo"
                  className="h-8 w-8 object-contain"
                />
              </span>
              <div>
                <span className="block text-lg font-bold leading-tight">Vebgenix ERP</span>
                <span className="text-xs font-medium text-slate-300">
                  Education operations platform
                </span>
              </div>
            </div>
            <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-blue-100">
              <ShieldCheck size={16} aria-hidden="true" /> Secure institutional access
            </p>
          </div>
        </div>

        <div className="flex w-full min-w-0 flex-1 items-start justify-center px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-7 sm:px-10 lg:items-center lg:p-0">
          <div className="w-full min-w-0 max-w-[460px]">
            <div className="bg-white lg:border-t-4 lg:border-accent-600 lg:pt-8">
              <header className="mb-6 lg:mb-8">
                <p className="mb-1.5 text-xs font-bold uppercase tracking-[0.16em] text-accent-700 lg:mb-2 lg:text-sm lg:tracking-widest">
                  Secure sign in
                </p>
                <h2 className="text-2xl font-extrabold tracking-tight text-slate-900 lg:text-3xl lg:tracking-normal">
                  {challenge ? "Secure your account" : "Welcome back"}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-500 lg:text-base">
                  {challenge
                    ? "Create a permanent password to continue."
                    : "Enter your institution account details to continue to your workspace."}
                </p>
                {(searchParams.get("passwordSetup") === "success" ||
                  searchParams.get("passwordReset") === "success") &&
                  !challenge && (
                    <div
                      role="status"
                      className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800"
                    >
                      Password set successfully. Sign in with your new password to open your
                      workspace.
                    </div>
                  )}
              </header>

              {/* Login form */}
              {!challenge ? (
                <Form {...loginForm}>
                  <form
                    onSubmit={(e) => void loginForm.handleSubmit(handleLogin)(e)}
                    className="space-y-5 lg:space-y-6"
                  >
                    <FormField
                      control={loginForm.control}
                      name="email"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Email or login ID</FormLabel>
                          <FormControl>
                            <Input
                              type="text"
                              placeholder="name@institution.com or TBL-S12345"
                              autoComplete="username"
                              className="h-11 text-sm lg:h-9 lg:text-xs"
                              {...field}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={loginForm.control}
                      name="password"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Password</FormLabel>
                          <FormControl>
                            <div className="relative">
                              <Input
                                type={showPassword ? "text" : "password"}
                                placeholder="Enter your password"
                                autoComplete="current-password"
                                className="h-11 pr-11 text-sm lg:h-9 lg:text-xs"
                                {...field}
                              />
                              <button
                                type="button"
                                title={showPassword ? "Hide password" : "Show password"}
                                aria-label={showPassword ? "Hide password" : "Show password"}
                                onClick={() => setShowPassword((v) => !v)}
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors"
                              >
                                {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                              </button>
                            </div>
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <div className="flex justify-end">
                      <Link
                        className="text-sm font-semibold text-brand-700 hover:text-brand-800"
                        to="/forgot-password"
                      >
                        Forgot password?
                      </Link>
                    </div>

                    {(formError || error) && (
                      <div
                        role="alert"
                        className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
                      >
                        {formError || error}
                      </div>
                    )}

                    <Button
                      type="submit"
                      className="h-12 w-full text-base lg:h-11"
                      disabled={!online || submitting}
                    >
                      {submitting ? (
                        <>
                          <Loader2 size={16} className="animate-spin" />
                          Signing in...
                        </>
                      ) : (
                        "Sign In"
                      )}
                    </Button>
                  </form>
                </Form>
              ) : (
                /* New password form */
                <Form {...newPasswordForm}>
                  <form
                    onSubmit={(e) => void newPasswordForm.handleSubmit(handleNewPassword)(e)}
                    className="space-y-5 lg:space-y-6"
                  >
                    <FormField
                      control={newPasswordForm.control}
                      name="newPassword"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>New password</FormLabel>
                          <FormControl>
                            <div className="relative">
                              <Input
                                type={showNewPassword ? "text" : "password"}
                                autoComplete="new-password"
                                className="h-11 pr-11 text-sm lg:h-9 lg:text-xs"
                                {...field}
                              />
                              <button
                                type="button"
                                title={showNewPassword ? "Hide password" : "Show password"}
                                aria-label={showNewPassword ? "Hide password" : "Show password"}
                                onClick={() => setShowNewPassword((value) => !value)}
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 transition-colors hover:text-slate-600"
                              >
                                {showNewPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                              </button>
                            </div>
                          </FormControl>
                          <p className="text-xs text-slate-500 mt-1">
                            12+ characters with uppercase, lowercase, and a number.
                          </p>
                          {newPassword && passwordRules.length > 0 && (
                            <p className="text-xs text-red-600 font-medium">
                              {passwordRules.join(" · ")}
                            </p>
                          )}
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    {/* Password strength indicators */}
                    {newPassword && (
                      <div className="grid grid-cols-2 gap-1.5">
                        {[
                          { label: "12+ characters", ok: newPassword.length >= 12 },
                          { label: "Uppercase", ok: /[A-Z]/.test(newPassword) },
                          { label: "Lowercase", ok: /[a-z]/.test(newPassword) },
                          { label: "Number", ok: /[0-9]/.test(newPassword) },
                          { label: "Symbol", ok: /[^A-Za-z0-9\s]/.test(newPassword) },
                        ].map(({ label, ok }) => (
                          <div
                            key={label}
                            className={cn(
                              "flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium",
                              ok ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500",
                            )}
                          >
                            <span>{ok ? "✓" : "○"}</span>
                            {label}
                          </div>
                        ))}
                      </div>
                    )}

                    {(formError || error) && (
                      <div
                        role="alert"
                        className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
                      >
                        {formError || error}
                      </div>
                    )}

                    <Button
                      type="submit"
                      className="h-12 w-full text-base lg:h-11"
                      disabled={!online || submitting || passwordRules.length > 0}
                    >
                      {submitting ? (
                        <>
                          <Loader2 size={16} className="animate-spin" />
                          Setting password...
                        </>
                      ) : (
                        "Set password"
                      )}
                    </Button>
                  </form>
                </Form>
              )}
            </div>

            <footer className="mt-7 text-center text-xs leading-relaxed text-slate-500 lg:mt-8 lg:text-left lg:text-sm">
              <p>© {new Date().getFullYear()} Vebgenix. Authorized institutional access only.</p>
              <Link
                to="/privacy-policy"
                className="mt-2 inline-flex font-semibold text-brand-700 underline-offset-4 hover:text-brand-800 hover:underline"
              >
                Privacy Policy
              </Link>
            </footer>
          </div>
        </div>
      </section>
    </main>
  );
}
