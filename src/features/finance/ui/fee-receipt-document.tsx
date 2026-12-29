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
}: {
  data: FeeReceiptData;
  mode?: CopyMode;
  showModeControls?: boolean;
}) {
  const [activeTab, setActiveTab] = useState<CopyMode>("STUDENT");
  const selectedMode = mode ?? activeTab;
  const srcDoc = useMemo(() => buildReceiptDocument(data, selectedMode), [data, selectedMode]);
  return (
    <section className="@container/preview space-y-3" aria-label="Fee receipt preview">
      {showModeControls && (
        <div className="grid grid-cols-2 gap-2 @min-[28rem]/preview:grid-cols-[1fr_1fr_auto] [&>button:last-child]:col-span-full @min-[28rem]/preview:[&>button:last-child]:col-span-1 border-b border-slate-200 pb-3">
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
      <div className="w-full overflow-x-auto rounded-md bg-slate-100 p-2">
        <iframe
          key={activeTab}
          title={`${activeTab === "BOTH" ? "Two-copy" : activeTab.toLowerCase()} fee receipt template preview`}
          srcDoc={srcDoc}
          sandbox="allow-scripts"
          className="block h-[850px] min-w-[900px] w-full border-0 bg-white"
        />
      </div>
    </section>
  );
}
