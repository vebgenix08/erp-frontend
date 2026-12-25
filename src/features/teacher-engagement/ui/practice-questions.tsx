import { useEffect, useState } from "react";
import {
  listPracticeQuestions,
  savePracticeQuestion,
  type PracticeQuestion,
} from "../api/teacher-engagement.api";
import { Button } from "../../../shared/ui/button";
import { Input } from "../../../shared/ui/input";
import { ChoiceSelect } from "../../../shared/ui/choice-select";
import { textareaClass } from "../../teacher-content/model/teacher-content.utils";
const levels = { FOUNDATION: "Foundation", STANDARD: "Standard", CHALLENGE: "Challenge" };
const empty: PracticeQuestion = {
  topic: "",
  prompt: "",
  difficulty: "STANDARD",
  id: "",
  version: 0,
  status: "ACTIVE",
};
type Props = {
  year: string;
  offering: string;
  remaining: number;
  onAppend: (text: string) => void;
};

export function PracticeQuestions({ year, offering, remaining, onAppend }: Props) {
  const [open, setOpen] = useState(false),
    [rows, setRows] = useState<PracticeQuestion[]>([]),
    [selected, setSelected] = useState<PracticeQuestion[]>([]);
  const [page, setPage] = useState(1),
    [pages, setPages] = useState(1),
    [status, setStatus] = useState("ACTIVE");
  const [edit, setEdit] = useState<PracticeQuestion | null>(null),
    [busy, setBusy] = useState(false),
    [loading, setLoading] = useState(false);
  const [error, setError] = useState(""),
    [refresh, setRefresh] = useState(0);
  useEffect(() => {
    if (!open) return;
    let current = true;
    setLoading(true);
    setError("");
    setRows([]);
    void listPracticeQuestions({
      academicYearId: year,
      subjectOfferingId: offering,
      page,
      pageSize: 6,
      status,
    })
      .then((result) => {
        if (!current) return;
        setRows(result.items);
        setPages(result.totalPages);
        if (result.totalPages < page) setPage(Math.max(1, result.totalPages));
      })
      .catch(() => {
        if (current) setError("Questions could not be loaded. Please try again.");
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => {
      current = false;
    };
  }, [page, year, offering, open, status, refresh]);
  async function save(item: PracticeQuestion) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await savePracticeQuestion({
        academicYearId: year,
        subjectOfferingId: offering,
        topic: item.topic.trim(),
        prompt: item.prompt.trim(),
        difficulty: item.difficulty,
        status: item.status,
        ...(item.id ? { id: item.id, expectedVersion: item.version } : {}),
      });
      setEdit(null);
      setSelected((items) => items.filter((q) => q.id !== item.id));
      setRefresh((n) => n + 1);
      setPage(1);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save the question.");
    } finally {
      setBusy(false);
    }
  }
  const text = selected.map((q, i) => i + 1 + ". " + q.prompt).join("\n");
  const tooLong = text.length + (remaining < 5000 ? 2 : 0) > remaining;
  return (
    <details
      open={open}
      onToggle={(ev) => setOpen(ev.currentTarget.open)}
      className="rounded-xl border border-slate-200 p-3 text-sm"
    >
      <summary className="cursor-pointer font-medium text-brand-800">Question bank</summary>
      {open && (
        <div className="mt-3 space-y-3">
          <p className="text-xs leading-5 text-slate-600">
            Private to you for this class and subject. Changes here leave existing assignments
            intact.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <ChoiceSelect
              className="w-40"
              aria-label="Question status"
              disabled={busy || !!edit}
              value={status}
              options={[
                { value: "ACTIVE", label: "Available" },
                { value: "ARCHIVED", label: "Archived" },
              ]}
              onValueChange={(v) => {
                setStatus(v);
                setPage(1);
                setSelected([]);
              }}
            />
            {status === "ACTIVE" && !edit && (
              <Button type="button" variant="outline" size="sm" onClick={() => setEdit(empty)}>
                New question
              </Button>
            )}
          </div>
          {error && (
            <div role="alert" className="text-rose-700">
              {error}{" "}
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setRefresh((n) => n + 1)}
              >
                Refresh
              </Button>
            </div>
          )}
          {edit ? (
            <fieldset
              className="space-y-3 rounded-lg bg-slate-50 p-3"
              disabled={busy}
              onKeyDown={(event) => {
                if (event.key === "Enter" && event.target instanceof HTMLInputElement)
                  event.preventDefault();
              }}
            >
              <div className="grid gap-2 sm:grid-cols-2">
                <label className="space-y-1">
                  Topic
                  <Input
                    maxLength={120}
                    value={edit.topic}
                    onChange={(event) => setEdit({ ...edit, topic: event.target.value })}
                  />
                </label>
                <div>
                  <label htmlFor="question-level">Difficulty</label>
                  <ChoiceSelect
                    id="question-level"
                    value={edit.difficulty}
                    options={Object.entries(levels).map(([value, label]) => ({ value, label }))}
                    onValueChange={(value) =>
                      setEdit({ ...edit, difficulty: value as PracticeQuestion["difficulty"] })
                    }
                  />
                </div>
              </div>
              <label className="block space-y-1">
                Question
                <textarea
                  className={textareaClass}
                  maxLength={1500}
                  rows={3}
                  value={edit.prompt}
                  onChange={(event) => setEdit({ ...edit, prompt: event.target.value })}
                />
              </label>
              <div className="flex flex-wrap justify-end gap-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setEdit(null)}>
                  Cancel edit
                </Button>
                <Button
                  type="button"
                  size="sm"
                  disabled={!edit.topic.trim() || !edit.prompt.trim() || busy}
                  onClick={() => void save(edit)}
                >
                  {busy ? "Saving…" : "Save question"}
                </Button>
              </div>
            </fieldset>
          ) : loading ? (
            <p role="status">Loading questions…</p>
          ) : (
            <>
              {!rows.length && !error && (
                <p className="text-slate-500">
                  {status === "ACTIVE"
                    ? "Add your first question for this subject."
                    : "No archived questions."}
                </p>
              )}
              {rows.map((row) => (
                <div key={row.id} className="flex flex-wrap items-start gap-2 border-t pt-3">
                  <label className="flex min-w-0 flex-[1_1_14rem] items-start gap-2">
                    {status === "ACTIVE" && (
                      <input
                        type="checkbox"
                        className="mt-1 size-4 shrink-0"
                        checked={selected.some((q) => q.id === row.id)}
                        onChange={(ev) =>
                          setSelected(
                            ev.target.checked
                              ? [...selected, row]
                              : selected.filter((q) => q.id !== row.id),
                          )
                        }
                      />
                    )}
                    <span className="min-w-0 break-words">
                      <span className="block text-xs font-semibold text-brand-700">
                        {row.topic} · {levels[row.difficulty]}
                      </span>
                      {row.prompt}
                    </span>
                  </label>
                  {status === "ACTIVE" && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={busy}
                      onClick={() => setEdit(row)}
                    >
                      Edit
                    </Button>
                  )}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={busy}
                    onClick={() =>
                      void save({ ...row, status: status === "ACTIVE" ? "ARCHIVED" : "ACTIVE" })
                    }
                  >
                    {status === "ACTIVE" ? "Archive" : "Restore"}
                  </Button>
                </div>
              ))}
              {pages > 1 && (
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={page === 1}
                    onClick={() => setPage(page - 1)}
                  >
                    Previous
                  </Button>
                  {page} / {pages}
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={page >= pages}
                    onClick={() => setPage(page + 1)}
                  >
                    Next
                  </Button>
                </div>
              )}
              {tooLong && (
                <p role="alert">Select fewer questions to fit the 5,000 character limit.</p>
              )}
              {!!selected.length && (
                <Button
                  type="button"
                  disabled={busy || tooLong}
                  size="sm"
                  onClick={() => {
                    onAppend(text);
                    setSelected([]);
                    setOpen(false);
                  }}
                >
                  Add to instructions ({selected.length})
                </Button>
              )}
            </>
          )}
        </div>
      )}
    </details>
  );
}
