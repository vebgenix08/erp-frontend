import { ChevronDown, ChevronRight } from "lucide-react";
import { useEffect, useId, useState, type ReactNode } from "react";
import { cn } from "./utils";

export function SidebarSection({
  label,
  active = false,
  defaultOpen = true,
  collapsed = false,
  children,
}: {
  label: string;
  active?: boolean;
  defaultOpen?: boolean;
  collapsed?: boolean;
  children: ReactNode;
}) {
  const contentId = useId();
  const [open, setOpen] = useState(() => defaultOpen || active);

  useEffect(() => {
    if (active) setOpen(true);
  }, [active]);

  return (
    <section className="space-y-0.5">
      {!collapsed ? (
        <button
          type="button"
          aria-expanded={open}
          aria-controls={contentId}
          onClick={() => setOpen((current) => !current)}
          className={cn(
            "flex min-h-10 w-full items-center justify-between rounded-lg px-3 text-left text-[14px] font-semibold leading-5 transition-colors hover:bg-slate-800 hover:text-white",
            active ? "text-white" : "text-slate-300",
          )}
        >
          <span className="min-w-0 py-1.5 [overflow-wrap:anywhere]">{label}</span>
          {open ? (
            <ChevronDown aria-hidden="true" size={15} className="shrink-0 text-slate-400" />
          ) : (
            <ChevronRight aria-hidden="true" size={15} className="shrink-0 text-slate-400" />
          )}
        </button>
      ) : null}
      <div id={contentId} hidden={!collapsed && !open} className="space-y-1 pl-1">
        {children}
      </div>
    </section>
  );
}
