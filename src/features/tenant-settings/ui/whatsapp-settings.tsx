import { useEffect, useState } from "react";
import { FileText, CalendarCheck, Cake, Smartphone, RefreshCw, Send } from "lucide-react";
import { graphqlClient } from "../../../shared/api/graphql-client";
import { Button } from "../../../shared/ui/button";
import { Input } from "../../../shared/ui/input";
import { useSelectedCampus } from "../model/selected-campus-provider";
import { useSelectedAcademicYear } from "../model/selected-academic-year-provider";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../../shared/ui/select";
type AlertPolicy = {
  campusId: string;
  mode: string;
  afternoonStart: string;
  graceMinutes: number;
  maxDelayMinutes: number;
  historical: boolean;
  corrections?: boolean | null;
};
type Connection = {
  attendancePolicies?: AlertPolicy[];
  policyVersion?: number;
  permitted: boolean;
  enabled: boolean;
  state: string;
  available: boolean;
  autoReceipts: boolean;
  autoAbsences: boolean;
  sender?: string;
  code?: string;
  expiresAt?: string;
  deliveries: Array<{ kind: string; recipient: string; state: string; createdAt: string }>;
};
type Preview = {
  key: string;
  person: string;
  recipient: string;
  message: string;
  ready: boolean;
  sent: boolean;
};
const options = [
  {
    kind: "RECEIPT",
    name: "Fee receipts",
    icon: FileText,
    help: "Successful payments on this date. Each message includes the student copy as a PDF.",
  },
  {
    kind: "ABSENCE",
    name: "Daily absences",
    icon: CalendarCheck,
    help: "One message per student with the sessions marked absent on this date.",
  },
  {
    kind: "BIRTHDAY",
    name: "Birthdays",
    icon: Cake,
    help: "Students and teachers with birthdays on this date.",
  },
] as const;
const statusLabels: Record<string, string> = {
  DISCONNECTED: "No phone linked",
  CONNECTED: "Connected",
  REQUESTED: "Requesting code",
  PAIRING: "Waiting for phone",
  RECONNECTING: "Reconnecting",
  FAILED: "Connection failed",
  DISCONNECTING: "Disconnecting",
};
const getLink = async () =>
  (
    await graphqlClient<{ whatsAppLink: Connection }, Record<string, never>>(
      "query WhatsAppLink { whatsAppLink { permitted enabled autoReceipts autoAbsences policyVersion attendancePolicies { campusId mode afternoonStart graceMinutes maxDelayMinutes historical corrections } available state sender code expiresAt deliveries { kind recipient state createdAt } } }",
      {},
      undefined,
      { bypassCache: true },
    )
  ).whatsAppLink;
const indiaToday = () =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kolkata" }).format(new Date());
const readable = (e: unknown) =>
  e instanceof Error ? e.message : "Could not complete this request. Please try again.";
const stamp = (d: string) =>
  new Date(d).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Kolkata",
  }) + " IST";

type AccessProps = { onAccess?: (access: Pick<Connection, "permitted" | "enabled">) => void };
export function WhatsAppSettings({ onAccess }: AccessProps) {
  const { selectedCampus } = useSelectedCampus();
  const { selectedAcademicYear } = useSelectedAcademicYear();
  if (!selectedCampus || !selectedAcademicYear)
    return <p>Select a campus and academic year to review messages.</p>;
  return (
    <Messaging
      {...(onAccess ? { onAccess } : {})}
      key={selectedCampus.id + ":" + selectedAcademicYear.id}
      campusId={selectedCampus.id}
      academicYearId={selectedAcademicYear.id}
    />
  );
}

function Messaging({
  campusId,
  academicYearId,
  onAccess,
}: AccessProps & { campusId: string; academicYearId: string }) {
  const [link, setLink] = useState<Connection>();
  const [phone, setPhone] = useState("+91 ");
  const [kind, setKind] = useState<(typeof options)[number]["kind"]>("RECEIPT");
  const [day, setDay] = useState(indiaToday);
  const [search, setSearch] = useState("");
  const [rows, setRows] = useState<Preview[]>();
  const [selected, setSelected] = useState<string[]>([]);
  const [review, setReview] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState("");
  const [revision, reload] = useState(0);
  useEffect(() => {
    let live = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const read = async () => {
      try {
        const info = await getLink();
        if (!live) return;
        onAccess?.({ permitted: info.permitted, enabled: info.enabled });
        setLink(info);
        if (
          info.available &&
          ["REQUESTED", "PAIRING", "RECONNECTING", "DISCONNECTING"].includes(info.state)
        )
          timer = setTimeout(() => void read(), 4500);
      } catch (e) {
        if (live) {
          setLink(undefined);
          setError(readable(e));
        }
      }
    };
    void read();
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [revision, onAccess]);
  const refresh = () => {
    setError("");
    reload((n) => n + 1);
  };
  const clear = () => {
    setRows(undefined);
    setSelected([]);
    setReview("");
    setNotice("");
    setError("");
  };
  const input = {
    campusId,
    academicYearId,
    day,
    kind,
    ...(kind === "RECEIPT" && search.trim() ? { search: search.trim() } : {}),
  };
  const connected = link?.available && link.state === "CONNECTED";
  async function run(action: string, fn: () => Promise<void>) {
    if (busy) return;
    setBusy(action);
    setError("");
    setNotice("");
    try {
      await fn();
    } catch (e) {
      setError(readable(e));
    } finally {
      setBusy("");
    }
  }
  const pair = () =>
    run("pair", async () => {
      await graphqlClient<{ connectWhatsApp: boolean }, { phone: string }>(
        "mutation Pair($phone:String!){ connectWhatsApp(phone:$phone) }",
        { phone: phone.trim() },
      );
      setPhone("+91 ");
      refresh();
    });
  const disconnect = () =>
    run("disconnect", async () => {
      await graphqlClient<{ disconnectWhatsApp: boolean }, Record<string, never>>(
        "mutation Unlink { disconnectWhatsApp }",
        {},
      );
      setLink(undefined);
      setReview("");
      refresh();
    });
  const preview = () =>
    run("preview", async () => {
      setRows(undefined);
      setSelected([]);
      setReview("");
      const result = await graphqlClient<{ whatsAppPreview: Preview[] }, { input: typeof input }>(
        "query Preview($input:WhatsAppSelection!){whatsAppPreview(input:$input){key person recipient message ready sent}}",
        { input },
        undefined,
        { bypassCache: true },
      );
      setRows(result.whatsAppPreview);
    });
  const send = (row: Preview) =>
    run("send", async () => {
      if (!connected || !row.ready || row.sent || review !== row.key) return;
      await graphqlClient<{ queueWhatsApp: boolean }, { input: typeof input; key: string }>(
        "mutation Queue($input:WhatsAppSelection!,$key:ID!){queueWhatsApp(input:$input,key:$key)}",
        { input, key: row.key },
      );
      setRows((old) => old?.map((item) => (item.key === row.key ? { ...item, sent: true } : item)));
      setSelected((keys) => keys.filter((key) => key !== row.key));
      setReview("");
      setNotice("Queued for sending. Refresh recent activity to check the outcome.");
      refresh();
    });
  const eligible = rows?.filter((row) => row.ready && !row.sent) ?? [];
  const chosen = eligible.filter((r) => selected.includes(r.key));
  const sendSelected = () =>
    run("batch", async () => {
      if (!connected || review !== "batch" || !chosen.length || chosen.length > 100) return;
      const keys = chosen.map((row) => row.key);
      const response = await graphqlClient<
        { queueWhatsAppBatch: number },
        { input: typeof input; keys: string[] }
      >(
        "mutation ScheduleMessages($input:WhatsAppSelection!,$keys:[ID!]!){queueWhatsAppBatch(input:$input,keys:$keys)}",
        { input, keys },
      );
      setRows((current) =>
        current?.map((row) => (keys.includes(row.key) ? { ...row, sent: true } : row)),
      );
      setNotice(
        response.queueWhatsAppBatch + " scheduled. Refresh recent activity to see progress.",
      );
      setSelected([]);
      setReview("");
      refresh();
    });
  const toggle = (enabled: boolean) =>
    run("module", async () => {
      await graphqlClient<{ setWhatsAppEnabled: boolean }, { enabled: boolean }>(
        "mutation SetWhatsAppEnabled($enabled:Boolean!){setWhatsAppEnabled(enabled:$enabled)}",
        { enabled },
      );
      clear();
      setLink(undefined);
      setPhone("+91 ");
      refresh();
    });
  if (link && !link.permitted) return null;
  const canPair = link && ["DISCONNECTED", "FAILED"].includes(link.state);
  return (
    <div className="space-y-5 text-sm">
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-white p-4 sm:p-5">
        <div>
          <h3 className="font-bold">WhatsApp messaging</h3>
          <p className="mt-1 text-slate-600">
            Allow tenant administrators to review and send messages across campuses.
          </p>
        </div>
        {link ? (
          <Button
            variant={link.enabled ? "outline" : "default"}
            disabled={!!busy}
            onClick={() => (link.enabled ? setReview("disable") : void toggle(true))}
          >
            {link.enabled ? "Disable WhatsApp" : "Enable WhatsApp"}
          </Button>
        ) : error ? (
          <Button variant="outline" onClick={refresh}>
            Retry
          </Button>
        ) : (
          <span role="status">Checking settings...</span>
        )}
        {review === "disable" && (
          <div className="flex w-full flex-wrap items-center gap-3 rounded-lg bg-amber-50 p-3 text-amber-950">
            <p>Disable for all campuses? This disconnects the phone and cancels queued messages.</p>
            <Button size="sm" disabled={!!busy} onClick={() => void toggle(false)}>
              Confirm disable
            </Button>
            <Button size="sm" variant="outline" disabled={!!busy} onClick={() => setReview("")}>
              Cancel
            </Button>
          </div>
        )}
      </section>
      {error && (
        <p role="alert" className="rounded-lg bg-red-50 p-3 text-red-800">
          {error}
        </p>
      )}
      {link?.enabled && (
        <>
          <section className="space-y-3 rounded-xl border bg-white p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="flex items-center gap-2 font-bold">
                <Smartphone size={18} /> Institution phone
              </h3>
              <Button variant="outline" size="sm" disabled={!!busy} onClick={refresh}>
                <RefreshCw size={14} />
                Refresh
              </Button>
            </div>
            <p role="status" className={connected ? "text-emerald-700" : "text-slate-600"}>
              {link
                ? (statusLabels[link.state] ?? link.state)
                : error
                  ? "Connection unavailable"
                  : "Checking connection..."}{" "}
              {link?.sender}
            </p>
            {link && !link.available && (
              <p className="rounded-lg bg-amber-50 p-3 text-amber-900">
                The connector is offline. You can still review messages.
              </p>
            )}
            {canPair ? (
              <form
                className="space-y-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  void pair();
                }}
              >
                <p className="text-slate-600">
                  This development connector uses unofficial linked-device access. Use a dedicated
                  number. WhatsApp may restrict the account.
                </p>
                <div className="flex flex-wrap items-end gap-3">
                  <label className="grid gap-1 font-medium">
                    Number with country code
                    <Input
                      value={phone}
                      type="tel"
                      autoComplete="off"
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+91 98765 43210"
                      required
                    />
                  </label>
                  <Button
                    type="submit"
                    disabled={
                      !link.available ||
                      !!busy ||
                      !/^\+?[1-9]\d{7,14}$/.test(phone.replace(/[ ()-]/g, ""))
                    }
                  >
                    {busy === "pair" ? "Requesting..." : "Get pairing code"}
                  </Button>
                </div>
              </form>
            ) : (
              link && (
                <>
                  {link.code && link.expiresAt && Date.parse(link.expiresAt) > Date.now() && (
                    <div className="rounded-lg bg-slate-50 p-4">
                      <p>
                        On your phone, open WhatsApp, then Linked devices. Choose Link a device and
                        select Link with phone number instead.
                      </p>
                      <strong className="my-2 block font-mono text-2xl tracking-widest">
                        {link.code}
                      </strong>
                      Expires {stamp(link.expiresAt)}
                    </div>
                  )}
                  {link.state !== "DISCONNECTING" &&
                    (review === "unlink" ? (
                      <div className="flex flex-wrap items-center gap-3">
                        <span>Disconnect this institution phone and cancel queued messages?</span>
                        <Button disabled={!!busy} onClick={disconnect}>
                          Confirm disconnect
                        </Button>
                        <Button variant="outline" onClick={() => setReview("")}>
                          Cancel
                        </Button>
                      </div>
                    ) : (
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={!!busy}
                        onClick={() => setReview("unlink")}
                      >
                        Disconnect
                      </Button>
                    ))}
                </>
              )
            )}
          </section>
          <AttendancePolicyEditor
            key={campusId + "-" + link.policyVersion}
            campusId={campusId}
            link={link}
            onSaved={refresh}
          />
          <ParentNotifications
            key={String(!!link.autoReceipts) + String(!!link.autoAbsences)}
            link={link}
            disabled={!!busy || link.state === "DISCONNECTING"}
            onSaved={(receipts, absences) => {
              setLink({ ...link, autoReceipts: receipts, autoAbsences: absences });
              setReview("");
              refresh();
            }}
          />
          <section className="space-y-4 rounded-xl border bg-white p-4 sm:p-5">
            <h3 className="font-bold">Review and send manually</h3>
            <div className="flex flex-wrap gap-2">
              {options.map(({ kind: k, name, icon: Icon }) => (
                <Button
                  key={k}
                  disabled={!!busy}
                  aria-pressed={kind === k}
                  variant={kind === k ? "default" : "outline"}
                  onClick={() => {
                    clear();
                    setKind(k);
                  }}
                >
                  <Icon size={16} />
                  {name}
                </Button>
              ))}
            </div>
            <p className="text-slate-600">{options.find((o) => o.kind === kind)?.help}</p>
            <form
              className="flex flex-wrap items-end gap-3"
              onSubmit={(e) => {
                e.preventDefault();
                void preview();
              }}
            >
              <label className="grid gap-1 font-medium">
                Date
                <Input
                  type="date"
                  required
                  value={day}
                  disabled={!!busy}
                  onChange={(e) => {
                    clear();
                    setDay(e.target.value);
                  }}
                />
              </label>
              {kind === "RECEIPT" && (
                <label className="grid gap-1 font-medium">
                  Receipt or student
                  <Input
                    value={search}
                    disabled={!!busy}
                    placeholder="All receipts"
                    onChange={(e) => {
                      clear();
                      setSearch(e.target.value);
                    }}
                  />
                </label>
              )}
              <Button disabled={!!busy || !day} type="submit">
                {busy === "preview" ? "Loading..." : "Preview messages"}
              </Button>
            </form>
            {notice && (
              <p role="status" className="text-emerald-800">
                {notice}
              </p>
            )}
            {rows && (
              <p role="status" className="text-slate-600">
                {rows.length
                  ? rows.length +
                    (rows.length === 1 ? " message for review" : " messages for review") +
                    (rows.length >= 100 ? " (first 100)" : "")
                  : "No matching records for this date."}
              </p>
            )}
            {connected && eligible.length > 1 && (
              <section className="space-y-3 rounded-lg border bg-slate-50 p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <label className="flex cursor-pointer items-center gap-2 font-semibold">
                    <input
                      className="size-4 accent-brand-600"
                      type="checkbox"
                      disabled={!!busy || review === "batch"}
                      checked={chosen.length === Math.min(100, eligible.length)}
                      onChange={(e) => {
                        setReview("");
                        setSelected(
                          e.target.checked ? eligible.slice(0, 100).map((r) => r.key) : [],
                        );
                      }}
                    />
                    {eligible.length > 100
                      ? "Select first 100 eligible messages"
                      : "Select all eligible messages"}
                  </label>
                  {review !== "batch" && (
                    <Button disabled={!chosen.length || !!busy} onClick={() => setReview("batch")}>
                      Review selected ({chosen.length})
                    </Button>
                  )}
                </div>
                <p className="text-xs text-slate-600">
                  Messages are released one at a time, about 12 seconds apart. Maximum 100 per
                  batch.
                </p>
                {review === "batch" && (
                  <div className="space-y-3">
                    <h4 className="font-bold">
                      Review {chosen.length} selected {chosen.length === 1 ? "message" : "messages"}
                    </h4>
                    <ul className="max-h-56 divide-y overflow-auto rounded-lg border bg-white p-3">
                      {chosen.map((item) => (
                        <li key={item.key} className="py-2">
                          <strong>{item.person}</strong> {item.recipient}
                          <p>{item.message}</p>
                        </li>
                      ))}
                    </ul>
                    <p>
                      Confirm that every selected recipient has agreed to receive these messages.
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <Button disabled={!!busy} onClick={() => void sendSelected()}>
                        {busy === "batch" ? "Scheduling..." : "Confirm and schedule"}
                      </Button>
                      <Button disabled={!!busy} variant="outline" onClick={() => setReview("")}>
                        Cancel
                      </Button>
                    </div>
                  </div>
                )}
              </section>
            )}
            {rows?.map((row) => (
              <article
                key={row.key}
                className="grid gap-3 rounded-lg border p-4 sm:grid-cols-[1fr_auto]"
              >
                <div className="min-w-0 space-y-1 break-words">
                  {connected && eligible.length > 1 && row.ready && !row.sent && (
                    <input
                      type="checkbox"
                      disabled={
                        !!busy ||
                        review === "batch" ||
                        (!selected.includes(row.key) && chosen.length >= 100)
                      }
                      aria-label={"Select message for " + row.person}
                      className="mr-2 size-4 align-middle accent-brand-600"
                      checked={selected.includes(row.key)}
                      onChange={(e) => {
                        setReview("");
                        setSelected(
                          e.target.checked
                            ? [...selected, row.key]
                            : selected.filter((k) => k !== row.key),
                        );
                      }}
                    />
                  )}
                  <strong>{row.person}</strong> {row.recipient}
                  <p className="text-slate-600">{row.message}</p>
                </div>
                <div className="self-center">
                  {row.sent ? (
                    "Already submitted"
                  ) : !row.ready ? (
                    kind === "BIRTHDAY" ? (
                      "Valid phone required"
                    ) : (
                      "Parent phone required"
                    )
                  ) : !connected ? (
                    "Link phone to send"
                  ) : chosen.length ? (
                    selected.includes(row.key) ? (
                      "Selected"
                    ) : (
                      ""
                    )
                  ) : review === row.key ? (
                    <div className="grid max-w-64 gap-2">
                      <span>Confirm the recipient has agreed to receive this message.</span>
                      <Button disabled={!!busy} onClick={() => void send(row)}>
                        Confirm and send
                      </Button>
                      <Button variant="outline" disabled={!!busy} onClick={() => setReview("")}>
                        Cancel
                      </Button>
                    </div>
                  ) : (
                    <Button variant="outline" disabled={!!busy} onClick={() => setReview(row.key)}>
                      <Send size={14} />
                      Review and send
                    </Button>
                  )}
                </div>
              </article>
            ))}
          </section>
          {!!link?.deliveries.length && (
            <section className="rounded-xl border bg-white p-5">
              <h3 className="mb-3 font-bold">Recent activity</h3>
              {link.deliveries.map((d, i) => (
                <div className="flex flex-wrap justify-between gap-2 border-t py-2" key={i}>
                  <span>
                    {options.find((o) => o.kind === d.kind)?.name} {d.recipient}
                  </span>
                  <span>
                    {stamp(d.createdAt)} &middot; {d.state.toLowerCase()}
                  </span>
                </div>
              ))}
            </section>
          )}
        </>
      )}
    </div>
  );
}

const parentOptions = [
  {
    id: "receipts",
    title: "Payment receipts",
    detail: "Send the receipt PDF for every full or partial payment made at the office or online.",
  },
  {
    id: "absences",
    title: "Absence alerts",
    detail:
      "Follow each campus’s attendance alert policy for submitted attendance. Drafts are skipped.",
  },
] as const;

function ParentNotifications({
  link,
  disabled,
  onSaved,
}: {
  link: Connection;
  disabled: boolean;
  onSaved: (receipts: boolean, absences: boolean) => void;
}) {
  const [values, setValues] = useState({
    receipts: !!link.autoReceipts,
    absences: !!link.autoAbsences,
  });
  const [consent, setConsent] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const changed =
    values.receipts !== !!link.autoReceipts || values.absences !== !!link.autoAbsences;
  const needsConsent =
    (values.receipts && !link.autoReceipts) || (values.absences && !link.autoAbsences);
  const connected = link.available && link.state === "CONNECTED";
  const locked = disabled || saving;
  const save = async () => {
    if (locked || !changed || (needsConsent && !consent)) return;
    setSaving(true);
    setError("");
    try {
      const response = await graphqlClient<{ setWhatsAppAutomation: boolean }, typeof values>(
        "mutation SaveParentMessages($receipts:Boolean!,$absences:Boolean!){setWhatsAppAutomation(receipts:$receipts,absences:$absences)}",
        values,
      );
      if (!response.setWhatsAppAutomation)
        throw new Error("Could not save notification settings. Try again.");
      onSaved(values.receipts, values.absences);
    } catch (e) {
      setError(readable(e));
    } finally {
      setSaving(false);
    }
  };
  return (
    <section
      aria-labelledby="auto-heading"
      className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5"
    >
      <h3 id="auto-heading" className="font-bold">
        Automatic parent messages
      </h3>
      <p className="mt-1 text-slate-600">
        All campuses &middot; Only the registered parent or guardian number is used.
      </p>
      <div className="mt-3 divide-y divide-slate-200 border-y border-slate-200">
        {parentOptions.map(({ id, title, detail }) => (
          <label key={id} className="flex cursor-pointer items-center justify-between gap-4 py-3">
            <span className="min-w-0">
              <span className="block font-semibold">{title}</span>
              <span className="mt-1 block text-sm text-slate-600" id={"detail-" + id}>
                {detail}
              </span>
            </span>
            <input
              type="checkbox"
              role="switch"
              aria-label={title}
              aria-describedby={"detail-" + id}
              className="peer sr-only"
              disabled={locked}
              checked={values[id]}
              onChange={() => {
                setValues({ ...values, [id]: !values[id] });
                setConsent(false);
                setError("");
              }}
            />
            <span
              aria-hidden="true"
              className="relative h-6 w-11 shrink-0 rounded-full bg-slate-300 transition-colors after:absolute after:left-1 after:top-1 after:size-4 after:rounded-full after:bg-white after:shadow-sm after:transition-transform peer-checked:bg-brand-600 peer-checked:after:translate-x-5 peer-focus-visible:ring-2 peer-focus-visible:ring-brand-600 peer-focus-visible:ring-offset-2 peer-disabled:opacity-50 motion-reduce:transition-none motion-reduce:after:transition-none"
            />
          </label>
        ))}
      </div>
      {needsConsent && (
        <label className="mt-4 flex items-start gap-2 text-slate-700">
          <input
            type="checkbox"
            className="mt-0.5 size-4 shrink-0 accent-brand-600"
            checked={consent}
            disabled={locked}
            onChange={(e) => setConsent(e.target.checked)}
          />
          Parents have agreed to receive these WhatsApp messages.
        </label>
      )}
      {error && (
        <p role="alert" className="mt-3 text-red-700">
          {error}
        </p>
      )}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p role="status" className="min-w-0 flex-1 basis-48 text-sm text-slate-600">
          {changed
            ? "Unsaved changes"
            : !link.autoReceipts && !link.autoAbsences
              ? "Automatic messages are off."
              : connected
                ? "Saved. New records will trigger messages."
                : "Saved. Link the institution phone and keep the connector online to send messages."}
        </p>
        <Button
          type="button"
          size="sm"
          aria-busy={saving}
          disabled={locked || !changed || (needsConsent && !consent)}
          onClick={() => void save()}
        >
          {saving ? "Saving..." : "Save preferences"}
        </Button>
      </div>
    </section>
  );
}

const optionsByMode = [
  ["OFF", "No automatic absence alerts"],
  ["FIRST", "First absence each day"],
  ["SESSION", "First absence each morning and afternoon"],
  ["PERIOD", "Every missed period"],
] as const;

function AttendancePolicyEditor({
  campusId,
  link,
  onSaved,
}: {
  campusId: string;
  link: Connection;
  onSaved: () => void;
}) {
  const policies = link.attendancePolicies ?? [];
  const base = policies.find((p) => !p.campusId) ?? {
    campusId: "",
    mode: "FIRST",
    afternoonStart: "",
    graceMinutes: 0,
    maxDelayMinutes: 60,
    historical: false,
    corrections: false,
  };
  const override = policies.find((p) => p.campusId === campusId);
  const [target, setTarget] = useState(override ? "campus" : "default");
  const [draft, setDraft] = useState(override ?? base);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const save = async (inherit: boolean) => {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const args = {
        attendancePolicy: { ...draft, campusId: target === "campus" ? campusId : "" },
        policyVersion: link.policyVersion ?? 0,
        inherit,
        receipts: link.autoReceipts,
        absences: link.autoAbsences,
      };
      const result = await graphqlClient<{ setWhatsAppAutomation: boolean }, typeof args>(
        "mutation UpdateAttendancePolicy($attendancePolicy:AttendanceAlertPolicyInput!,$policyVersion:Int!,$inherit:Boolean!,$receipts:Boolean!,$absences:Boolean!){setWhatsAppAutomation(receipts:$receipts,absences:$absences,attendancePolicy:$attendancePolicy,policyVersion:$policyVersion,inherit:$inherit)}",
        args,
      );
      if (!result.setWhatsAppAutomation) throw new Error("Could not save this policy.");
      onSaved();
    } catch (e) {
      setError(readable(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <form
      className="space-y-4 rounded-xl border bg-white p-4 sm:p-5"
      onSubmit={(e) => {
        e.preventDefault();
        void save(false);
      }}
    >
      <div>
        <h3 className="font-bold">Attendance notification settings</h3>
        <p className="mt-1 text-slate-600">
          {override
            ? "This campus has its own policy."
            : "This campus follows the institution default."}{" "}
          {link.autoAbsences ? "" : "Automatic absence alerts are off."}
        </p>
      </div>
      <fieldset disabled={busy} className="grid gap-4 md:grid-cols-2">
        <div>
          <span className="mb-1 block font-medium">Applies to</span>
          <Select
            disabled={busy}
            value={target}
            onValueChange={(v) => {
              setTarget(v);
              setDraft(v === "default" ? base : (override ?? base));
              setError("");
            }}
          >
            <SelectTrigger aria-label="Applies to">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="default">Institution default</SelectItem>
              <SelectItem value="campus">Selected campus only</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div>
          <span className="mb-1 block font-medium">Absence alerts</span>
          <Select
            disabled={busy}
            value={draft.mode}
            onValueChange={(mode) => setDraft({ ...draft, mode })}
          >
            <SelectTrigger aria-label="Absence alert frequency">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {optionsByMode.map(([key, name]) => (
                <SelectItem key={key} value={key}>
                  {name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {draft.mode === "SESSION" && (
          <label>
            First afternoon period starts at (IST)
            <Input
              type="time"
              required
              value={draft.afternoonStart}
              onChange={(e) => setDraft({ ...draft, afternoonStart: e.target.value })}
            />
          </label>
        )}
        {draft.mode !== "OFF" && (
          <>
            <label>
              Correction window (0–20 minutes)
              <Input
                required
                type="text"
                inputMode="numeric"
                pattern="[0-9]+"
                value={Number.isNaN(draft.graceMinutes) ? "" : draft.graceMinutes}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    graceMinutes: e.target.value === "" ? NaN : Number(e.target.value),
                  })
                }
              />
            </label>
            <label>
              Allow entry after class ends (0–1440 minutes)
              <Input
                required
                type="text"
                inputMode="numeric"
                pattern="[0-9]+"
                value={Number.isNaN(draft.maxDelayMinutes) ? "" : draft.maxDelayMinutes}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    maxDelayMinutes: e.target.value === "" ? NaN : Number(e.target.value),
                  })
                }
              />
            </label>
            <label className="flex items-center gap-2 md:col-span-2">
              <input
                className="size-4 accent-blue-700"
                type="checkbox"
                checked={draft.historical}
                onChange={(e) => setDraft({ ...draft, historical: e.target.checked })}
              />
              Send later entries as delayed updates, including previous days
            </label>
            <label className="flex items-center gap-2 md:col-span-2">
              <input
                type="checkbox"
                className="size-4 accent-blue-700"
                checked={!!draft.corrections}
                onChange={(e) => setDraft({ ...draft, corrections: e.target.checked })}
              />
              Notify the same guardian when an absence already sent is corrected to present
            </label>
          </>
        )}
      </fieldset>
      <p className="text-xs text-slate-600">
        A missed class does not imply a campus exit. A zero-minute window releases eligible alerts
        immediately. Saving a policy does not enable automatic messaging.
      </p>
      {error && (
        <p role="alert" className="text-red-700">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button disabled={busy} type="submit">
          {busy ? "Saving…" : "Save attendance policy"}
        </Button>
        {target === "campus" && override && (
          <Button disabled={busy} type="button" variant="outline" onClick={() => void save(true)}>
            Use institution default
          </Button>
        )}
      </div>
    </form>
  );
}
