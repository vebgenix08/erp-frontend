import { useState, useEffect } from "react";
import { Button } from "../../../shared/ui/button";
import { listTeacherDiaryEntries } from "../../teacher-content/api/teacher-content.api";
import type { TeachingDiaryEntry } from "../../teacher-content/model/teacher-content.types";
import { formatDate } from "../../teacher-content/model/teacher-content.utils";

type Props = {
  year: string;
  offering: string;
  remaining: number;
  onAppend: (note: string) => void;
};
export function PracticeLessons({ year, offering, onAppend, remaining }: Props) {
  const [open, setOpen] = useState(false);
  const [lessons, setLessons] = useState<TeachingDiaryEntry[]>([]);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [selected, setSelected] = useState<TeachingDiaryEntry[]>([]);
  const [retry, setRetry] = useState(0);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setFailed(false);
    setLoading(true);
    void listTeacherDiaryEntries({
      academicYearId: year,
      subjectOfferingId: offering,
      status: "RECORDED",
      page,
      pageSize: 8,
    })
      .then((result) => {
        if (cancelled) return;
        setLessons(
          result.items.filter(
            (row) =>
              row.status === "RECORDED" &&
              row.academicYearId === year &&
              row.subjectOfferingId === offering,
          ),
        );
        setPages(result.totalPages);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [year, offering, page, retry, open]);
  const note = selected
    .map(
      (item, index) => index + 1 + ". " + item.topic + (item.homework ? " — " + item.homework : ""),
    )
    .join("\n");
  const overflow = note.length + (remaining < 5000 ? 2 : 0) > remaining;
  return (
    <details
      className="rounded-xl border border-slate-200 p-3 text-sm"
      open={open}
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary className="cursor-pointer font-medium text-brand-800">Use recorded lessons</summary>
      {open && (
        <div className="mt-2 space-y-2">
          <p className="text-xs leading-5 text-slate-600">
            Select one or more topics for revision. Only topics and homework are added. Review the
            wording below before you publish.
          </p>
          {loading ? (
            <p role="status">Loading lessons…</p>
          ) : failed ? (
            <div role="alert">
              Could not load lessons.{" "}
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setRetry((n) => n + 1)}
              >
                Retry
              </Button>
            </div>
          ) : !lessons.length ? (
            <p role="status" className="text-slate-600">
              No recorded lessons for this assignment.
            </p>
          ) : (
            <>
              {lessons.map((row) => (
                <label
                  key={row.id}
                  className="flex cursor-pointer items-start gap-3 rounded-lg bg-slate-50 p-2 hover:bg-brand-50"
                >
                  <input
                    type="checkbox"
                    className="mt-1"
                    checked={selected.some((s) => s.id === row.id)}
                    onChange={(ev) =>
                      setSelected(
                        ev.target.checked
                          ? [...selected, row]
                          : selected.filter((s) => s.id !== row.id),
                      )
                    }
                  />
                  <span className="min-w-0 break-words">
                    {row.topic}
                    <span className="block text-xs text-slate-600">
                      {formatDate(row.entryDate)}
                    </span>
                  </span>
                </label>
              ))}
              {pages > 1 && (
                <div className="flex items-center justify-between">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={page <= 1}
                    onClick={() => setPage((n) => n - 1)}
                  >
                    Previous
                  </Button>
                  {page} / {pages}
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={page >= pages}
                    onClick={() => setPage((n) => n + 1)}
                  >
                    Next
                  </Button>
                </div>
              )}
              {overflow && (
                <p role="alert" className="text-rose-700">
                  These lessons exceed the instruction limit. Select fewer topics.
                </p>
              )}
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={!note || overflow}
                onClick={() => {
                  onAppend(note);
                  setSelected([]);
                  setOpen(false);
                }}
              >
                Add to instructions ({selected.length})
              </Button>
            </>
          )}
        </div>
      )}
    </details>
  );
}
