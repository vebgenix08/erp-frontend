import { AlertTriangle, Ban, Building2, Eye, Pencil, Plus, RotateCcw, Search } from "lucide-react";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  createTenantCampus,
  deactivateTenantCampus,
  listTenantCampuses,
  reactivateTenantCampus,
  updateTenantCampus,
} from "../api/tenants.api";
import type { Campus, CampusInput } from "../../tenant-settings/model/settings.types";
import { Badge } from "../../../shared/ui/badge";
import { Button } from "../../../shared/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "../../../shared/ui/card";
import { Input } from "../../../shared/ui/input";
import { Label } from "../../../shared/ui/label";
import { Modal } from "../../../shared/ui/modal";
import { EmptyState, LoadingState } from "../../../shared/ui/page-state";
import { Spinner } from "../../../shared/ui/spinner";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../../../shared/ui/table";

const emptyCampus: CampusInput = { name: "" };

export function TenantCampusPanel({ tenantId }: { tenantId: string }) {
  const [campuses, setCampuses] = useState<Campus[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | Campus["status"]>("ACTIVE");
  const [formOpen, setFormOpen] = useState(false);
  const [viewing, setViewing] = useState<Campus | null>(null);
  const [editing, setEditing] = useState<Campus | null>(null);
  const [removing, setRemoving] = useState<Campus | null>(null);
  const [form, setForm] = useState<CampusInput>(emptyCampus);
  const [busy, setBusy] = useState(false);
  const [removeError, setRemoveError] = useState("");

  useEffect(() => {
    let current = true;
    setLoading(true);
    setError("");
    void listTenantCampuses(tenantId)
      .then((records) => {
        if (current) setCampuses(records);
      })
      .catch((value) => {
        if (current)
          setError(
            value instanceof Error ? value.message : "Unable to load this tenant’s campuses",
          );
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => {
      current = false;
    };
  }, [tenantId]);

  const visibleCampuses = useMemo(() => {
    const query = search.trim().toLowerCase();
    return campuses.filter((campus) => {
      if (statusFilter !== "ALL" && campus.status !== statusFilter) return false;
      return (
        !query ||
        [campus.name, campus.code, campus.address, campus.contactEmail, campus.contactPhone].some(
          (value) => value?.toLowerCase().includes(query),
        )
      );
    });
  }, [campuses, search, statusFilter]);

  const activeCount = campuses.filter((campus) => campus.status === "ACTIVE").length;

  function startCreate() {
    setEditing(null);
    setForm({ ...emptyCampus });
    setError("");
    setFormOpen(true);
  }

  function startEdit(campus: Campus) {
    setEditing(campus);
    setForm({
      name: campus.name,
      address: campus.address ?? "",
      contactEmail: campus.contactEmail ?? "",
      contactPhone: campus.contactPhone ?? "",
    });
    setError("");
    setFormOpen(true);
  }

  async function saveCampus(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const payload: CampusInput = {
      name: form.name.trim(),
      ...(form.address?.trim() ? { address: form.address.trim() } : {}),
      ...(form.contactEmail?.trim() ? { contactEmail: form.contactEmail.trim() } : {}),
      ...(form.contactPhone?.trim() ? { contactPhone: form.contactPhone.trim() } : {}),
    };
    setBusy(true);
    setError("");
    try {
      const saved = editing
        ? await updateTenantCampus(tenantId, editing.id, payload)
        : await createTenantCampus(tenantId, payload);
      setCampuses((current) =>
        (editing
          ? current.map((campus) => (campus.id === saved.id ? saved : campus))
          : [...current, saved]
        ).sort((left, right) => left.name.localeCompare(right.name)),
      );
      setFormOpen(false);
      setEditing(null);
    } catch (value) {
      setError(value instanceof Error ? value.message : "Unable to save campus details");
    } finally {
      setBusy(false);
    }
  }

  function requestCampusRemoval(campus: Campus) {
    if (campus.status !== "ACTIVE" || activeCount <= 1) return;
    setRemoveError("");
    setRemoving(campus);
  }

  async function confirmCampusRemoval() {
    if (!removing || removing.status !== "ACTIVE" || activeCount <= 1) return;
    const campus = removing;
    setBusy(true);
    setError("");
    setRemoveError("");
    try {
      const updated = await deactivateTenantCampus(tenantId, campus.id);
      setCampuses((current) => current.map((item) => (item.id === updated.id ? updated : item)));
      setRemoving(null);
    } catch (value) {
      setRemoveError(value instanceof Error ? value.message : "Unable to deactivate campus");
    } finally {
      setBusy(false);
    }
  }

  async function restoreCampus(campus: Campus) {
    setBusy(true);
    setError("");
    try {
      const updated = await reactivateTenantCampus(tenantId, campus.id);
      setCampuses((current) => current.map((item) => (item.id === updated.id ? updated : item)));
    } catch (value) {
      setError(value instanceof Error ? value.message : "Unable to restore campus");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
        <div>
          <CardTitle>Campuses</CardTitle>
          <p className="mt-1 text-sm text-slate-500">
            {activeCount} active · {campuses.length} total. Campus codes are assigned automatically.
          </p>
        </div>
        <Button onClick={startCreate}>
          <Plus aria-hidden="true" size={16} /> Add campus
        </Button>
      </CardHeader>
      <CardContent className="space-y-4">
        {error ? (
          <div
            role="alert"
            className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700"
          >
            {error}
          </div>
        ) : null}
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-[220px] flex-1">
            <Search
              aria-hidden="true"
              size={16}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <Input
              aria-label="Search tenant campuses"
              className="pl-9"
              placeholder="Search campuses"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
          <select
            aria-label="Filter campus status"
            className="h-9 rounded-md border border-slate-200 bg-white px-3 text-sm"
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value as typeof statusFilter)}
          >
            <option value="ALL">All campuses</option>
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
          </select>
        </div>

        {loading ? (
          <LoadingState label="Loading tenant campuses" />
        ) : visibleCampuses.length ? (
          <div className="overflow-hidden rounded-lg border border-slate-200">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Campus</TableHead>
                  <TableHead>Contact details</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {visibleCampuses.map((campus) => (
                  <TableRow key={campus.id}>
                    <TableCell>
                      <div className="flex items-start gap-3">
                        <span className="mt-0.5 rounded-lg bg-slate-100 p-2 text-slate-600">
                          <Building2 aria-hidden="true" size={16} />
                        </span>
                        <div className="min-w-0">
                          <button
                            type="button"
                            className="text-left font-semibold text-slate-900 hover:text-blue-700"
                            onClick={() => setViewing(campus)}
                          >
                            {campus.name}
                          </button>
                          <p className="text-xs text-slate-500">{campus.code}</p>
                          {campus.address ? (
                            <p className="mt-1 max-w-sm truncate text-xs text-slate-500">
                              {campus.address}
                            </p>
                          ) : null}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <p>{campus.contactEmail || "—"}</p>
                      <p className="text-xs text-slate-500">{campus.contactPhone || "—"}</p>
                    </TableCell>
                    <TableCell>
                      <Badge variant={campus.status === "ACTIVE" ? "success" : "secondary"}>
                        {campus.status}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          aria-label={`View ${campus.name}`}
                          title="View campus details"
                          onClick={() => setViewing(campus)}
                        >
                          <Eye aria-hidden="true" size={15} />
                        </Button>
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          aria-label={`Edit ${campus.name}`}
                          title="Edit campus"
                          disabled={busy}
                          onClick={() => startEdit(campus)}
                        >
                          <Pencil aria-hidden="true" size={15} />
                        </Button>
                        {campus.status === "ACTIVE" ? (
                          <Button
                            size="icon-sm"
                            variant="ghost"
                            aria-label={`Deactivate ${campus.name}`}
                            title={
                              activeCount <= 1
                                ? "The last active campus cannot be deactivated"
                                : "Deactivate campus"
                            }
                            disabled={busy || activeCount <= 1}
                            onClick={() => requestCampusRemoval(campus)}
                          >
                            <Ban aria-hidden="true" size={15} />
                          </Button>
                        ) : (
                          <Button
                            size="icon-sm"
                            variant="ghost"
                            aria-label={`Restore ${campus.name}`}
                            title="Restore campus"
                            disabled={busy}
                            onClick={() => void restoreCampus(campus)}
                          >
                            <RotateCcw aria-hidden="true" size={15} />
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
            title={campuses.length ? "No matching campuses" : "No campuses yet"}
            description={
              campuses.length
                ? "Change the search or status filter to see campuses."
                : "Create the first campus for this institution."
            }
          />
        )}
      </CardContent>

      <Modal
        open={formOpen}
        title={editing ? "Edit campus" : "Create campus"}
        description={
          editing
            ? `Update ${editing.code}. Its campus code remains unchanged.`
            : "Campus code will be generated automatically. Add contact details now or later."
        }
        onClose={() => setFormOpen(false)}
      >
        <form className="space-y-4" onSubmit={(event) => void saveCampus(event)}>
          <div className="space-y-1.5">
            <Label htmlFor="platform-campus-name">Campus name</Label>
            <Input
              id="platform-campus-name"
              required
              value={form.name}
              onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="platform-campus-email">Contact email</Label>
              <Input
                id="platform-campus-email"
                type="email"
                value={form.contactEmail ?? ""}
                onChange={(event) =>
                  setForm((current) => ({ ...current, contactEmail: event.target.value }))
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="platform-campus-phone">Contact phone</Label>
              <Input
                id="platform-campus-phone"
                value={form.contactPhone ?? ""}
                onChange={(event) =>
                  setForm((current) => ({ ...current, contactPhone: event.target.value }))
                }
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="platform-campus-address">Address</Label>
            <textarea
              id="platform-campus-address"
              rows={3}
              className="flex w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-accent-600"
              value={form.address ?? ""}
              onChange={(event) =>
                setForm((current) => ({ ...current, address: event.target.value }))
              }
            />
          </div>
          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <Button type="button" variant="outline" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? <Spinner className="h-4 w-4" /> : null}
              {busy ? "Saving…" : editing ? "Save changes" : "Create campus"}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(viewing)}
        title={viewing?.name ?? "Campus details"}
        description={viewing ? `Campus ${viewing.code}` : ""}
        onClose={() => setViewing(null)}
      >
        {viewing ? (
          <dl className="grid gap-4 sm:grid-cols-2">
            <Detail label="Campus code" value={viewing.code} />
            <Detail label="Status" value={viewing.status} />
            <Detail label="Contact email" value={viewing.contactEmail} />
            <Detail label="Contact phone" value={viewing.contactPhone} />
            <div className="sm:col-span-2">
              <Detail label="Address" value={viewing.address} />
            </div>
            <Detail label="Created" value={formatDate(viewing.createdAt)} />
            <Detail label="Last updated" value={formatDate(viewing.updatedAt)} />
            <p className="sm:col-span-2 rounded-lg bg-slate-50 p-3 text-xs text-slate-600">
              Removing a campus deactivates it so its linked academic and finance history remains
              available. Inactive campuses can be restored.
            </p>
          </dl>
        ) : null}
      </Modal>

      <Modal
        open={Boolean(removing)}
        title="Deactivate campus?"
        description={
          removing
            ? `${removing.name} (${removing.code}) will be deactivated and hidden from active campus lists.`
            : "Confirm campus deactivation."
        }
        onClose={() => {
          if (!busy) setRemoving(null);
        }}
      >
        <div className="space-y-4">
          <div
            role="note"
            className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950"
          >
            <AlertTriangle
              aria-hidden="true"
              className="mt-0.5 shrink-0 text-amber-700"
              size={18}
            />
            <div>
              <p className="font-semibold">Campus history will be kept</p>
              <p className="mt-1 text-xs leading-5 text-amber-900">
                Linked academic and finance records will remain available. This campus becomes
                inactive and can be restored later.
              </p>
            </div>
          </div>
          {removeError ? (
            <div
              role="alert"
              className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700"
            >
              {removeError}
            </div>
          ) : null}
          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => setRemoving(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={busy}
              onClick={() => void confirmCampusRemoval()}
            >
              {busy ? <Spinner className="h-4 w-4" /> : <Ban aria-hidden="true" size={15} />}
              {busy ? "Deactivating…" : "Deactivate campus"}
            </Button>
          </div>
        </div>
      </Modal>
    </Card>
  );
}

function Detail({ label, value }: { label: string; value: string | undefined }) {
  return (
    <div className="space-y-1">
      <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</dt>
      <dd className="break-words text-sm font-medium text-slate-900">{value || "Not provided"}</dd>
    </div>
  );
}

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Not available" : date.toLocaleDateString("en-IN");
}
