import { AlertTriangle, CheckCircle2 } from "lucide-react";
import type {
  ApplicationDuplicateCheck,
  ApplicationDuplicateReason,
} from "../model/application.types";

const reasonLabels: Record<ApplicationDuplicateReason, string> = {
  PHONE: "Same phone number",
  EMAIL: "Same email address",
  NAME_AND_DATE_OF_BIRTH: "Same student name and date of birth",
};

export function ApplicationDuplicateReview({
  check,
  acknowledged,
  onAcknowledgedChange,
}: {
  check: ApplicationDuplicateCheck;
  acknowledged: boolean;
  onAcknowledgedChange: (value: boolean) => void;
}) {
  if (!check.hasPotentialDuplicates || check.matches.length === 0) {
    return (
      <div className="flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-emerald-800">
        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
        <div>
          <p className="font-bold">No Potential Matches Found</p>
          <p className="mt-0.5 text-xs">
            The current application records do not contain a matching student. You can continue.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 p-3 text-amber-900">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
        <div>
          <p className="font-bold">Review Possible Matches</p>
          <p className="mt-0.5 text-xs">
            These records share contact or identity details. Review each one before confirming this
            admission.
          </p>
        </div>
      </div>

      <ul
        aria-label="Potential matching applications"
        className="max-h-56 space-y-2 overflow-y-auto"
      >
        {check.matches.map((match) => (
          <li
            key={match.applicationId}
            className="rounded-lg border border-slate-200 bg-white p-3 text-sm"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="font-semibold text-slate-900">{match.studentName}</p>
                <p className="mt-0.5 text-xs text-slate-600">
                  {match.applicationNumber ?? "Application number unavailable"}
                  {match.admissionNumber ? ` · ${match.admissionNumber}` : ""}
                </p>
              </div>
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                {match.status.replaceAll("_", " ")}
              </span>
            </div>
            <p className="mt-2 text-xs text-amber-800">
              {match.reasons.map((reason) => reasonLabels[reason]).join(" · ")}
            </p>
          </li>
        ))}
      </ul>

      <label className="flex cursor-pointer items-start gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
        <input
          aria-label="Acknowledge duplicate review"
          checked={acknowledged}
          className="mt-0.5 h-4 w-4 shrink-0 accent-emerald-600"
          onChange={(event) => onAcknowledgedChange(event.target.checked)}
          type="checkbox"
        />
        <span>I reviewed these possible matches and confirm this admission should proceed.</span>
      </label>
    </div>
  );
}
