import { graphqlClient } from "../../../shared/api/graphql-client";
import { WhatsAppSettings } from "./whatsapp-settings";
import { useSession } from "../../session/model/session-provider";
import { Bell, BellRing, Mail, MessageSquare, Save, Send } from "lucide-react";
import { useEffect, useState, useCallback } from "react";
import { ErrorState, LoadingState } from "../../../shared/ui/page-state";
import { getNotificationPolicy, saveNotificationPolicy } from "../api/settings.api";
import type { NotificationPolicy } from "../model/settings.types";
import { StaffEmailInviteTemplate } from "./staff-email-invite-template";
import { Button } from "../../../shared/ui/button";
import { Input } from "../../../shared/ui/input";
import { Label } from "../../../shared/ui/label";
import { ModernSelect } from "../../../shared/ui/select";
import { Badge } from "../../../shared/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "../../../shared/ui/card";
import { Separator } from "../../../shared/ui/separator";
import { cn } from "../../../shared/ui/utils";
import {
  getPushNotificationStatus,
  type PushNotificationStatus,
} from "../../../shared/pwa/push-notifications.api";
import {
  currentPushSubscription,
  testPushNotifications,
} from "../../../shared/pwa/push-notifications";
import { TwilioMessagingSettings } from "./twilio-messaging-settings";

const audienceLabel: Record<string, string> = {
  TENANT_ADMINS: "Tenant administrators",
  APPLICANT: "Applicant / guardian",
  PARENT_STUDENT: "Parent or student",
  STAFF_MEMBER: "Staff member",
};

export function NotificationPolicyManagement() {
  const [policy, setPolicy] = useState<NotificationPolicy | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [pushStatus, setPushStatus] = useState<PushNotificationStatus | null>(null);
  const [pushMessage, setPushMessage] = useState<string | null>(null);
  const [testingPush, setTestingPush] = useState(false);
  const { session } = useSession();
  const admin = ["TENANT_ADMIN", "ADMIN"].includes(session?.user.role ?? "");
  const [activeTab, setActiveTab] = useState<"POLICY" | "STAFF_INVITE" | "TWILIO" | "WHATSAPP">(
    "POLICY",
  );

  const tenantId = session?.selectedTenant?.tenantId ?? session?.tenant?.tenantId;
  const [access, setAccess] = useState({ permitted: false, enabled: false });
  const updateAccess = useCallback((next: { permitted: boolean; enabled: boolean }) => {
    setAccess(next);
    if (!next.permitted) setActiveTab((tab) => (tab === "WHATSAPP" ? "POLICY" : tab));
  }, []);
  useEffect(() => {
    if (!admin || !tenantId) return;
    let sequence = 0;
    const refresh = async () => {
      const order = ++sequence;
      try {
        const { whatsAppLink } = await graphqlClient<
          { whatsAppLink: { permitted: boolean; enabled: boolean } },
          Record<string, never>
        >("query WhatsAppAccess { whatsAppLink { permitted enabled } }", {}, undefined, {
          bypassCache: true,
        });
        if (order !== sequence) return;
        updateAccess(whatsAppLink);
      } catch {
        if (order !== sequence) return;
        updateAccess({ permitted: false, enabled: false });
      }
    };
    void refresh();
    window.addEventListener("focus", refresh);
    return () => {
      sequence++;
      window.removeEventListener("focus", refresh);
    };
  }, [admin, tenantId, updateAccess]);
  const showWhatsApp = admin && !!tenantId && access.permitted;
  const whatsAppEnabled = showWhatsApp && access.enabled;
  const load = () => {
    setError(null);
    getNotificationPolicy()
      .then(setPolicy)
      .catch((v) =>
        setError(v instanceof Error ? v.message : "Unable to load notification policy"),
      );
    getPushNotificationStatus()
      .then(setPushStatus)
      .catch(() => setPushStatus(null));
  };

  useEffect(load, []);

  async function save() {
    if (!policy) return;
    setSaving(true);
    setError(null);
    try {
      setPolicy(await saveNotificationPolicy(policy));
    } catch (v) {
      setError(v instanceof Error ? v.message : "Unable to save notification policy");
    } finally {
      setSaving(false);
    }
  }

  async function testCurrentDevice() {
    setTestingPush(true);
    setPushMessage(null);
    try {
      const subscription = await currentPushSubscription();
      if (!subscription) throw new Error("Enable alerts on this device before sending a test.");
      const result = await testPushNotifications(subscription);
      if (result.delivered !== 1) throw new Error("The test alert could not be delivered.");
      setPushMessage("Test alert sent to this device.");
    } catch (value) {
      setPushMessage(value instanceof Error ? value.message : "The test alert could not be sent.");
    } finally {
      setTestingPush(false);
    }
  }

  if (!policy) {
    return error ? (
      <ErrorState message={error} retry={load} />
    ) : (
      <LoadingState label="Loading notification policy" />
    );
  }

  return (
    <section className="space-y-6">
      {/* Header */}
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            {activeTab === "WHATSAPP"
              ? "WhatsApp"
              : activeTab === "TWILIO"
                ? "Tenant messaging setup"
                : activeTab === "STAFF_INVITE"
                  ? "Staff invitation email"
                  : "Notification Policy & Email Templates"}
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            {activeTab === "WHATSAPP"
              ? "Link an institution phone and review individual messages before sending."
              : activeTab === "TWILIO"
                ? "Configure the messaging provider and verify the connection."
                : activeTab === "STAFF_INVITE"
                  ? "Review the email sent when institution staff receive an invitation."
                  : "Choose which business events create email notifications and preview automated email templates."}
          </p>
        </div>
        {activeTab === "POLICY" && (
          <div className="flex items-center gap-2">
            <Button disabled={saving} onClick={() => void save()} size="sm">
              <Save size={15} />
              {saving ? "Saving..." : "Save policy"}
            </Button>
          </div>
        )}
      </header>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-slate-200 text-xs font-bold text-slate-500">
        <button
          type="button"
          onClick={() => setActiveTab("POLICY")}
          className={cn(
            "pb-2.5 transition-all border-b-2 cursor-pointer",
            activeTab === "POLICY"
              ? "border-brand-600 text-brand-700 font-extrabold"
              : "border-transparent hover:text-slate-800",
          )}
        >
          Notification Delivery Policy
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("STAFF_INVITE")}
          className={cn(
            "pb-2.5 transition-all border-b-2 cursor-pointer flex items-center gap-2",
            activeTab === "STAFF_INVITE"
              ? "border-brand-600 text-brand-700 font-extrabold"
              : "border-transparent hover:text-slate-800",
          )}
        >
          <Mail size={15} /> Staff Email Invitation Template
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("TWILIO")}
          className={cn(
            "pb-2.5 transition-all border-b-2 cursor-pointer flex items-center gap-2",
            activeTab === "TWILIO"
              ? "border-brand-600 text-brand-700 font-extrabold"
              : "border-transparent hover:text-slate-800",
          )}
        >
          <MessageSquare size={15} /> Twilio messaging
        </button>
        {showWhatsApp && (
          <button
            type="button"
            onClick={() => setActiveTab("WHATSAPP")}
            className={cn(
              "pb-2.5 transition-all border-b-2 cursor-pointer flex items-center gap-2",
              activeTab === "WHATSAPP"
                ? "border-brand-600 text-brand-700 font-extrabold"
                : "border-transparent hover:text-slate-800",
            )}
          >
            <MessageSquare size={15} /> WhatsApp
          </button>
        )}
      </div>

      {activeTab === "WHATSAPP" && showWhatsApp ? (
        <WhatsAppSettings onAccess={updateAccess} />
      ) : activeTab === "STAFF_INVITE" ? (
        <Card className="p-0 overflow-hidden border-slate-200">
          <CardHeader className="p-4 border-b border-slate-100 bg-slate-50 flex-row items-center justify-between">
            <CardTitle className="text-xs font-bold text-slate-900 flex items-center gap-2">
              <Mail size={16} className="text-brand-600" /> Staff Email Invitation Template Live
              Preview
            </CardTitle>
            <Badge variant="brand" className="text-[10px] font-bold">
              Automated Staff Onboarding Email
            </Badge>
          </CardHeader>
          <CardContent className="p-0 bg-slate-100">
            <StaffEmailInviteTemplate />
          </CardContent>
        </Card>
      ) : activeTab === "TWILIO" ? (
        <TwilioMessagingSettings key={String(whatsAppEnabled)} whatsAppEnabled={whatsAppEnabled} />
      ) : (
        <>
          {error && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
            >
              {error}
            </div>
          )}

          {/* Settings Grid */}
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
            {/* Email Delivery Card */}
            <Card>
              <CardHeader className="flex-row items-start justify-between pb-3 shrink-0">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                    <Mail size={17} />
                  </span>
                  <div>
                    <CardTitle className="text-sm font-bold text-slate-800">
                      Email delivery
                    </CardTitle>
                    <p className="text-[10px] text-slate-400 mt-0.5">
                      Amazon SES development channel
                    </p>
                  </div>
                </div>
                {/* Custom styled switch inline */}
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={policy.emailEnabled}
                    onChange={() => setPolicy({ ...policy, emailEnabled: !policy.emailEnabled })}
                    className="sr-only peer"
                  />
                  <div className="w-9 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-accent-600"></div>
                  <span className="ml-2 text-xs font-semibold text-slate-700 w-6">
                    {policy.emailEnabled ? "On" : "Off"}
                  </span>
                </label>
              </CardHeader>
              <Separator />
              <CardContent className="pt-4 space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="admin-email">Admin notification email</Label>
                  <Input
                    id="admin-email"
                    type="email"
                    value={policy.adminEmail ?? ""}
                    onChange={(e) => setPolicy({ ...policy, adminEmail: e.target.value })}
                    placeholder="admin@institution.edu"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="reply-to">Reply-to email</Label>
                  <Input
                    id="reply-to"
                    type="email"
                    value={policy.replyToEmail ?? ""}
                    onChange={(e) => setPolicy({ ...policy, replyToEmail: e.target.value })}
                    placeholder="office@institution.edu"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="timezone">Timezone</Label>
                  <ModernSelect
                    value={policy.timezone}
                    onValueChange={(val) => setPolicy({ ...policy, timezone: val })}
                    options={[
                      { label: "Asia/Kolkata", value: "Asia/Kolkata" },
                      { label: "UTC", value: "UTC" },
                    ]}
                  />
                </div>
              </CardContent>
            </Card>

            {/* SMS Delivery Card */}
            <Card className="bg-slate-50/50">
              <CardHeader className="flex-row items-start justify-between pb-3 shrink-0">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-slate-400">
                    <MessageSquare size={17} />
                  </span>
                  <div>
                    <CardTitle className="text-sm font-bold text-slate-500">SMS delivery</CardTitle>
                    <p className="text-[10px] text-slate-400 mt-0.5">
                      Configure a tenant-owned Twilio account
                    </p>
                  </div>
                </div>
                <Button size="sm" variant="outline" onClick={() => setActiveTab("TWILIO")}>
                  Configure
                </Button>
              </CardHeader>
              <Separator />
              <CardContent className="pt-4">
                <p className="text-xs text-slate-500 leading-relaxed">
                  Configure and test a tenant messaging account in the Twilio tab. Automatic event
                  messages remain unavailable until event templates and delivery rules are enabled.
                </p>
              </CardContent>
            </Card>

            <Card className={!pushStatus?.configured ? "bg-slate-50/50 opacity-75" : undefined}>
              <CardHeader className="flex-row items-start justify-between pb-3 shrink-0">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                    <BellRing size={17} />
                  </span>
                  <div>
                    <CardTitle className="text-sm font-bold text-slate-800">Browser push</CardTitle>
                    <p className="mt-0.5 text-[10px] text-slate-400">
                      {pushStatus?.configured
                        ? `${pushStatus.deviceCount} device${pushStatus.deviceCount === 1 ? "" : "s"} registered`
                        : "VAPID keys not configured"}
                    </p>
                  </div>
                </div>
                <label className="relative inline-flex cursor-pointer items-center">
                  <input
                    type="checkbox"
                    disabled={!pushStatus?.configured}
                    checked={policy.pushEnabled && Boolean(pushStatus?.configured)}
                    onChange={() => setPolicy({ ...policy, pushEnabled: !policy.pushEnabled })}
                    className="peer sr-only"
                  />
                  <div className="peer h-5 w-9 rounded-full bg-slate-200 after:absolute after:left-[2px] after:top-[2px] after:h-4 after:w-4 after:rounded-full after:border after:border-slate-300 after:bg-white after:transition-all after:content-[''] peer-checked:bg-accent-600 peer-checked:after:translate-x-full peer-checked:after:border-white peer-disabled:opacity-50"></div>
                </label>
              </CardHeader>
              <Separator />
              <CardContent className="space-y-3 pt-4">
                <p className="text-xs leading-relaxed text-slate-500">
                  Users opt in on each browser. Subscriptions are scoped to their account and
                  removed when they sign out or the push provider expires the endpoint.
                </p>
                {pushMessage && (
                  <p className="text-xs font-medium text-slate-700" role="status">
                    {pushMessage}
                  </p>
                )}
                <Button
                  size="sm"
                  variant="outline"
                  disabled={!pushStatus?.configured || testingPush}
                  onClick={() => void testCurrentDevice()}
                >
                  <Send size={14} /> {testingPush ? "Sending..." : "Test this device"}
                </Button>
              </CardContent>
            </Card>
          </div>

          {/* Business Events List */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-500">
                  <Bell size={16} />
                </span>
                <div>
                  <CardTitle className="text-sm font-bold text-slate-800">
                    Business events
                  </CardTitle>
                  <p className="text-[10px] text-slate-500 mt-0.5">
                    Email and push are evaluated independently for each event
                  </p>
                </div>
              </div>
            </CardHeader>
            <Separator />
            <CardContent className="p-0">
              <div className="divide-y divide-slate-100">
                {policy.events.map((event) => (
                  <div
                    key={event.event}
                    className="flex flex-wrap items-center justify-between gap-4 p-4 hover:bg-slate-50/50 transition-colors"
                  >
                    <div className="min-w-0 flex-1">
                      <strong className="block text-sm text-slate-800 font-semibold">
                        {event.label}
                      </strong>
                      <span className="block text-xs text-slate-400 mt-0.5">
                        {audienceLabel[event.audience]}
                      </span>
                    </div>
                    <div className="flex items-center gap-5 shrink-0">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          disabled={!policy.emailEnabled}
                          checked={event.email}
                          onChange={(e) =>
                            setPolicy({
                              ...policy,
                              events: policy.events.map((item) =>
                                item.event === event.event
                                  ? { ...item, email: e.target.checked }
                                  : item,
                              ),
                            })
                          }
                          className="h-4 w-4 rounded border-slate-300 text-accent-650 focus:ring-accent-600 disabled:opacity-50"
                        />
                        <span className="text-xs text-slate-650 font-medium">Email</span>
                      </label>
                      <label
                        className="flex items-center gap-2 cursor-not-allowed opacity-50"
                        title="Automatic SMS delivery is not configured for events yet"
                      >
                        <input
                          type="checkbox"
                          disabled
                          checked={false}
                          className="h-4 w-4 rounded border-slate-300 text-slate-400"
                        />
                        <span className="text-xs text-slate-400 font-medium">SMS</span>
                      </label>
                      <label className="flex cursor-pointer items-center gap-2">
                        <input
                          type="checkbox"
                          disabled={!policy.pushEnabled || !pushStatus?.configured}
                          checked={event.push}
                          onChange={(e) =>
                            setPolicy({
                              ...policy,
                              events: policy.events.map((item) =>
                                item.event === event.event
                                  ? { ...item, push: e.target.checked }
                                  : item,
                              ),
                            })
                          }
                          className="h-4 w-4 rounded border-slate-300 text-accent-650 focus:ring-accent-600 disabled:opacity-50"
                        />
                        <span className="text-xs font-medium text-slate-650">Push</span>
                      </label>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </section>
  );
}
