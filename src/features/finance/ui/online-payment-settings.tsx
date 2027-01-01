import { CheckCircle2, Copy, ExternalLink, RefreshCw, ShieldCheck, TestTube2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { env } from "../../../shared/config/env";
import { Button } from "../../../shared/ui/button";
import { Input } from "../../../shared/ui/input";
import { Label } from "../../../shared/ui/label";
import { ErrorState, LoadingState } from "../../../shared/ui/page-state";
import { ServerPagination } from "../../../shared/ui/server-pagination";
import {
  getRazorpayGatewayConfig,
  listRazorpayPaymentAttemptPage,
  saveRazorpayGatewayConfig,
  testRazorpayGatewayConnection,
} from "../api/finance-operations.api";
import type {
  RazorpayGatewayConfig,
  RazorpayPaymentAttempt,
} from "../model/finance-operations.types";

const money = (minor: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(minor / 100);
const dateTime = (value: string) =>
  new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    hour12: true,
  }).format(new Date(value));

export function OnlinePaymentSettings() {
  const [config, setConfig] = useState<RazorpayGatewayConfig | null>(null);
  const [enabled, setEnabled] = useState(false);
  const [mode, setMode] = useState<RazorpayGatewayConfig["mode"]>("TEST");
  const [minimumAnnualInstallment, setMinimumAnnualInstallment] = useState("");
  const [keyId, setKeyId] = useState("");
  const [keySecret, setKeySecret] = useState("");
  const [webhookSecret, setWebhookSecret] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [attempts, setAttempts] = useState<RazorpayPaymentAttempt[]>([]);
  const [attemptTotal, setAttemptTotal] = useState(0);
  const [attemptPage, setAttemptPage] = useState(1);
  const [attemptPageSize, setAttemptPageSize] = useState(25);
  const [refreshing, setRefreshing] = useState(false);

  const loadAttempts = useCallback(async () => {
    setRefreshing(true);
    try {
      const result = await listRazorpayPaymentAttemptPage(
        attemptPageSize,
        (attemptPage - 1) * attemptPageSize,
      );
      setAttempts(result.items);
      setAttemptTotal(result.total);
    } catch (value) {
      setError(value instanceof Error ? value.message : "Unable to load payment activity");
    } finally {
      setRefreshing(false);
    }
  }, [attemptPage, attemptPageSize]);

  useEffect(() => {
    void getRazorpayGatewayConfig()
      .then((value) => {
        setConfig(value);
        setEnabled(value.enabled);
        setMode(value.mode);
        setMinimumAnnualInstallment(
          value.minimumAnnualInstallmentMinor > 0
            ? (value.minimumAnnualInstallmentMinor / 100).toFixed(2)
            : "",
        );
      })
      .catch((value) =>
        setError(value instanceof Error ? value.message : "Unable to load online payment settings"),
      )
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    void loadAttempts();
  }, [loadAttempts]);

  const webhookUrl = useMemo(
    () =>
      config?.webhookPath
        ? `${env.apiBaseUrl.replace(/\/$/, "")}${config.webhookPath}`
        : "Save credentials to generate the webhook URL",
    [config?.webhookPath],
  );

  async function save(event: FormEvent) {
    event.preventDefault();
    const minimumValue = minimumAnnualInstallment.trim();
    const parsedMinimum = minimumValue ? Number(minimumValue) : 0;
    const minimumMinor = Math.round(parsedMinimum * 100);
    if (
      !Number.isFinite(parsedMinimum) ||
      parsedMinimum < 0 ||
      Math.abs(parsedMinimum * 100 - minimumMinor) > 0.000001 ||
      minimumMinor > 2_147_483_647
    ) {
      setError("Enter a valid minimum annual-fee installment with up to two decimal places");
      return;
    }
    const hasApiCredentials = Boolean(keyId || keySecret);
    const hasAnyCredential = Boolean(keyId || keySecret || webhookSecret);
    if (Boolean(keyId) !== Boolean(keySecret)) {
      setError("Enter the Key ID and Key secret together");
      return;
    }
    if (
      hasAnyCredential &&
      !config?.credentialsConfigured &&
      !(keyId && keySecret && webhookSecret)
    ) {
      setError("For first-time setup, enter the Key ID, Key secret and Webhook secret");
      return;
    }
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const value = await saveRazorpayGatewayConfig({
        enabled,
        mode,
        minimumAnnualInstallmentMinor: minimumMinor,
        ...(hasApiCredentials ? { keyId, keySecret } : {}),
        ...(webhookSecret ? { webhookSecret } : {}),
      });
      setConfig(value);
      setKeyId("");
      setKeySecret("");
      setWebhookSecret("");
      setNotice("Online payment settings saved");
    } catch (value) {
      const refreshed = await getRazorpayGatewayConfig().catch(() => null);
      if (refreshed) {
        setConfig(refreshed);
        setEnabled(refreshed.enabled);
        setMode(refreshed.mode);
        setMinimumAnnualInstallment(
          refreshed.minimumAnnualInstallmentMinor > 0
            ? (refreshed.minimumAnnualInstallmentMinor / 100).toFixed(2)
            : "",
        );
      }
      setError(value instanceof Error ? value.message : "Unable to save online payment settings");
    } finally {
      setSaving(false);
    }
  }

  async function testConnection() {
    setTesting(true);
    setError(null);
    setNotice(null);
    try {
      const result = await testRazorpayGatewayConnection();
      void getRazorpayGatewayConfig()
        .then((value) => {
          setConfig(value);
          setEnabled(value.enabled);
          setMode(value.mode);
        })
        .catch(() => undefined);
      setNotice(
        result.ok
          ? `Connection verified at ${new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short" }).format(new Date(result.checkedAt))}`
          : "Connection test failed",
      );
    } catch (value) {
      setError(
        value instanceof Error ? value.message : "Razorpay connection could not be verified",
      );
    } finally {
      setTesting(false);
    }
  }

  if (loading) return <LoadingState label="Loading online payment settings" />;
  if (!config && error) return <ErrorState message={error} />;

  return (
    <div className="mx-auto max-w-7xl space-y-8">
      <header className="flex flex-col gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-600">Finance</p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-950">
            Online payments
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-500">
            Connect Razorpay, verify the credentials, then enable checkout for fee collection.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs font-bold text-slate-600">
          <span
            className={`h-2.5 w-2.5 rounded-full ${config?.enabled ? "bg-emerald-500" : "bg-slate-300"}`}
          />
          {config?.enabled ? "Checkout enabled" : "Checkout disabled"}
        </div>
      </header>

      {error ? (
        <div
          role="alert"
          className="border-l-4 border-red-500 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          {error}
        </div>
      ) : null}
      {notice ? (
        <div className="flex items-center gap-2 border-l-4 border-emerald-500 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <CheckCircle2 className="h-4 w-4" /> {notice}
        </div>
      ) : null}

      <form onSubmit={(event) => void save(event)} className="grid gap-8 lg:grid-cols-[1fr_18rem]">
        <div className="space-y-8">
          <section className="space-y-5">
            <div>
              <h2 className="text-base font-extrabold text-slate-900">Gateway credentials</h2>
              <p className="mt-1 text-xs text-slate-500">
                Secrets are stored on the server. Saved values are never returned to this page.
              </p>
              {config?.credentialsConfigured ? (
                <p className="mt-2 text-xs leading-5 text-slate-600">
                  Replace the Key ID and Key secret together. Leave Webhook secret blank to keep its
                  saved value; enter a new one if you changed the webhook secret in Razorpay.
                </p>
              ) : null}
              {config?.credentialsConfigured && !config.connectionVerified ? (
                <p role="status" className="mt-2 text-xs font-medium text-amber-700">
                  Test the saved connection before enabling online checkout for students and
                  parents.
                </p>
              ) : null}
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="razorpay-mode">Mode</Label>
                <select
                  id="razorpay-mode"
                  value={mode}
                  onChange={(event) => setMode(event.target.value as RazorpayGatewayConfig["mode"])}
                  className="flex h-9 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3 text-xs text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                >
                  <option value="TEST">Test</option>
                  <option value="LIVE" disabled={env.deployEnvironment === "development"}>
                    Live
                  </option>
                </select>
              </div>
              <div className="flex items-end">
                <label className="flex h-9 w-full cursor-pointer items-center justify-between rounded-xl border border-slate-200 px-3 text-xs font-bold text-slate-700">
                  Enable online checkout
                  <input
                    type="checkbox"
                    checked={enabled}
                    onChange={(event) => setEnabled(event.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-brand-600"
                  />
                </label>
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="razorpay-key-id">Key ID</Label>
                <Input
                  id="razorpay-key-id"
                  value={keyId}
                  autoComplete="off"
                  onChange={(event) => setKeyId(event.target.value.trim())}
                  placeholder={
                    config?.keyIdLast4
                      ? `Leave blank to keep saved key · ending ${config.keyIdLast4}`
                      : "rzp_test_..."
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="razorpay-key-secret">Key secret</Label>
                <Input
                  id="razorpay-key-secret"
                  type="password"
                  value={keySecret}
                  autoComplete="new-password"
                  onChange={(event) => setKeySecret(event.target.value)}
                  placeholder={
                    config?.credentialsConfigured ? "Leave blank to keep saved value" : "Required"
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="razorpay-webhook-secret">Webhook secret</Label>
                <Input
                  id="razorpay-webhook-secret"
                  type="password"
                  value={webhookSecret}
                  autoComplete="new-password"
                  onChange={(event) => setWebhookSecret(event.target.value)}
                  placeholder={
                    config?.credentialsConfigured ? "Leave blank to keep saved value" : "Required"
                  }
                />
              </div>
            </div>
          </section>

          <section className="space-y-4 border-t border-slate-200 pt-6">
            <div>
              <h2 className="text-base font-extrabold text-slate-900">Annual fee installments</h2>
              <p className="mt-1 max-w-2xl text-xs leading-5 text-slate-500">
                Set the minimum amount a parent or student may pay toward an annual fee order whose
                fee schedule allows installments. Leave blank for a ₹1 minimum. To require full
                payment, choose Full only in the fee schedule. Exam fees and other charges always
                require full payment online.
              </p>
            </div>
            <div className="max-w-sm space-y-1.5">
              <Label htmlFor="minimum-annual-installment">Minimum annual-fee payment (₹)</Label>
              <Input
                id="minimum-annual-installment"
                type="number"
                min="0"
                step="0.01"
                inputMode="decimal"
                value={minimumAnnualInstallment}
                onChange={(event) => setMinimumAnnualInstallment(event.target.value)}
                placeholder="Default ₹1"
              />
            </div>
          </section>

          <section className="space-y-3 border-t border-slate-200 pt-6">
            <div>
              <h2 className="text-base font-extrabold text-slate-900">Webhook endpoint</h2>
              <p className="mt-1 text-xs text-slate-500">
                Add this URL in Razorpay and subscribe to payment.captured and payment.failed.
              </p>
            </div>
            <div className="flex gap-2">
              <Input value={webhookUrl} readOnly aria-label="Razorpay webhook URL" />
              <Button
                type="button"
                variant="outline"
                size="icon"
                disabled={!config?.webhookPath}
                aria-label="Copy webhook URL"
                onClick={() => void navigator.clipboard.writeText(webhookUrl)}
              >
                <Copy />
              </Button>
            </div>
          </section>

          <div className="flex flex-wrap gap-3 border-t border-slate-200 pt-6">
            <Button disabled={saving}>{saving ? "Saving..." : "Save settings"}</Button>
            <Button
              type="button"
              variant="outline"
              disabled={testing || !config?.credentialsConfigured}
              onClick={() => void testConnection()}
            >
              <TestTube2 /> {testing ? "Testing..." : "Test connection"}
            </Button>
          </div>
        </div>

        <aside className="space-y-5 border-l border-slate-200 pl-6 text-xs text-slate-600">
          <div className="flex gap-3">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-brand-600" />
            <div>
              <strong className="block text-slate-900">Server-side security</strong>
              Checkout receives only the public key ID. Key and webhook secrets remain in AWS
              Secrets Manager.
            </div>
          </div>
          <div>
            <strong className="block text-slate-900">Development rule</strong>
            Use Razorpay test credentials here. Live mode is unavailable in the development build.
          </div>
          <a
            href="https://dashboard.razorpay.com/app/website-app-settings/api-keys"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 font-bold text-brand-700 hover:underline"
          >
            Open Razorpay dashboard <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </aside>
      </form>

      <section className="space-y-4 border-t border-slate-200 pt-7">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-extrabold text-slate-900">Gateway activity</h2>
            <p className="mt-1 text-xs text-slate-500">
              Orders, cancellations, failures and verified captures. No card or secret data is
              stored.
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            disabled={refreshing}
            onClick={() => void loadAttempts()}
          >
            <RefreshCw className={refreshing ? "animate-spin" : ""} /> Refresh
          </Button>
        </div>
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="px-4 py-3">Time</th>
                <th className="px-4 py-3">Student</th>
                <th className="px-4 py-3">Amount</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Source</th>
                <th className="px-4 py-3">Reference / reason</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {attempts.map((attempt) => (
                <tr key={attempt.id} className="align-top">
                  <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                    {dateTime(attempt.occurredAt)}
                  </td>
                  <td className="px-4 py-3 font-bold text-slate-900">{attempt.studentName}</td>
                  <td className="whitespace-nowrap px-4 py-3">{money(attempt.amountMinor)}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2 py-1 font-bold ${attempt.status === "CAPTURED" ? "bg-emerald-50 text-emerald-700" : attempt.status === "CAPTURED_REVIEW_REQUIRED" || attempt.status === "CANCELLED" ? "bg-amber-50 text-amber-800" : attempt.status === "FAILED" ? "bg-red-50 text-red-700" : "bg-slate-100 text-slate-700"}`}
                    >
                      {attempt.status.replaceAll("_", " ")}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-600">{attempt.source}</td>
                  <td className="max-w-xs px-4 py-3 text-slate-600">
                    <span className="block font-mono text-[11px] text-slate-700">
                      {attempt.gatewayPaymentId ?? attempt.gatewayOrderId}
                    </span>
                    {attempt.errorDescription ??
                      attempt.errorReason ??
                      attempt.errorCode ??
                      attempt.paymentMethod ??
                      "—"}
                  </td>
                </tr>
              ))}
              {attempts.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                    No gateway activity recorded yet.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
        <ServerPagination
          page={attemptPage}
          pageSize={attemptPageSize}
          total={attemptTotal}
          onPageChange={setAttemptPage}
          onPageSizeChange={(value) => {
            setAttemptPageSize(value);
            setAttemptPage(1);
          }}
        />
      </section>
    </div>
  );
}
