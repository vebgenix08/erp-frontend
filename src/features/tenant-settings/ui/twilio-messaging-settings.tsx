import { useCallback, useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, MessageSquare, Save, Send, ShieldCheck } from "lucide-react";
import {
  getTwilioMessagingIntegration,
  saveTwilioMessagingIntegration,
  sendTwilioIntegrationTestMessage,
  testTwilioMessagingConnection,
} from "../api/settings.api";
import type {
  TwilioMessagingChannel,
  TwilioMessagingChannelSettings,
  TwilioMessagingIntegration,
} from "../model/settings.types";
import { Badge } from "../../../shared/ui/badge";
import { Button } from "../../../shared/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "../../../shared/ui/card";
import { Input } from "../../../shared/ui/input";
import { Label } from "../../../shared/ui/label";
import { LoadingState } from "../../../shared/ui/page-state";

const disabledChannel: TwilioMessagingChannelSettings = { enabled: false };

function optional(value: string): string | undefined {
  const normalized = value.trim();
  return normalized || undefined;
}

function channelInput(value: TwilioMessagingChannelSettings): TwilioMessagingChannelSettings {
  const messagingServiceSid = optional(value.messagingServiceSid ?? "");
  const from = optional(value.from ?? "");
  const contentTemplateSid = optional(value.contentTemplateSid ?? "");
  return {
    enabled: value.enabled,
    ...(messagingServiceSid ? { messagingServiceSid } : {}),
    ...(from ? { from } : {}),
    ...(contentTemplateSid ? { contentTemplateSid } : {}),
  };
}

function channelName(channel: TwilioMessagingChannel) {
  return channel === "SMS" ? "SMS" : "WhatsApp";
}

function ChannelSettings({
  channel,
  value,
  onChange,
}: {
  channel: TwilioMessagingChannel;
  value: TwilioMessagingChannelSettings;
  onChange: (next: TwilioMessagingChannelSettings) => void;
}) {
  const prefix = channel.toLowerCase();
  const isWhatsapp = channel === "WHATSAPP";
  return (
    <Card className="h-full">
      <CardHeader className="flex-row items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
            <MessageSquare size={17} />
          </span>
          <div>
            <CardTitle className="text-sm">{channelName(channel)}</CardTitle>
            <p className="mt-1 text-xs leading-5 text-slate-500">
              {isWhatsapp
                ? "Use the Twilio WhatsApp Sandbox in Development or an approved sender in Production."
                : "Use a Twilio Messaging Service with an SMS-capable sender."}
            </p>
          </div>
        </div>
        <label className="flex shrink-0 cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
          <input
            type="checkbox"
            checked={value.enabled}
            onChange={(event) => onChange({ ...value, enabled: event.target.checked })}
            aria-label={`Enable ${channelName(channel)}`}
            className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
          />
          Enabled
        </label>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor={`${prefix}-service`}>{channelName(channel)} Messaging Service SID</Label>
          <Input
            id={`${prefix}-service`}
            value={value.messagingServiceSid ?? ""}
            onChange={(event) => onChange({ ...value, messagingServiceSid: event.target.value })}
            placeholder="MG…"
            autoComplete="off"
          />
          <p className="text-[11px] leading-4 text-slate-500">
            Recommended. The service selects a compatible sender for this channel.
          </p>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`${prefix}-sender`}>
            {channelName(channel)} sender number (optional)
          </Label>
          <Input
            id={`${prefix}-sender`}
            value={value.from ?? ""}
            onChange={(event) => onChange({ ...value, from: event.target.value })}
            placeholder={isWhatsapp ? "+14155238886" : "+15551234567"}
            autoComplete="off"
          />
          <p className="text-[11px] leading-4 text-slate-500">
            Enter a number with its country code.{isWhatsapp && " Use an approved WhatsApp sender."}
          </p>
        </div>
        {isWhatsapp && (
          <div className="space-y-1.5">
            <Label htmlFor="whatsapp-template">Approved content template SID (optional)</Label>
            <Input
              id="whatsapp-template"
              value={value.contentTemplateSid ?? ""}
              onChange={(event) => onChange({ ...value, contentTemplateSid: event.target.value })}
              placeholder="HX…"
              autoComplete="off"
            />
            <p className="text-[11px] leading-4 text-slate-500">
              Use an approved template for business-initiated WhatsApp messages outside the
              customer-service window.
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function TwilioMessagingSettings({
  whatsAppEnabled = false,
}: {
  whatsAppEnabled?: boolean;
}) {
  const [integration, setIntegration] = useState<TwilioMessagingIntegration | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ kind: "success" | "error"; text: string } | null>(
    null,
  );
  const [accountSid, setAccountSid] = useState("");
  const [apiKeySid, setApiKeySid] = useState("");
  const [apiKeySecret, setApiKeySecret] = useState("");
  const [sms, setSms] = useState<TwilioMessagingChannelSettings>(disabledChannel);
  const [whatsapp, setWhatsapp] = useState<TwilioMessagingChannelSettings>(disabledChannel);
  const [saving, setSaving] = useState(false);
  const [testingChannel, setTestingChannel] = useState<TwilioMessagingChannel | null>(null);
  const [sendingTest, setSendingTest] = useState(false);
  const [testChannel, setTestChannel] = useState<TwilioMessagingChannel>("SMS");
  const [testRecipient, setTestRecipient] = useState("");
  const [testBody, setTestBody] = useState("This is a test message from your institution ERP.");
  const [testContentVariables, setTestContentVariables] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const result = await getTwilioMessagingIntegration();
      setIntegration(result);
      setAccountSid(result.accountSid ?? "");
      setSms(result.sms ?? disabledChannel);
      setWhatsapp(result.whatsapp ?? disabledChannel);
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "Could not load Twilio settings.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function save() {
    setSaving(true);
    setFeedback(null);
    try {
      const result = await saveTwilioMessagingIntegration({
        accountSid,
        ...(apiKeySid.trim() ? { apiKeySid: apiKeySid.trim() } : {}),
        ...(apiKeySecret ? { apiKeySecret } : {}),
        sms: channelInput(sms),
        whatsapp: channelInput(whatsAppEnabled ? whatsapp : disabledChannel),
      });
      setIntegration(result);
      setApiKeySid("");
      setApiKeySecret("");
      setAccountSid(result.accountSid ?? "");
      setFeedback({
        kind: "success",
        text: "Twilio settings saved. The API key secret is encrypted and will not be shown again.",
      });
    } catch (error) {
      setFeedback({
        kind: "error",
        text: error instanceof Error ? error.message : "Could not save Twilio settings.",
      });
    } finally {
      setSaving(false);
    }
  }

  async function checkConnection(channel: TwilioMessagingChannel) {
    setTestingChannel(channel);
    setFeedback(null);
    try {
      const result = await testTwilioMessagingConnection(channel);
      setIntegration((current) =>
        current
          ? {
              ...current,
              lastVerifiedAt: result.checkedAt,
              lastVerifiedChannel: channel,
              lastVerificationMessage: result.message,
            }
          : current,
      );
      setFeedback({ kind: result.connected ? "success" : "error", text: result.message });
    } catch (error) {
      setFeedback({
        kind: "error",
        text: error instanceof Error ? error.message : "Connection check failed.",
      });
    } finally {
      setTestingChannel(null);
    }
  }

  async function sendTest() {
    setSendingTest(true);
    setFeedback(null);
    try {
      const result = await sendTwilioIntegrationTestMessage({
        channel: testChannel,
        to: testRecipient,
        body: testBody,
        ...(testContentVariables.trim() ? { contentVariables: testContentVariables.trim() } : {}),
      });
      setIntegration((current) =>
        current
          ? {
              ...current,
              lastTestAt: new Date().toISOString(),
              lastTestChannel: result.channel,
              lastTestMessageSid: result.messageSid,
              lastTestStatus: result.status,
              lastTestRecipientMasked: result.recipientMasked,
            }
          : current,
      );
      setFeedback({
        kind: "success",
        text: `${channelName(result.channel)} test accepted by Twilio (${result.status}) for ${result.recipientMasked}. Delivery can take a few seconds.`,
      });
    } catch (error) {
      setFeedback({
        kind: "error",
        text: error instanceof Error ? error.message : "Test message failed.",
      });
    } finally {
      setSendingTest(false);
    }
  }

  if (loading) return <LoadingState label="Loading Twilio settings" />;
  if (loadError) {
    return (
      <div
        className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"
        role="alert"
      >
        <p>{loadError}</p>
        <Button className="mt-3" size="sm" variant="outline" onClick={() => void load()}>
          Try again
        </Button>
      </div>
    );
  }

  const credentialReady = integration?.hasCredentials ?? false;
  const channelEnabled = testChannel === "SMS" ? sms.enabled : whatsapp.enabled;
  const hasService = Boolean(
    testChannel === "SMS"
      ? sms.messagingServiceSid || sms.from
      : whatsapp.messagingServiceSid || whatsapp.from,
  );
  const hasUnsavedChanges =
    Boolean(apiKeySid.trim() || apiKeySecret) ||
    accountSid.trim() !== (integration?.accountSid ?? "") ||
    JSON.stringify(sms) !== JSON.stringify(integration?.sms ?? disabledChannel) ||
    JSON.stringify(whatsapp) !== JSON.stringify(integration?.whatsapp ?? disabledChannel);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h3 className="text-lg font-bold text-slate-900">Twilio messaging</h3>
          <p className="mt-1 max-w-3xl text-sm leading-6 text-slate-600">
            Configure {whatsAppEnabled ? "SMS and WhatsApp" : "SMS"} for this tenant. Development
            and Production each need their own configuration.
          </p>
        </div>
        <Badge variant={integration?.configured ? "brand" : "secondary"}>
          {integration?.environment ?? "Environment"}
        </Badge>
      </header>

      <div className="flex gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-950">
        <ShieldCheck className="mt-0.5 shrink-0 text-emerald-700" size={18} />
        <div>
          <p className="font-semibold">Credentials are protected</p>
          <p className="mt-1 leading-5 text-emerald-900">
            The API key secret is encrypted before storage and is never returned to the browser.
            Leave both API key fields blank to keep the saved key. Enter both to rotate it.
          </p>
        </div>
      </div>

      {feedback && (
        <div
          className={`flex gap-2 rounded-lg border px-3 py-2.5 text-sm ${
            feedback.kind === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-rose-200 bg-rose-50 text-rose-800"
          }`}
          role={feedback.kind === "error" ? "alert" : "status"}
        >
          {feedback.kind === "success" ? <CheckCircle2 size={17} /> : <AlertCircle size={17} />}
          <span>{feedback.text}</span>
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Twilio account credentials</CardTitle>
          <p className="text-xs leading-5 text-slate-500">
            Create an API key in Twilio for this application. Do not use your account Auth Token. A
            restricted key should allow Messaging Service read and message create operations.
          </p>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="twilio-account-sid">Account SID</Label>
            <Input
              id="twilio-account-sid"
              value={accountSid}
              onChange={(event) => setAccountSid(event.target.value)}
              placeholder="AC…"
              autoComplete="off"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="twilio-api-key-sid">API Key SID</Label>
            <Input
              id="twilio-api-key-sid"
              value={apiKeySid}
              onChange={(event) => setApiKeySid(event.target.value)}
              placeholder={credentialReady ? "Leave blank to keep saved key" : "SK…"}
              autoComplete="off"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="twilio-api-key-secret">API Key secret</Label>
            <Input
              id="twilio-api-key-secret"
              type="password"
              value={apiKeySecret}
              onChange={(event) => setApiKeySecret(event.target.value)}
              placeholder={
                credentialReady ? "Saved securely · enter only to rotate" : "Enter secret"
              }
              autoComplete="new-password"
            />
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 xl:grid-cols-2">
        <ChannelSettings channel="SMS" value={sms} onChange={setSms} />
        {whatsAppEnabled && (
          <ChannelSettings channel="WHATSAPP" value={whatsapp} onChange={setWhatsapp} />
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-slate-500">
          Saving settings does not send a message. Test sends are separate and may be billable.
        </p>
        <Button onClick={() => void save()} disabled={saving}>
          <Save size={15} /> {saving ? "Saving…" : "Save Twilio settings"}
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Connection check and test message</CardTitle>
          <p className="text-xs leading-5 text-slate-500">
            Connection check validates credentials and the selected Messaging Service; it does not
            send a message. A test message does send to the number you enter and may incur Twilio
            charges.{whatsAppEnabled && " WhatsApp Sandbox recipients must first join the Sandbox."}
          </p>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid gap-3 sm:grid-cols-2">
            {(["SMS", "WHATSAPP"] as const)
              .filter((channel) => channel === "SMS" || whatsAppEnabled)
              .map((channel) => (
                <div
                  key={channel}
                  className="flex items-center justify-between rounded-lg border border-slate-200 p-3"
                >
                  <div>
                    <p className="text-sm font-semibold text-slate-800">{channelName(channel)}</p>
                    <p className="text-xs text-slate-500">
                      {integration?.lastVerifiedChannel === channel && integration.lastVerifiedAt
                        ? `Last checked ${new Date(integration.lastVerifiedAt).toLocaleString()}`
                        : "Not checked yet"}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={
                      !credentialReady ||
                      hasUnsavedChanges ||
                      !(channel === "SMS" ? sms.enabled : whatsapp.enabled) ||
                      testingChannel !== null
                    }
                    onClick={() => void checkConnection(channel)}
                  >
                    {testingChannel === channel ? "Checking…" : "Check connection"}
                  </Button>
                </div>
              ))}
          </div>

          <div className="grid gap-4 border-t border-slate-100 pt-5 md:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="twilio-test-channel">Channel</Label>
              <select
                id="twilio-test-channel"
                value={testChannel}
                onChange={(event) => setTestChannel(event.target.value as TwilioMessagingChannel)}
                className="h-9 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-800 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
              >
                <option value="SMS">SMS</option>
                {whatsAppEnabled && <option value="WHATSAPP">WhatsApp</option>}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="twilio-test-recipient">Recipient phone (E.164)</Label>
              <Input
                id="twilio-test-recipient"
                value={testRecipient}
                onChange={(event) => setTestRecipient(event.target.value)}
                placeholder="+919876543210"
                inputMode="tel"
                autoComplete="tel"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="twilio-test-message">Test message</Label>
              <Input
                id="twilio-test-message"
                value={testBody}
                onChange={(event) => setTestBody(event.target.value)}
                maxLength={1600}
                autoComplete="off"
              />
            </div>
            {whatsAppEnabled && testChannel === "WHATSAPP" && whatsapp.contentTemplateSid && (
              <div className="space-y-1.5 md:col-span-3">
                <Label htmlFor="twilio-test-variables">Template variables (JSON, optional)</Label>
                <Input
                  id="twilio-test-variables"
                  value={testContentVariables}
                  onChange={(event) => setTestContentVariables(event.target.value)}
                  placeholder={'{"1":"Student name","2":"Fee due"}'}
                  autoComplete="off"
                />
              </div>
            )}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-slate-500">
              {hasUnsavedChanges
                ? "Save your current Twilio settings before testing them."
                : integration?.lastTestAt &&
                    (whatsAppEnabled || integration.lastTestChannel !== "WHATSAPP")
                  ? `Last test: ${channelName(integration.lastTestChannel ?? "SMS")} · ${integration.lastTestStatus ?? "unknown"} · ${integration.lastTestRecipientMasked ?? "recipient hidden"}`
                  : "No test message has been sent from this tenant configuration."}
            </p>
            <Button
              variant="outline"
              disabled={
                !credentialReady ||
                hasUnsavedChanges ||
                !channelEnabled ||
                !hasService ||
                !testRecipient.trim() ||
                !testBody.trim() ||
                sendingTest
              }
              onClick={() => void sendTest()}
            >
              <Send size={15} /> {sendingTest ? "Sending…" : "Send test message"}
            </Button>
          </div>
        </CardContent>
      </Card>

      <p className="text-xs leading-5 text-slate-500">
        Automated notices such as fee reminders and attendance alerts are not switched on by this
        setup screen. They need separate event-by-event templates, consent rules, delivery tracking,
        and tenant notification preferences before they can send to families.
      </p>
    </div>
  );
}
