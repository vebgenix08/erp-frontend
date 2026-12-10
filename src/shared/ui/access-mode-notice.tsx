import { Info } from "lucide-react";

export function AccessModeNotice({
  title = "View-only access",
  children,
}: {
  title?: string;
  children: string;
}) {
  return (
    <div
      role="status"
      className="flex items-start gap-3 rounded-lg border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-950"
    >
      <Info aria-hidden="true" size={17} className="mt-0.5 shrink-0 text-sky-700" />
      <div>
        <p className="font-semibold">{title}</p>
        <p className="mt-0.5 text-sky-900">{children}</p>
      </div>
    </div>
  );
}
