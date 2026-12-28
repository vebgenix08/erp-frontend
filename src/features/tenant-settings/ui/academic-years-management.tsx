import { CalendarCheck, CheckCircle2, LockKeyhole, Pencil, Plus, RotateCcw } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import {
  activateAcademicYear,
  closeAcademicYear,
  createAcademicYear,
  listAcademicYears,
  reopenAcademicYear,
  updateAcademicYear,
} from "../api/settings.api";
import type { AcademicYear, AcademicYearInput } from "../model/settings.types";
import { useSelectedAcademicYear } from "../model/selected-academic-year-provider";
import { Modal } from "../../../shared/ui/modal";
import { EmptyState, ErrorState, LoadingState } from "../../../shared/ui/page-state";
import { Button } from "../../../shared/ui/button";
import { Input } from "../../../shared/ui/input";
import { Label } from "../../../shared/ui/label";
import { Badge } from "../../../shared/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../../../shared/ui/table";
import { Separator } from "../../../shared/ui/separator";
import { Spinner } from "../../../shared/ui/spinner";
import { formatAppDate } from "../../../shared/lib/date-format";

type LifecycleAction = { type: "close" | "reopen"; year: AcademicYear } | null;

export function AcademicYearsManagement() {
  const { refreshAcademicYears } = useSelectedAcademicYear();
  const [items, setItems] = useState<AcademicYear[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [activationTarget, setActivationTarget] = useState<AcademicYear | null>(null);
  const [action, setAction] = useState<LifecycleAction>(null);
  const [editing, setEditing] = useState<AcademicYear | null>(null);
  const [reason, setReason] = useState("");
  const [form, setForm] = useState<AcademicYearInput>({ name: "", startDate: "", endDate: "" });
  const currentYearToClose = activationTarget
    ? items.find((item) => item.status === "ACTIVE" && item.id !== activationTarget.id)
    : undefined;

  const load = () => {
    setLoading(true);
    setError(null);
    listAcademicYears()
      .then(setItems)
      .catch((value) =>
        setError(value instanceof Error ? value.message : "Unable to load academic years"),
      )
      .finally(() => setLoading(false));
  };
  useEffect(load, []);

  async function sync() {
    const years = await listAcademicYears();
    setItems(years);
    await refreshAcademicYears();
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      if (editing) await updateAcademicYear(editing.id, form);
      else await createAcademicYear(form);
      await sync();
      setOpen(false);
      setEditing(null);
      setForm({ name: "", startDate: "", endDate: "" });
    } catch (value) {
      setError(
        value instanceof Error
          ? value.message
          : `Unable to ${editing ? "update" : "create"} academic year`,
      );
    } finally {
      setBusy(false);
    }
  }

  function startCreate() {
    setEditing(null);
    setForm({ name: "", startDate: "", endDate: "" });
    setError(null);
    setOpen(true);
  }

  function startEdit(item: AcademicYear) {
    setEditing(item);
    setForm({
      name: item.name,
      startDate: item.startDate.slice(0, 10),
      endDate: item.endDate.slice(0, 10),
    });
    setError(null);
    setOpen(true);
  }

  async function applyActivation() {
    if (!activationTarget) return;
    setBusy(true);
    setError(null);
    try {
      await activateAcademicYear(activationTarget.id);
      await sync();
      setActivationTarget(null);
    } catch (value) {
      setError(value instanceof Error ? value.message : "Unable to activate academic year");
    } finally {
      setBusy(false);
    }
  }

  async function applyLifecycle(event: FormEvent) {
    event.preventDefault();
    if (!action) return;
    setBusy(true);
    setError(null);
    try {
      if (action.type === "close") await closeAcademicYear(action.year.id, reason);
      else await reopenAcademicYear(action.year.id, reason);
      await sync();
      setAction(null);
      setReason("");
    } catch (value) {
      setError(value instanceof Error ? value.message : "Unable to change academic year lifecycle");
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <LoadingState label="Loading academic years" />;
  if (error && !items.length) return <ErrorState message={error} retry={load} />;

  return (
    <section className="space-y-5">
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-slate-900">Academic years</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Control the institution-wide operating period. Only one year can be current.
          </p>
        </div>
        <Button size="sm" variant="brand" onClick={startCreate} className="h-8 text-xs font-bold">
          <Plus size={14} /> Add academic year
        </Button>
      </header>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {/* Table */}
      {items.length ? (
        <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Academic year</TableHead>
                <TableHead>Period</TableHead>
                <TableHead>Lifecycle</TableHead>
                <TableHead>Last reason</TableHead>
                <TableHead aria-label="Actions" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((item) => (
                <TableRow key={item.id}>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-teal-100 text-teal-600">
                        <CalendarCheck size={16} />
                      </span>
                      <div>
                        <p className="font-semibold text-slate-900">{item.name}</p>
                        <p className="text-xs text-slate-500">
                          {item.status === "ACTIVE"
                            ? "Current operating year"
                            : "Historical or future period"}
                        </p>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="text-slate-600">
                    {formatAppDate(item.startDate)} – {formatAppDate(item.endDate)}
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        item.status === "ACTIVE"
                          ? "success"
                          : item.status === "CLOSED"
                            ? "secondary"
                            : "warning"
                      }
                    >
                      {item.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-slate-500 text-sm">
                    {item.lifecycleReason || "—"}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1">
                      {item.status !== "CLOSED" && (
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          title="Edit academic year"
                          aria-label={`Edit ${item.name}`}
                          disabled={busy}
                          onClick={() => startEdit(item)}
                        >
                          <Pencil size={15} />
                        </Button>
                      )}
                      {item.status === "DRAFT" && (
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          title="Activate academic year"
                          aria-label={`Activate ${item.name}`}
                          disabled={busy}
                          onClick={() => {
                            setError(null);
                            setActivationTarget(item);
                          }}
                        >
                          <CheckCircle2 size={15} />
                        </Button>
                      )}
                      {item.status === "ACTIVE" && (
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          title="Close academic year"
                          aria-label={`Close ${item.name}`}
                          disabled={busy}
                          onClick={() => {
                            setAction({ type: "close", year: item });
                            setReason("");
                          }}
                        >
                          <LockKeyhole size={15} />
                        </Button>
                      )}
                      {item.status === "CLOSED" && (
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          title="Reopen academic year"
                          aria-label={`Reopen ${item.name}`}
                          disabled={busy}
                          onClick={() => {
                            setAction({ type: "reopen", year: item });
                            setReason("");
                          }}
                        >
                          <RotateCcw size={15} />
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : (
        <EmptyState
          title="No academic years configured"
          description="Create the first academic year; it will become the current operating year."
        />
      )}

      {/* Create and edit modal */}
      <Modal
        open={open}
        title={editing ? "Edit academic year" : "Add academic year"}
        description={
          editing
            ? "Update the academic year details. The generated code follows its date range."
            : "The first year becomes current automatically. Later years begin as drafts."
        }
        onClose={() => {
          setOpen(false);
          setEditing(null);
        }}
      >
        <form onSubmit={(e) => void submit(e)} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="year-name">Name</Label>
              <Input
                id="year-name"
                required
                value={form.name}
                onChange={(e) => setForm((v) => ({ ...v, name: e.target.value }))}
                placeholder="2027-28"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="year-start">Start date</Label>
              <Input
                id="year-start"
                required
                type="date"
                disabled={editing?.status === "ACTIVE"}
                value={form.startDate}
                onChange={(e) => {
                  const startDate = e.target.value;
                  setForm((v) => {
                    if (editing || !/^\d{4}-\d{2}-\d{2}$/.test(startDate))
                      return { ...v, startDate };
                    const start = new Date(startDate + "T00:00:00Z");
                    const y = start.getUTCFullYear();
                    const endDate = new Date(
                      Date.UTC(y + 1, start.getUTCMonth(), start.getUTCDate() - 1),
                    )
                      .toISOString()
                      .slice(0, 10);
                    return {
                      ...v,
                      startDate,
                      endDate,
                      name: String(y) + "-" + String(y + 1).slice(-2),
                    };
                  });
                }}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="year-end">End date</Label>
              <Input
                id="year-end"
                required
                type="date"
                disabled={editing?.status === "ACTIVE"}
                value={form.endDate}
                onChange={(e) => setForm((v) => ({ ...v, endDate: e.target.value }))}
              />
            </div>
          </div>
          {editing?.status === "ACTIVE" && (
            <p className="text-xs text-slate-500">
              Current-year dates are locked. Close the year and reopen it as a draft to correct its
              period.
            </p>
          )}
          <Separator />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={busy}>
              {busy ? (
                <>
                  <Spinner className="h-3.5 w-3.5" /> {editing ? "Saving…" : "Creating…"}
                </>
              ) : editing ? (
                "Save changes"
              ) : (
                "Create academic year"
              )}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Activation changes the institution-wide operating year. Confirm before switching. */}
      <Modal
        open={Boolean(activationTarget)}
        title="Activate academic year"
        description={
          activationTarget
            ? currentYearToClose
              ? `This changes the operating year for every campus from ${currentYearToClose.name} to ${activationTarget.name}. The current year will close.`
              : `This sets ${activationTarget.name} as the operating year for every campus.`
            : "Confirm the institution-wide operating-year change."
        }
        onClose={() => setActivationTarget(null)}
      >
        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={busy}
            onClick={() => setActivationTarget(null)}
          >
            Cancel
          </Button>
          <Button type="button" size="sm" disabled={busy} onClick={() => void applyActivation()}>
            {busy ? (
              <>
                <Spinner className="h-3.5 w-3.5" /> Activating…
              </>
            ) : (
              `Activate ${activationTarget?.name ?? "year"}`
            )}
          </Button>
        </div>
      </Modal>

      {/* Lifecycle modal */}
      <Modal
        open={Boolean(action)}
        title={action?.type === "close" ? "Close academic year" : "Reopen academic year"}
        description={
          action?.type === "close"
            ? "Closing preserves history and stops new operations in this year."
            : "Reopening returns the year to draft for reviewed reactivation."
        }
        onClose={() => setAction(null)}
      >
        <form onSubmit={(e) => void applyLifecycle(e)} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="lifecycle-reason">Reason</Label>
            <textarea
              id="lifecycle-reason"
              required
              minLength={5}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Record the operational reason"
              rows={3}
              className="flex w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-accent-600 resize-none"
            />
          </div>
          <Separator />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setAction(null)}>
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={busy}>
              {busy ? (
                <>
                  <Spinner className="h-3.5 w-3.5" /> Saving…
                </>
              ) : action?.type === "close" ? (
                "Close academic year"
              ) : (
                "Reopen as draft"
              )}
            </Button>
          </div>
        </form>
      </Modal>
    </section>
  );
}
