import { Ban, Building2, Eye, Pencil, Plus, RotateCcw, Search, Trash2 } from "lucide-react";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { EmptyState, LoadingState } from "../../../shared/ui/page-state";
import { Modal } from "../../../shared/ui/modal";
import {
  createCampusSetup,
  createCampusAcademicUnit,
  deactivateCampus,
  listCampuses,
  listCampusAcademicUnits,
  reactivateCampus,
  updateCampus,
  updateCampusAcademicUnit,
} from "../api/settings.api";
import type {
  AcademicUnitType,
  Campus,
  CampusAcademicUnit,
  CampusAcademicUnitInput,
  CampusAcademicUnitUpdateInput,
  CampusInput,
} from "../model/settings.types";
import { useSelectedCampus } from "../model/selected-campus-provider";
import { Button } from "../../../shared/ui/button";
import { Input } from "../../../shared/ui/input";
import { Label } from "../../../shared/ui/label";
import {
  ModernSelect,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../../shared/ui/select";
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

const emptyForm: CampusInput = {
  name: "",
  address: "",
  contactEmail: "",
  contactPhone: "",
};
const unitDefaults: Record<AcademicUnitType, CampusAcademicUnitInput> = {
  SCHOOL: { type: "SCHOOL", name: "School", curriculumOrAffiliationId: "CBSE" },
  PU: { type: "PU", name: "PU College", curriculumOrAffiliationId: "KARNATAKA_PUE" },
  DEGREE: {
    type: "DEGREE",
    name: "Degree College",
    curriculumOrAffiliationId: "BENGALURU_UNIVERSITY",
  },
  DIPLOMA: {
    type: "DIPLOMA",
    name: "Diploma College",
    curriculumOrAffiliationId: "STATE_TECHNICAL_BOARD",
  },
  OTHER: {
    type: "OTHER",
    name: "Other Academic Unit",
    curriculumOrAffiliationId: "INDEPENDENT",
  },
};

const academicUnitLabels: Record<AcademicUnitType, string> = {
  SCHOOL: "school board",
  PU: "PU unit",
  DEGREE: "degree unit",
  DIPLOMA: "diploma unit",
  OTHER: "other unit",
};

const academicUnitNameLabels: Record<AcademicUnitType, string> = {
  SCHOOL: "School name",
  PU: "PU unit name",
  DEGREE: "Degree unit name",
  DIPLOMA: "Diploma unit name",
  OTHER: "Academic unit name",
};
const academicUnitTypeNames: Record<AcademicUnitType, string> = {
  SCHOOL: "School",
  PU: "PU college",
  DEGREE: "Degree college",
  DIPLOMA: "Diploma college",
  OTHER: "Other academic unit",
};
const affiliationOptions: Record<AcademicUnitType, { label: string; value: string }[]> = {
  SCHOOL: [
    { label: "CBSE", value: "CBSE" },
    { label: "State Board", value: "STATE_BOARD" },
    { label: "ICSE", value: "ICSE" },
  ],
  PU: [{ label: "Karnataka Pre-University Education", value: "KARNATAKA_PUE" }],
  DEGREE: [
    { label: "Bengaluru University", value: "BENGALURU_UNIVERSITY" },
    { label: "Autonomous", value: "AUTONOMOUS" },
  ],
  DIPLOMA: [
    { label: "State Technical Board", value: "STATE_TECHNICAL_BOARD" },
    { label: "Autonomous", value: "AUTONOMOUS" },
  ],
  OTHER: [
    { label: "Independent", value: "INDEPENDENT" },
    { label: "Other affiliation", value: "OTHER" },
  ],
};

export function CampusesManagement() {
  const { refreshCampuses } = useSelectedCampus();
  const [items, setItems] = useState<Campus[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState<CampusInput>(emptyForm);
  const [editing, setEditing] = useState<Campus | null>(null);
  const [viewing, setViewing] = useState<Campus | null>(null);
  const [deactivationTarget, setDeactivationTarget] = useState<Campus | null>(null);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<"ALL" | Campus["status"]>("ACTIVE");
  const [units, setUnits] = useState<CampusAcademicUnit[]>([]);
  const [unitDrafts, setUnitDrafts] = useState<CampusAcademicUnitInput[]>([
    { ...unitDefaults.SCHOOL },
  ]);
  const [unitEdits, setUnitEdits] = useState<Record<string, CampusAcademicUnitUpdateInput>>({});

  const load = () => {
    setLoading(true);
    setError(null);
    Promise.all([listCampuses(), listCampusAcademicUnits()])
      .then(([campuses, academicUnits]) => {
        setItems(campuses);
        setUnits(academicUnits);
      })
      .catch((value) =>
        setError(value instanceof Error ? value.message : "Unable to load campuses"),
      )
      .finally(() => setLoading(false));
  };
  useEffect(load, []);

  const visibleItems = useMemo(
    () =>
      items.filter((item) => {
        if (status !== "ALL" && item.status !== status) return false;
        const query = search.trim().toLowerCase();
        return (
          !query ||
          [item.name, item.address, item.contactEmail, item.contactPhone].some((value) =>
            value?.toLowerCase().includes(query),
          )
        );
      }),
    [items, search, status],
  );

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    let campusProfileSaved = false;
    let academicUnitSaveStarted = false;
    try {
      if (!editing && unitDrafts.length === 0) throw new Error("Select at least one academic unit");
      const campusInput: CampusInput = {
        name: form.name.trim(),
        ...(form.address?.trim() ? { address: form.address.trim() } : {}),
        ...(form.contactEmail?.trim() ? { contactEmail: form.contactEmail.trim() } : {}),
        ...(form.contactPhone?.trim() ? { contactPhone: form.contactPhone.trim() } : {}),
      };
      const setup = editing
        ? null
        : await createCampusSetup({ ...campusInput, academicUnits: unitDrafts });
      const saved = editing ? await updateCampus(editing.id, campusInput) : setup!.campus;
      if (editing) {
        campusProfileSaved = true;
        setItems((current) => current.map((item) => (item.id === saved.id ? saved : item)));
        await refreshCampuses();
        academicUnitSaveStarted = true;
        for (const unit of units.filter(
          (item) => item.campusId === editing.id && item.status === "ACTIVE",
        )) {
          const draft = unitEdits[unit.id];
          if (!draft) continue;
          const changes: CampusAcademicUnitUpdateInput = {};
          const name = draft.name?.trim();
          const affiliation = draft.curriculumOrAffiliationId?.trim();
          const affiliationName = draft.affiliationName?.trim() ?? "";
          const affiliationNumber = draft.affiliationNumber?.trim() ?? "";
          if (name && name !== unit.name) changes.name = name;
          if (affiliation && affiliation !== unit.curriculumOrAffiliationId)
            changes.curriculumOrAffiliationId = affiliation;
          if (affiliationName !== (unit.affiliationName ?? ""))
            changes.affiliationName = affiliationName;
          if (affiliationNumber !== (unit.affiliationNumber ?? ""))
            changes.affiliationNumber = affiliationNumber;
          if (Object.keys(changes).length === 0) continue;
          const updated = await updateCampusAcademicUnit(unit.id, changes);
          setUnits((current) => current.map((item) => (item.id === updated.id ? updated : item)));
        }
      }
      if (setup) setUnits((current) => [...current, ...setup.academicUnits]);
      if (editing && unitDrafts.length) {
        for (const draft of [...unitDrafts]) {
          const created = await createCampusAcademicUnit(editing.id, draft);
          setUnits((current) => [...current, created]);
          setUnitDrafts((current) => {
            const index = current.findIndex((item) => item === draft);
            return index < 0 ? current : current.filter((_, itemIndex) => itemIndex !== index);
          });
        }
      }
      setItems((current) =>
        (editing
          ? current.map((item) => (item.id === saved.id ? saved : item))
          : [...current, saved]
        ).sort((left, right) => left.name.localeCompare(right.name)),
      );
      setOpen(false);
      setEditing(null);
      setForm(emptyForm);
      setUnitDrafts([{ ...unitDefaults.SCHOOL }]);
      setUnitEdits({});
      await refreshCampuses();
    } catch (value) {
      const message = value instanceof Error ? value.message : "Unable to save campus changes";
      setError(
        editing && campusProfileSaved && academicUnitSaveStarted
          ? `Campus details were saved, but an academic-unit change failed: ${message}`
          : editing && campusProfileSaved
            ? `Campus details were saved, but the campus list could not be refreshed: ${message}`
            : editing
              ? message
              : value instanceof Error
                ? value.message
                : "Unable to create campus",
      );
    } finally {
      setBusy(false);
    }
  }

  function startCreate() {
    setError(null);
    setEditing(null);
    setForm(emptyForm);
    setUnitDrafts([{ ...unitDefaults.SCHOOL }]);
    setUnitEdits({});
    setOpen(true);
  }

  function startEdit(item: Campus) {
    setError(null);
    setEditing(item);
    setForm({
      name: item.name,
      address: item.address ?? "",
      contactEmail: item.contactEmail ?? "",
      contactPhone: item.contactPhone ?? "",
    });
    setUnitDrafts([]);
    setUnitEdits(
      Object.fromEntries(
        units
          .filter((unit) => unit.campusId === item.id && unit.status === "ACTIVE")
          .map((unit) => [
            unit.id,
            {
              name: unit.name,
              curriculumOrAffiliationId: unit.curriculumOrAffiliationId,
              affiliationName: unit.affiliationName ?? "",
              affiliationNumber: unit.affiliationNumber ?? "",
            },
          ]),
      ),
    );
    setOpen(true);
  }

  async function changeStatus(item: Campus): Promise<boolean> {
    setBusy(true);
    setError(null);
    try {
      const updated =
        item.status === "ACTIVE"
          ? await deactivateCampus(item.id)
          : await reactivateCampus(item.id);
      setItems((current) => current.map((campus) => (campus.id === updated.id ? updated : campus)));
      await refreshCampuses();
      return true;
    } catch (value) {
      setError(value instanceof Error ? value.message : "Unable to change campus status");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function confirmDeactivation() {
    if (!deactivationTarget) return;
    if (await changeStatus(deactivationTarget)) setDeactivationTarget(null);
  }

  if (loading) return <LoadingState label="Loading campuses" />;

  return (
    <section className="space-y-5">
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-slate-900">Campuses</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Manage school and college locations. Campus references are generated and remain stable.
          </p>
        </div>
        <Button size="sm" variant="brand" onClick={startCreate} className="h-8 text-xs font-bold">
          <Plus size={14} /> Add campus
        </Button>
      </header>

      {error && !deactivationTarget && (
        <div
          role="alert"
          className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 font-medium"
        >
          {error}
        </div>
      )}

      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search
            size={14}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
          />
          <Input
            aria-label="Search campuses"
            placeholder="Search campus, location, email, or phone"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 h-8 text-xs"
          />
        </div>
        <ModernSelect
          aria-label="Campus status"
          value={status}
          onValueChange={(val) => setStatus(val as typeof status)}
          className="w-[130px]"
          options={[
            { label: "All statuses", value: "ALL" },
            { label: "Active", value: "ACTIVE" },
            { label: "Inactive", value: "INACTIVE" },
          ]}
        />
        <span className="text-xs text-slate-500 font-medium">
          {visibleItems.length} campus{visibleItems.length === 1 ? "" : "es"}
        </span>
      </div>

      {/* Table */}
      {visibleItems.length ? (
        <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Campus</TableHead>
                <TableHead>Academic units</TableHead>
                <TableHead>Contact</TableHead>
                <TableHead>Status</TableHead>
                <TableHead aria-label="Actions" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {visibleItems.map((item) => (
                <TableRow key={item.id}>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-teal-100 text-teal-600">
                        <Building2 size={16} />
                      </span>
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-900 truncate">{item.name}</p>
                        <p className="text-xs text-slate-500 truncate">
                          {item.address || "Location not added"}
                        </p>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="text-slate-600">
                    <div className="flex flex-wrap gap-1">
                      {units
                        .filter((unit) => unit.campusId === item.id && unit.status === "ACTIVE")
                        .map((unit) => (
                          <Badge key={unit.id} variant="secondary">
                            {unit.name} ·{" "}
                            {affiliationOptions[unit.type].find(
                              (option) => option.value === unit.curriculumOrAffiliationId,
                            )?.label ?? unit.curriculumOrAffiliationId.replaceAll("_", " ")}
                          </Badge>
                        ))}
                      {!units.some(
                        (unit) => unit.campusId === item.id && unit.status === "ACTIVE",
                      ) && (
                        <span className="text-xs text-amber-700">
                          Academic units not configured
                        </span>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <p className="text-sm text-slate-700">{item.contactPhone || "No phone"}</p>
                    <p className="text-xs text-slate-500">{item.contactEmail || "No email"}</p>
                  </TableCell>
                  <TableCell>
                    <Badge variant={item.status === "ACTIVE" ? "success" : "secondary"}>
                      {item.status}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        title="View campus details"
                        aria-label={`View ${item.name}`}
                        onClick={() => setViewing(item)}
                      >
                        <Eye size={14} />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        title="Edit campus"
                        aria-label={`Edit ${item.name}`}
                        onClick={() => startEdit(item)}
                      >
                        <Pencil size={14} />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        title={item.status === "ACTIVE" ? "Deactivate campus" : "Reactivate campus"}
                        aria-label={`${item.status === "ACTIVE" ? "Deactivate" : "Reactivate"} ${item.name}`}
                        disabled={busy}
                        onClick={() => {
                          if (item.status === "ACTIVE") {
                            setError(null);
                            setDeactivationTarget(item);
                          } else {
                            void changeStatus(item);
                          }
                        }}
                      >
                        {item.status === "ACTIVE" ? <Ban size={14} /> : <RotateCcw size={14} />}
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : (
        <EmptyState
          title="No campuses found"
          description={
            items.length
              ? "Change the filters to see matching campuses."
              : "Add the first campus to continue tenant setup."
          }
        />
      )}

      <Modal
        open={Boolean(viewing)}
        title="Campus details"
        {...(viewing ? { description: `${viewing.code} · ${viewing.status}` } : {})}
        onClose={() => setViewing(null)}
      >
        {viewing && (
          <div className="space-y-5">
            <section className="grid gap-4 rounded-lg border border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-2">
              <div>
                <p className="text-xs font-medium text-slate-500">Campus name</p>
                <p className="mt-1 text-sm font-semibold text-slate-900">{viewing.name}</p>
              </div>
              <div>
                <p className="text-xs font-medium text-slate-500">Campus reference</p>
                <p className="mt-1 text-sm font-semibold text-slate-900">{viewing.code}</p>
              </div>
              <div>
                <p className="text-xs font-medium text-slate-500">Location</p>
                <p className="mt-1 text-sm text-slate-800">{viewing.address || "Not added"}</p>
              </div>
              <div>
                <p className="text-xs font-medium text-slate-500">Contact</p>
                <div className="mt-1 space-y-0.5 text-sm text-slate-800">
                  <p>{viewing.contactPhone || "Phone not added"}</p>
                  <p>{viewing.contactEmail || "Email not added"}</p>
                </div>
              </div>
            </section>

            <section className="space-y-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">Academic units</h3>
                <p className="text-xs text-slate-500">
                  School, PU, degree, diploma and other education units at this campus.
                </p>
              </div>
              {units.filter((unit) => unit.campusId === viewing.id).length ? (
                <div className="space-y-2">
                  {units
                    .filter((unit) => unit.campusId === viewing.id)
                    .map((unit) => (
                      <div
                        key={unit.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-slate-200 px-3 py-2.5"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-slate-900">{unit.name}</p>
                          <p className="text-xs text-slate-500">
                            {unit.affiliationName?.trim() ||
                              affiliationOptions[unit.type].find(
                                (option) => option.value === unit.curriculumOrAffiliationId,
                              )?.label ||
                              unit.curriculumOrAffiliationId.replaceAll("_", " ")}
                          </p>
                          {unit.affiliationNumber?.trim() && (
                            <p className="text-xs text-slate-500">
                              Affiliation No. {unit.affiliationNumber.trim()}
                            </p>
                          )}
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <Badge variant="secondary">{academicUnitTypeNames[unit.type]}</Badge>
                          <Badge variant={unit.status === "ACTIVE" ? "success" : "secondary"}>
                            {unit.status}
                          </Badge>
                        </div>
                      </div>
                    ))}
                </div>
              ) : (
                <p className="rounded-md border border-dashed border-slate-300 px-3 py-4 text-sm text-slate-500">
                  No academic units are configured for this campus.
                </p>
              )}
            </section>
          </div>
        )}
      </Modal>

      <Modal
        open={Boolean(deactivationTarget)}
        title="Deactivate campus?"
        {...(deactivationTarget
          ? {
              description: `${deactivationTarget.name} will be removed from active campus selection. Its records are retained, and the campus can be reactivated later.`,
            }
          : {})}
        onClose={() => {
          if (busy) return;
          setDeactivationTarget(null);
          setError(null);
        }}
      >
        {deactivationTarget && error && (
          <div
            role="alert"
            className="mb-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
          >
            {error}
          </div>
        )}
        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={() => {
              setDeactivationTarget(null);
              setError(null);
            }}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="destructive"
            disabled={busy}
            onClick={() => void confirmDeactivation()}
          >
            {busy ? <Spinner className="h-4 w-4" /> : null}
            Deactivate campus
          </Button>
        </div>
      </Modal>

      {/* Modal */}
      <Modal
        open={open}
        title={editing ? "Edit campus" : "Add campus"}
        description={
          editing
            ? "Update the campus profile without changing its generated reference."
            : "The campus reference is assigned automatically and cannot be edited."
        }
        onClose={() => {
          if (!busy) setOpen(false);
        }}
      >
        <form onSubmit={(e) => void submit(e)} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="campus-name">Campus name</Label>
              <Input
                id="campus-name"
                required
                value={form.name}
                onChange={(e) => setForm((v) => ({ ...v, name: e.target.value }))}
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="campus-address">Address</Label>
              <Input
                id="campus-address"
                autoComplete="street-address"
                value={form.address ?? ""}
                onChange={(e) => setForm((v) => ({ ...v, address: e.target.value }))}
                placeholder="Campus address or locality"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="campus-phone">Contact phone</Label>
              <Input
                id="campus-phone"
                type="tel"
                autoComplete="tel"
                value={form.contactPhone ?? ""}
                onChange={(e) => setForm((v) => ({ ...v, contactPhone: e.target.value }))}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="campus-email">Contact email</Label>
              <Input
                id="campus-email"
                type="email"
                autoComplete="email"
                value={form.contactEmail ?? ""}
                onChange={(e) => setForm((v) => ({ ...v, contactEmail: e.target.value }))}
                placeholder="office@institution.edu"
              />
            </div>
            <fieldset className="space-y-3 sm:col-span-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <legend className="text-sm font-semibold text-slate-900">
                  {editing ? "Academic units" : "Education offered at this campus"}
                </legend>
                <div className="flex flex-wrap gap-2">
                  {(["SCHOOL", "PU", "DEGREE", "DIPLOMA", "OTHER"] as AcademicUnitType[]).map(
                    (type) => (
                      <Button
                        key={type}
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={busy}
                        onClick={() =>
                          setUnitDrafts((current) => [...current, { ...unitDefaults[type] }])
                        }
                      >
                        <Plus size={13} /> Add {academicUnitLabels[type]}
                      </Button>
                    ),
                  )}
                </div>
              </div>
              {editing && (
                <div className="space-y-3">
                  {units
                    .filter((unit) => unit.campusId === editing.id && unit.status === "ACTIVE")
                    .map((unit) => {
                      const draft = unitEdits[unit.id] ?? {
                        name: unit.name,
                        curriculumOrAffiliationId: unit.curriculumOrAffiliationId,
                        affiliationName: unit.affiliationName ?? "",
                        affiliationNumber: unit.affiliationNumber ?? "",
                      };
                      const affiliationLabel = ["DEGREE", "DIPLOMA"].includes(unit.type)
                        ? "University / affiliation"
                        : "Board / curriculum";
                      const affiliation =
                        draft.curriculumOrAffiliationId ?? unit.curriculumOrAffiliationId;
                      const options = affiliationOptions[unit.type];
                      return (
                        <div
                          key={unit.id}
                          className="grid gap-3 rounded-md border border-slate-200 bg-slate-50/60 p-3 sm:grid-cols-[1fr_1fr]"
                        >
                          <div className="space-y-1.5">
                            <Label htmlFor={`academic-unit-${unit.id}-name`}>
                              {academicUnitNameLabels[unit.type]}
                            </Label>
                            <Input
                              id={`academic-unit-${unit.id}-name`}
                              required
                              value={draft.name ?? unit.name}
                              onChange={(event) =>
                                setUnitEdits((current) => ({
                                  ...current,
                                  [unit.id]: { ...draft, name: event.target.value },
                                }))
                              }
                            />
                          </div>
                          <div className="space-y-1.5">
                            <Label htmlFor={`academic-unit-${unit.id}-affiliation`}>
                              {affiliationLabel}
                            </Label>
                            <Select
                              value={affiliation}
                              onValueChange={(value) =>
                                setUnitEdits((current) => ({
                                  ...current,
                                  [unit.id]: {
                                    ...draft,
                                    curriculumOrAffiliationId: value,
                                  },
                                }))
                              }
                            >
                              <SelectTrigger
                                id={`academic-unit-${unit.id}-affiliation`}
                                className="h-9 rounded-md text-sm"
                              >
                                <SelectValue placeholder="Select an affiliation" />
                              </SelectTrigger>
                              <SelectContent align="start">
                                {!options.some((option) => option.value === affiliation) && (
                                  <SelectItem value={affiliation}>
                                    {affiliation === "UNSPECIFIED"
                                      ? "Unspecified"
                                      : affiliation.replaceAll("_", " ")}
                                  </SelectItem>
                                )}
                                {options.map((option) => (
                                  <SelectItem key={option.value} value={option.value}>
                                    {option.label}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                          <div className="space-y-1.5">
                            <Label htmlFor={`academic-unit-${unit.id}-affiliation-name`}>
                              Affiliation name / authority
                            </Label>
                            <Input
                              id={`academic-unit-${unit.id}-affiliation-name`}
                              value={draft.affiliationName ?? ""}
                              onChange={(event) =>
                                setUnitEdits((current) => ({
                                  ...current,
                                  [unit.id]: { ...draft, affiliationName: event.target.value },
                                }))
                              }
                              placeholder="e.g. CBSE, New Delhi"
                            />
                          </div>
                          <div className="space-y-1.5">
                            <Label htmlFor={`academic-unit-${unit.id}-affiliation-number`}>
                              Affiliation number
                            </Label>
                            <Input
                              id={`academic-unit-${unit.id}-affiliation-number`}
                              value={draft.affiliationNumber ?? ""}
                              onChange={(event) =>
                                setUnitEdits((current) => ({
                                  ...current,
                                  [unit.id]: { ...draft, affiliationNumber: event.target.value },
                                }))
                              }
                              placeholder="e.g. 830123"
                            />
                          </div>
                          <p className="text-xs text-slate-500 sm:col-span-2">
                            These details appear on receipts for students in this academic unit.
                          </p>
                        </div>
                      );
                    })}
                  {!units.some(
                    (unit) => unit.campusId === editing.id && unit.status === "ACTIVE",
                  ) && (
                    <p className="text-xs text-amber-700">
                      No active academic units are configured for this campus.
                    </p>
                  )}
                </div>
              )}
              {unitDrafts.map((unit, index) => (
                <div
                  key={`${unit.type}-${index}`}
                  className="grid gap-3 rounded-md border border-slate-200 p-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_1fr_auto]"
                >
                  <div className="space-y-1.5">
                    <Label htmlFor={`academic-unit-draft-${index}-name`}>
                      {academicUnitNameLabels[unit.type]}
                    </Label>
                    <Input
                      id={`academic-unit-draft-${index}-name`}
                      value={unit.name}
                      onChange={(event) =>
                        setUnitDrafts((current) =>
                          current.map((item, itemIndex) =>
                            itemIndex === index ? { ...item, name: event.target.value } : item,
                          ),
                        )
                      }
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor={`academic-unit-draft-${index}-affiliation`}>
                      {["DEGREE", "DIPLOMA"].includes(unit.type)
                        ? "University / affiliation"
                        : "Board / curriculum"}
                    </Label>
                    <Select
                      value={unit.curriculumOrAffiliationId}
                      onValueChange={(value) =>
                        setUnitDrafts((current) =>
                          current.map((item, itemIndex) =>
                            itemIndex === index
                              ? { ...item, curriculumOrAffiliationId: value }
                              : item,
                          ),
                        )
                      }
                    >
                      <SelectTrigger
                        id={`academic-unit-draft-${index}-affiliation`}
                        className="h-9 rounded-md text-sm"
                      >
                        <SelectValue placeholder="Select an affiliation" />
                      </SelectTrigger>
                      <SelectContent align="start">
                        {affiliationOptions[unit.type].map((option) => (
                          <SelectItem key={option.value} value={option.value}>
                            {option.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor={`academic-unit-draft-${index}-affiliation-name`}>
                      Affiliation name / authority
                    </Label>
                    <Input
                      id={`academic-unit-draft-${index}-affiliation-name`}
                      value={unit.affiliationName ?? ""}
                      onChange={(event) =>
                        setUnitDrafts((current) =>
                          current.map((item, itemIndex) =>
                            itemIndex === index
                              ? { ...item, affiliationName: event.target.value }
                              : item,
                          ),
                        )
                      }
                      placeholder="e.g. CBSE, New Delhi"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor={`academic-unit-draft-${index}-affiliation-number`}>
                      Affiliation number
                    </Label>
                    <Input
                      id={`academic-unit-draft-${index}-affiliation-number`}
                      value={unit.affiliationNumber ?? ""}
                      onChange={(event) =>
                        setUnitDrafts((current) =>
                          current.map((item, itemIndex) =>
                            itemIndex === index
                              ? { ...item, affiliationNumber: event.target.value }
                              : item,
                          ),
                        )
                      }
                      placeholder="e.g. 830123"
                    />
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    className="self-end"
                    disabled={busy}
                    aria-label={`Remove ${unit.name}`}
                    onClick={() =>
                      setUnitDrafts((current) =>
                        current.filter((_, itemIndex) => itemIndex !== index),
                      )
                    }
                  >
                    <Trash2 size={14} />
                  </Button>
                </div>
              ))}
              {!editing && unitDrafts.length === 0 && (
                <p className="text-xs font-medium text-amber-700">
                  Add at least one academic unit.
                </p>
              )}
              <p className="text-xs text-slate-500">
                Classes, streams, programs and semesters are configured after the campus is saved.
              </p>
            </fieldset>
          </div>
          {error && (
            <div
              role="alert"
              aria-live="assertive"
              className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm font-medium text-red-700"
            >
              {error}
            </div>
          )}
          <Separator />
          <div className="flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={busy}
              onClick={() => setOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={busy}>
              {busy ? (
                <>
                  <Spinner className="h-3.5 w-3.5" />
                  Saving…
                </>
              ) : editing ? (
                "Save changes"
              ) : (
                "Create campus"
              )}
            </Button>
          </div>
        </form>
      </Modal>
    </section>
  );
}
