import { PracticeQuestions } from "./practice-questions";
import { PracticeLessons } from "./practice-lessons";
import { useLocation, useNavigate } from "react-router-dom";
import { ChoiceSelect } from "../../../shared/ui/choice-select";
import { Archive, Edit3, LockKeyhole, Plus, Send } from "lucide-react";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import {
  listTeacherCoursework,
  saveTeacherCoursework,
  schedulePractice,
  setTeacherCourseworkStatus,
} from "../api/teacher-engagement.api";
import type { Coursework, CourseworkStatus } from "../model/teacher-engagement.types";
import { listTeacherResources } from "../../teacher-content/api/teacher-content.api";
import type { TeachingResource } from "../../teacher-content/model/teacher-content.types";
import {
  assignmentLabel,
  formatDate,
  localDate,
  textareaClass,
} from "../../teacher-content/model/teacher-content.utils";
import {
  ContentFilters,
  ContentPagination,
  Field,
} from "../../teacher-content/ui/teacher-content-primitives";
import { Badge } from "../../../shared/ui/badge";
import { Button } from "../../../shared/ui/button";
import { Input } from "../../../shared/ui/input";
import { Modal } from "../../../shared/ui/modal";
import { EmptyState, ErrorState, LoadingState } from "../../../shared/ui/page-state";
import { useTeacherWorkspace } from "../../teacher-workspace/model/teacher-workspace-context";
import {
  WorkspacePageHeader,
  WorkspaceSurface,
} from "../../teacher-workspace/ui/teacher-workspace-primitives";

interface Form {
  id?: string;
  expectedVersion?: number;
  subjectOfferingId: string;
  title: string;
  instructions: string;
  assignedDate: string;
  submissionDate: string;
  resourceIds: string[];
}
const empty = (offering = ""): Form => ({
  subjectOfferingId: offering,
  title: "",
  instructions: "",
  assignedDate: localDate(),
  submissionDate: "",
  resourceIds: [],
});

export function TeacherCourseworkPage() {
  const { workspace, workspaceLoading, workspaceError, operatingContext } = useTeacherWorkspace();
  const assignments = useMemo(
    () =>
      workspace?.assignments.filter(
        (item) => !operatingContext.campusId || item.campusId === operatingContext.campusId,
      ) ?? [],
    [operatingContext.campusId, workspace],
  );
  const [items, setItems] = useState<Coursework[]>([]);
  const [resources, setResources] = useState<TeachingResource[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [status, setStatus] = useState<"ALL" | CourseworkStatus>("ALL");
  const [offering, setOffering] = useState("");
  const [frequency, setFrequency] = useState("ONCE");
  const [count, setCount] = useState("3");
  const [requestId, setRequestId] = useState("");
  const [notice, setNotice] = useState("");
  function beginDraft() {
    setFrequency("ONCE");
    setCount("3");
    setRequestId(crypto.randomUUID());
    setNotice("");
    setOpen(true);
  }
  const [form, setForm] = useState<Form>(() => empty());
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    if (!workspace) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const result = await listTeacherCoursework({
        academicYearId: workspace.academicYear.id,
        ...(offering ? { subjectOfferingId: offering } : {}),
        ...(status !== "ALL" ? { status } : {}),
        page,
        pageSize: 10,
      });
      setItems(result.items);
      setTotal(result.total);
      setTotalPages(result.totalPages);
    } catch (value) {
      setError(value instanceof Error ? value.message : "Unable to load coursework");
    } finally {
      setLoading(false);
    }
  }, [offering, page, status, workspace]);
  useEffect(() => {
    void load();
  }, [load]);
  const loadResources = useCallback(
    async (subjectOfferingId: string) => {
      if (!workspace || !subjectOfferingId) {
        setResources([]);
        return;
      }
      try {
        setResources(
          (
            await listTeacherResources({
              academicYearId: workspace.academicYear.id,
              subjectOfferingId,
              status: "ACTIVE",
              page: 1,
              pageSize: 100,
            })
          ).items,
        );
      } catch {
        setResources([]);
      }
    },
    [workspace],
  );
  const { state, pathname } = useLocation();
  const navigate = useNavigate();
  useEffect(() => {
    const lesson = state?.lesson;
    if (!lesson || !workspace || workspaceLoading) return;
    void navigate(pathname, { replace: true, state: null });
    if (
      lesson.year !== workspace.academicYear.id ||
      !assignments.some((a) => a.subjectOfferingId === lesson.offering) ||
      typeof lesson.topic !== "string" ||
      typeof lesson.homework !== "string"
    ) {
      setError("Choose a recorded lesson in your current class and year.");
      return;
    }
    setForm({
      ...empty(lesson.offering),
      title: ("Practice · " + lesson.topic).slice(0, 180),
      instructions: lesson.homework,
    });
    void loadResources(lesson.offering);
    beginDraft();
  }, [assignments, loadResources, navigate, pathname, state, workspace, workspaceLoading]);
  function create() {
    setError(null);
    const id = offering || assignments[0]?.subjectOfferingId || "";
    setForm(empty(id));
    void loadResources(id);
    beginDraft();
  }
  function edit(item: Coursework) {
    setError(null);
    setForm({
      id: item.id,
      expectedVersion: item.version,
      subjectOfferingId: item.subjectOfferingId,
      title: item.title,
      instructions: item.instructions,
      assignedDate: item.assignedDate,
      submissionDate: item.submissionDate ?? "",
      resourceIds: item.resourceIds,
    });
    void loadResources(item.subjectOfferingId);
    beginDraft();
  }
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!workspace) return;
    setBusy(true);
    setError(null);
    try {
      const input = {
        ...(form.id ? { id: form.id } : {}),
        ...(form.expectedVersion ? { expectedVersion: form.expectedVersion } : {}),
        academicYearId: workspace.academicYear.id,
        subjectOfferingId: form.subjectOfferingId,
        title: form.title.trim(),
        instructions: form.instructions.trim(),
        assignedDate: form.assignedDate,
        ...(form.submissionDate ? { submissionDate: form.submissionDate } : {}),
        resourceIds: form.resourceIds,
      };
      if (!form.id && frequency !== "ONCE") {
        const drafts = await schedulePractice({
          coursework: input,
          count: Number(count),
          frequency,
          requestId,
        });
        setNotice(drafts.length + " drafts saved. Review and publish each assignment separately.");
      } else {
        await saveTeacherCoursework(input);
        setNotice("Draft saved. Review it before publishing.");
      }
      setOpen(false);
      if (page !== 1 || status !== "DRAFT" || offering !== form.subjectOfferingId) {
        setPage(1);
        setOffering(form.subjectOfferingId);
        setStatus("DRAFT");
      } else await load();
    } catch (value) {
      setError(value instanceof Error ? value.message : "Unable to save coursework");
    } finally {
      setBusy(false);
    }
  }
  async function transition(item: Coursework, target: "PUBLISHED" | "CLOSED" | "ARCHIVED") {
    setBusy(true);
    setError(null);
    try {
      setNotice("");
      await setTeacherCourseworkStatus({
        id: item.id,
        expectedVersion: item.version,
        status: target,
      });
      await load();
    } catch (value) {
      setError(value instanceof Error ? value.message : "Unable to update coursework");
    } finally {
      setBusy(false);
    }
  }
  if (workspaceLoading && !workspace) return <LoadingState label="Loading coursework" />;
  if (workspaceError) return <ErrorState message={workspaceError} />;
  if (!workspace)
    return (
      <ErrorState message="The authenticated user is not linked to an active teaching employee." />
    );
  return (
    <div className="mx-auto w-full max-w-[1600px] space-y-5 p-4 sm:p-5 lg:p-6">
      <WorkspacePageHeader
        title="Coursework"
        description="Prepare, publish and close student work for classes and subjects you are assigned to teach."
        actions={
          <Button onClick={create} disabled={!assignments.length}>
            <Plus />
            New coursework
          </Button>
        }
      />
      {notice && !open && (
        <p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">
          {notice}
        </p>
      )}
      {error && !open ? (
        <div
          role="alert"
          className="rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700"
        >
          {error}
        </div>
      ) : null}
      <WorkspaceSurface>
        <ContentFilters
          assignments={assignments}
          assignmentId={offering}
          status={status}
          statuses={[
            { value: "ALL", label: "All statuses" },
            { value: "DRAFT", label: "Draft" },
            { value: "PUBLISHED", label: "Published" },
            { value: "CLOSED", label: "Closed" },
            { value: "ARCHIVED", label: "Archived" },
          ]}
          onAssignment={(value) => {
            setOffering(value);
            setPage(1);
          }}
          onStatus={(value) => {
            setStatus(value as typeof status);
            setPage(1);
          }}
        />
        {loading ? (
          <LoadingState label="Loading coursework" />
        ) : items.length ? (
          <div className="divide-y divide-slate-100">
            {items.map((item) => (
              <article key={item.id} className="p-4 sm:p-5">
                <div className="flex flex-col gap-3 lg:flex-row lg:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge
                        variant={
                          item.status === "PUBLISHED"
                            ? "blue"
                            : item.status === "CLOSED"
                              ? "success"
                              : item.status === "ARCHIVED"
                                ? "secondary"
                                : "warning"
                        }
                      >
                        {item.status}
                      </Badge>
                      <span className="text-xs font-semibold text-slate-500">
                        Assigned {formatDate(item.assignedDate)}
                        {item.submissionDate
                          ? ` · Submit by ${formatDate(item.submissionDate)}`
                          : ""}
                      </span>
                    </div>
                    <h2 className="mt-2 text-base font-bold text-slate-950">{item.title}</h2>
                    <p className="mt-1 text-xs font-semibold text-blue-700">
                      {[item.className, item.sectionName, item.subjectName]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                    <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-slate-700">
                      {item.instructions}
                    </p>
                    {item.resourceIds.length ? (
                      <p className="mt-2 text-xs font-semibold text-slate-500">
                        {item.resourceIds.length} linked resource
                        {item.resourceIds.length === 1 ? "" : "s"}
                      </p>
                    ) : null}
                  </div>
                  <div className="flex shrink-0 gap-1">
                    {item.status === "DRAFT" ? (
                      <Button
                        size="icon-sm"
                        variant="ghost"
                        title="Edit draft"
                        onClick={() => edit(item)}
                      >
                        <Edit3 />
                      </Button>
                    ) : null}
                    {item.status === "DRAFT" ? (
                      <Button
                        size="icon-sm"
                        variant="ghost"
                        title="Publish"
                        disabled={busy}
                        onClick={() => void transition(item, "PUBLISHED")}
                      >
                        <Send />
                      </Button>
                    ) : null}
                    {item.status === "PUBLISHED" ? (
                      <Button
                        size="icon-sm"
                        variant="ghost"
                        title="Close submissions"
                        disabled={busy}
                        onClick={() => void transition(item, "CLOSED")}
                      >
                        <LockKeyhole />
                      </Button>
                    ) : null}
                    {item.status !== "ARCHIVED" ? (
                      <Button
                        size="icon-sm"
                        variant="ghost"
                        title="Archive"
                        disabled={busy}
                        onClick={() => void transition(item, "ARCHIVED")}
                      >
                        <Archive />
                      </Button>
                    ) : null}
                  </div>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <EmptyState
            title="No coursework in this view"
            description={
              assignments.length
                ? "Create a draft for an assigned class and publish it when ready."
                : "An active teaching assignment is required before coursework can be created."
            }
          />
        )}
        <ContentPagination
          noun="coursework item"
          page={page}
          totalPages={totalPages}
          total={total}
          loading={loading}
          onPage={setPage}
        />
      </WorkspaceSurface>
      <Modal
        open={open}
        title={form.id ? "Edit coursework" : "New coursework"}
        description="Published coursework becomes visible to students in the assigned group."
        className="sm:max-w-3xl"
        onClose={() => {
          if (!busy) setOpen(false);
        }}
      >
        <form onSubmit={(event) => void submit(event)} className="space-y-4">
          {error && (
            <div
              role="alert"
              className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800"
            >
              {error}
            </div>
          )}
          <Field label="Assigned class and subject" htmlFor="coursework-assignment">
            <ChoiceSelect
              id="coursework-assignment"
              required
              disabled={Boolean(form.id)}
              placeholder="Select an assignment"
              value={form.subjectOfferingId}
              options={assignments.map((item) => ({
                value: item.subjectOfferingId,
                label: assignmentLabel(item),
              }))}
              onValueChange={(value) => {
                setForm((current) => ({ ...current, subjectOfferingId: value, resourceIds: [] }));
                void loadResources(value);
              }}
            />
          </Field>
          {!form.id && (
            <div className="rounded-xl bg-brand-50 p-3 text-sm text-slate-700">
              <strong>Practice schedule</strong>
              <p className="mb-2 mt-1 text-xs leading-5">
                Check the instructions before publishing. Saving creates a draft. Practice does not
                change examination marks.
              </p>
              <div className="flex flex-wrap gap-2">
                {[
                  { title: "Same day", days: 0 },
                  { title: "One week", days: 7 },
                  { title: "30 days", days: 30 },
                ].map((period) => (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    key={period.days}
                    disabled={!form.assignedDate}
                    onClick={() =>
                      setForm((current) => {
                        const due = new Date(current.assignedDate + "T00:00:00Z");
                        due.setUTCDate(due.getUTCDate() + period.days);
                        return { ...current, submissionDate: due.toISOString().slice(0, 10) };
                      })
                    }
                  >
                    {period.title}
                  </Button>
                ))}
              </div>
            </div>
          )}
          <Field label="Title" htmlFor="coursework-title">
            <Input
              id="coursework-title"
              required
              maxLength={180}
              value={form.title}
              onChange={(event) =>
                setForm((current) => ({ ...current, title: event.target.value }))
              }
            />
          </Field>
          {!form.id && form.subjectOfferingId && workspace && (
            <PracticeLessons
              key={form.subjectOfferingId}
              year={workspace.academicYear.id}
              offering={form.subjectOfferingId}
              remaining={5000 - form.instructions.length}
              onAppend={(note) =>
                setForm((current) => ({
                  ...current,
                  instructions: [current.instructions, note].filter(Boolean).join("\n\n"),
                }))
              }
            />
          )}
          {workspace && form.subjectOfferingId && (
            <PracticeQuestions
              key={workspace.academicYear.id + form.subjectOfferingId}
              year={workspace.academicYear.id}
              offering={form.subjectOfferingId}
              remaining={5000 - form.instructions.length}
              onAppend={(text) =>
                setForm((current) => ({
                  ...current,
                  instructions: [current.instructions, text].filter(Boolean).join("\n\n"),
                }))
              }
            />
          )}
          <Field label="Instructions" htmlFor="coursework-instructions">
            <textarea
              id="coursework-instructions"
              required
              rows={7}
              maxLength={5000}
              className={textareaClass}
              value={form.instructions}
              onChange={(event) =>
                setForm((current) => ({ ...current, instructions: event.target.value }))
              }
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Assigned date" htmlFor="coursework-assigned">
              <Input
                id="coursework-assigned"
                required
                type="date"
                value={form.assignedDate}
                onChange={(event) =>
                  setForm((current) => ({ ...current, assignedDate: event.target.value }))
                }
              />
            </Field>
            <Field label="Submission date (optional)" htmlFor="coursework-submit">
              <Input
                id="coursework-submit"
                type="date"
                value={form.submissionDate}
                onChange={(event) =>
                  setForm((current) => ({ ...current, submissionDate: event.target.value }))
                }
              />
            </Field>
          </div>
          {!form.id && (
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Repeat practice" htmlFor="practice-frequency">
                <ChoiceSelect
                  id="practice-frequency"
                  value={frequency}
                  options={[
                    { value: "ONCE", label: "Once" },
                    { value: "DAILY", label: "Daily" },
                    { value: "WEEKLY", label: "Weekly" },
                    { value: "MONTHLY", label: "Monthly" },
                  ]}
                  onValueChange={setFrequency}
                />
              </Field>
              {frequency !== "ONCE" && (
                <>
                  <Field label="Number of drafts" htmlFor="practice-count">
                    <ChoiceSelect
                      id="practice-count"
                      value={count}
                      onValueChange={setCount}
                      options={Array.from({ length: 11 }, (_, i) => ({
                        label: String(i + 2),
                        value: String(i + 2),
                      }))}
                    />
                  </Field>
                  <p className="text-xs leading-5 text-slate-600 sm:col-span-2">
                    The first draft starts on the assigned date. Each draft keeps the same
                    submission window. Review each one before publishing. Students see published
                    work from its assigned date.
                  </p>
                </>
              )}
            </div>
          )}
          <div className="rounded-md border border-slate-200">
            <div className="border-b px-3 py-2 text-xs font-bold">Teaching resources</div>
            <div className="max-h-40 overflow-y-auto p-2">
              {resources.length ? (
                resources.map((resource) => (
                  <label
                    key={resource.id}
                    className="flex min-h-9 items-center gap-2 rounded px-2 text-xs font-semibold hover:bg-slate-50"
                  >
                    <input
                      type="checkbox"
                      checked={form.resourceIds.includes(resource.id)}
                      onChange={() =>
                        setForm((current) => ({
                          ...current,
                          resourceIds: current.resourceIds.includes(resource.id)
                            ? current.resourceIds.filter((id) => id !== resource.id)
                            : [...current.resourceIds, resource.id],
                        }))
                      }
                    />
                    {resource.title}
                  </label>
                ))
              ) : (
                <p className="p-3 text-xs text-slate-500">
                  No active resources exist for this assignment.
                </p>
              )}
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={busy}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy}>
              {busy
                ? "Saving..."
                : frequency === "ONCE"
                  ? "Save draft"
                  : "Save " + count + " drafts"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
