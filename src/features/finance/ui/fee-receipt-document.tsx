import { useMemo, useState } from "react";
import {
  buildReceiptDocument,
  type CopyMode,
  type FeeReceiptData,
} from "../lib/fee-receipt-template";
export type { FeeReceiptData } from "../lib/fee-receipt-template";

export function DualFeeReceiptView({
  data,
  mode,
  showModeControls = true,
  compact = false,
}: {
  data: FeeReceiptData;
  mode?: CopyMode;
  showModeControls?: boolean;
  compact?: boolean;
}) {
  const [activeTab, setActiveTab] = useState<CopyMode>("STUDENT");
  const selectedMode = mode ?? activeTab;
  const srcDoc = useMemo(() => buildReceiptDocument(data, selectedMode), [data, selectedMode]);
  const previewDocument = compact
    ? srcDoc.replace(
        "</head>",
        `<style>@media screen {.toolbar{display:none!important}.sheet{margin:0 auto!important}}</style></head>`,
      )
    : srcDoc;

  return (
    <section className="space-y-3" aria-label="Fee receipt preview">
      {showModeControls && (
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
          {(
            [
              ["STUDENT", "Student Copy"],
              ["OFFICE", "Office Copy"],
              ["BOTH", "Both Copies · A4 Landscape"],
            ] as const
          ).map(([copyMode, label]) => (
            <button
              key={copyMode}
              type="button"
              onClick={() => setActiveTab(copyMode)}
              aria-pressed={selectedMode === copyMode}
              className={`rounded-md border px-3 py-1.5 text-xs font-semibold ${
                selectedMode === copyMode
                  ? "border-slate-700 bg-slate-800 text-white"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      )}
      <div
        className={`flex w-full justify-center overflow-hidden rounded-md bg-slate-100 p-2 ${compact ? "h-[588px]" : "overflow-x-auto"}`}
      >
        <iframe
          key={activeTab}
          title={`${activeTab === "BOTH" ? "Two-copy" : activeTab.toLowerCase()} fee receipt template preview`}
          srcDoc={previewDocument}
          sandbox="allow-scripts"
          className={`block border-0 bg-white ${compact ? "h-[794px] w-[1122px] max-w-none shrink-0" : "h-[850px] min-w-[900px] w-full"}`}
          style={compact ? { transform: "scale(0.74)", transformOrigin: "top center" } : undefined}
        />
      </div>
    </section>
  );
}
