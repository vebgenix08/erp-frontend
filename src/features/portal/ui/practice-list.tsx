import { useId, useState } from "react";
import { graphqlClient } from "../../../shared/api/graphql-client";
import { Button } from "../../../shared/ui/button";
import { appDateInput, formatAppDateTime } from "../../../shared/lib/date-format";
import { NotebookPen } from "lucide-react";
import { formatAppDate } from "../../../shared/lib/date-format";
import type { PortalStudentSummary } from "../model/portal.types";
type Task = NonNullable<PortalStudentSummary["practice"]>[number];
type Answer = NonNullable<Task["submission"]>;
type Props = { studentId: string; audience: "student" | "parent" };
function PracticeResponse({ task, studentId, audience }: Props & { task: Task }) {
  const answerId = useId();
  const [answer, setAnswer] = useState(task.submission);
  const [writing, setWriting] = useState(false),
    [text, setText] = useState(answer?.responseText ?? ""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const expired = task.submissionDate && task.submissionDate < appDateInput();
  const canSubmit = audience === "student" && !expired && (!answer || answer.status === "RETURNED");
  async function submit() {
    if (!canSubmit || busy || !text.trim()) return;
    setBusy(true);
    setError("");
    try {
      const input = {
        studentId,
        courseworkId: task.id,
        courseworkVersion: task.version,
        expectedVersion: answer?.version ?? 0,
        responseText: text.trim(),
      };
      const data = await graphqlClient<{ submitMyPractice: Answer }, { input: typeof input }>(
        "mutation SubmitMyPractice($input:PortalPracticeAnswerInput!){submitMyPractice(input:$input){status version submittedAt responseText feedback}}",
        { input },
      );
      setAnswer(data.submitMyPractice);
      setWriting(false);
    } catch {
      setError(
        "We couldn’t confirm your submission. Your answer is still here. Check the deadline or try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="pt-2 text-sm">
      {answer ? (
        <div className="space-y-2 rounded-xl bg-slate-50 p-3">
          <p role="status" className="text-xs font-bold text-teal-800">
            {
              { SUBMITTED: "Submitted", REVIEWED: "Reviewed", RETURNED: "Returned for revision" }[
                answer.status
              ]
            }{" "}
            · {formatAppDateTime(answer.submittedAt)}
          </p>
          {answer.responseText && (
            <details>
              <summary className="cursor-pointer font-medium">Submitted answer</summary>
              <p className="mt-2 whitespace-pre-wrap">{answer.responseText}</p>
            </details>
          )}
          {answer.feedback && (
            <p className="whitespace-pre-wrap">
              <strong className="block">Teacher feedback</strong>
              {answer.feedback}
            </p>
          )}
        </div>
      ) : (
        <p className="text-xs text-slate-600">No answer submitted</p>
      )}
      {expired && (!answer || answer.status === "RETURNED") && (
        <p className="mt-2 text-xs font-semibold text-amber-800">Submission window closed</p>
      )}
      {canSubmit &&
        (writing ? (
          <form
            className="mt-3 space-y-2"
            onSubmit={(e) => {
              e.preventDefault();
              void submit();
            }}
          >
            <label htmlFor={answerId} className="block font-semibold">
              Your answer
            </label>
            <textarea
              id={answerId}
              autoFocus
              rows={4}
              required
              maxLength={5000}
              disabled={busy}
              value={text}
              onChange={(e) => setText(e.target.value)}
              className="mt-2 block w-full rounded-xl border bg-white p-3 text-base font-normal focus-visible:ring-2 focus-visible:ring-teal-700"
            />
            <p className="text-xs text-slate-600">
              Check your answer before submitting. You can edit it again if your teacher returns it.
            </p>
            {error && (
              <p role="alert" className="text-rose-700">
                {error}
              </p>
            )}
            <div className="flex flex-wrap justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={() => setWriting(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                className="bg-emerald-700 hover:bg-emerald-800"
                disabled={busy || !text.trim()}
              >
                {busy ? "Submitting…" : "Submit answer"}
              </Button>
            </div>
          </form>
        ) : (
          <Button
            type="button"
            variant="outline"
            className="mt-3 text-emerald-800"
            onClick={() => setWriting(true)}
          >
            {answer ? "Revise answer" : "Write answer"}
          </Button>
        ))}
    </div>
  );
}
export function PracticeList({
  items,
  studentId,
  audience,
}: Props & { items: PortalStudentSummary["practice"] }) {
  if (!items?.length) return null;
  return (
    <details className="rounded-2xl border border-slate-200 bg-white text-slate-900">
      <summary className="cursor-pointer rounded-2xl px-4 py-3 text-sm font-bold hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-teal-600">
        <NotebookPen aria-hidden className="mx-1 inline text-teal-700" size={18} /> Coursework and
        practice ({items.length})
      </summary>
      <div className="divide-y divide-slate-100 border-t border-slate-100">
        <p className="px-4 py-3 text-xs text-slate-600">
          Teacher assignments are separate from examination results.
        </p>
        {items.map((item) => (
          <article
            key={[studentId, item.id, item.version, item.submission?.version].join(":")}
            className="space-y-1 p-4 [overflow-wrap:anywhere]"
          >
            <p className="text-xs font-medium text-teal-800">
              {item.subjectName} · Assigned {formatAppDate(item.assignedDate)}
              {item.submissionDate ? " · Due " + formatAppDate(item.submissionDate) : ""}
            </p>
            <h3 className="text-sm font-bold">{item.title}</h3>
            <p className="whitespace-pre-wrap text-sm leading-6 text-slate-700">
              {item.instructions}
            </p>
            <PracticeResponse task={item} studentId={studentId} audience={audience} />
          </article>
        ))}
      </div>
    </details>
  );
}
