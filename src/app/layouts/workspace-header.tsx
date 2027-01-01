import { GraduationCap, Menu, Search, X } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "../../shared/ui/dialog";
import { cn } from "../../shared/ui/utils";
import { useSession } from "../../features/session/model/session-provider";
import { resolveAccountName } from "../../features/session/model/account-name";
import { OperatingAcademicYearControl, OperatingCampusControl } from "./operating-context-controls";

type SearchItem = {
  category: string;
  label: string;
  to: string;
  description?: string;
  keywords?: string;
  onSelect?: () => void;
};

function QuickSearch({ items }: { items: SearchItem[] }) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [term, setTerm] = useState("");
  function toggle(next: boolean) {
    setOpen(next);
    if (!next) setTerm("");
  }

  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if (
        event.defaultPrevented ||
        event.repeat ||
        !(event.ctrlKey || event.metaKey) ||
        event.key.toLowerCase() !== "k"
      )
        return;
      if (!open && document.querySelector('[role="dialog"][data-state="open"]')) return;
      event.preventDefault();
      toggle(!open);
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, [open]);

  const query = term.trim().toLowerCase();
  const matches = items.filter((item) =>
    [item.label, item.category, item.keywords].some((value) =>
      value?.toLowerCase().includes(query),
    ),
  );
  const select = (item: SearchItem) => {
    toggle(false);
    if (item.onSelect) item.onSelect();
    else navigate(item.to);
  };

  return (
    <Dialog open={open} onOpenChange={toggle}>
      <DialogTrigger asChild>
        <button
          type="button"
          aria-label="Quick Search"
          aria-keyshortcuts="Control+k Meta+k"
          title="Quick Search (Ctrl K)"
          className="hidden h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-500 shadow-2xs transition-colors hover:border-slate-300 hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-brand-500 lg:flex"
        >
          <Search className="size-4 text-slate-400" aria-hidden="true" />
          <span className="hidden xl:inline">Quick Search...</span>
          <kbd className="hidden rounded-md border border-slate-200 bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600 xl:inline">
            Ctrl K
          </kbd>
        </button>
      </DialogTrigger>
      <DialogContent aria-describedby={undefined} className="sm:max-w-lg">
        <DialogTitle className="sr-only">Quick Search</DialogTitle>
        <div className="flex min-h-14 items-center gap-3 border-b border-slate-200 pl-4 pr-14">
          <Search size={16} aria-hidden="true" className="text-slate-400" />
          <input
            aria-label="Search workspace pages"
            type="search"
            value={term}
            placeholder="Search pages and sections…"
            onChange={(e) => setTerm(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.nativeEvent.isComposing && matches[0]) select(matches[0]);
            }}
            className="h-10 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-slate-400"
          />
        </div>
        <div className="min-h-0 overflow-y-auto overscroll-contain p-2 sm:max-h-[55dvh]">
          {matches.map((item) => (
            <button
              key={item.to}
              type="button"
              onClick={() => select(item)}
              className="flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left text-xs hover:bg-blue-50 focus-visible:bg-blue-50 focus-visible:outline-brand-500"
            >
              <span className="min-w-0 font-semibold text-slate-800">
                {item.label}
                {item.description && (
                  <span className="mt-0.5 block text-[11px] font-normal text-slate-500">
                    {item.description}
                  </span>
                )}
              </span>
              <span className="max-w-[42%] text-right text-[11px] font-medium text-slate-500">
                {item.category}
              </span>
            </button>
          ))}
          {!matches.length && (
            <p role="status" className="px-4 py-8 text-center text-sm text-slate-500">
              No matching pages found.
            </p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function WorkspaceBrand({
  name,
  logo,
  onClose,
}: {
  name: string;
  logo?: string | null | undefined;
  onClose: () => void;
}) {
  return (
    <div className="flex h-16 shrink-0 items-center gap-2.5 border-b border-slate-800/80 bg-slate-950/40 px-4">
      <span className="flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-700 bg-slate-800 p-0.5 text-white shadow-xs">
        {logo ? (
          <img src={logo} alt={name + " logo"} className="size-full rounded-lg object-contain" />
        ) : (
          <GraduationCap size={18} />
        )}
      </span>
      <div className="min-w-0 flex-1">
        <p title={name} className="truncate text-sm font-bold leading-tight text-white">
          {name}
        </p>
        <p className="truncate text-xs font-medium text-slate-400">Enterprise ERP</p>
      </div>
      <button
        type="button"
        className="grid size-9 shrink-0 place-items-center rounded-lg text-slate-200 hover:bg-slate-800 hover:text-white md:hidden"
        aria-label="Close navigation"
        onClick={onClose}
      >
        <X size={17} />
      </button>
    </div>
  );
}

type HeaderProps = {
  onOpenNavigation: () => void;
  mobileNavigation?: ReactNode;
  searchItems: SearchItem[];
  photo: string | null;
  profilePath?: string | undefined;
  staffName?: string | undefined;
  campus?: ReactNode;
  year?: ReactNode;
  actions?: ReactNode;
  academic?: boolean;
};

export function WorkspaceHeader({
  onOpenNavigation,
  mobileNavigation,
  searchItems,
  photo,
  profilePath,
  staffName,
  campus,
  year,
  actions,
  academic,
}: HeaderProps) {
  const { session } = useSession();
  const name = resolveAccountName(session?.user, staffName);
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0])
    .join("")
    .toUpperCase();
  const profile = (
    <>
      <span className="grid size-7 shrink-0 place-items-center overflow-hidden rounded-lg bg-brand-600 text-[11px] font-extrabold text-white shadow-xs">
        {photo ? <img className="size-full object-cover" src={photo} alt="" /> : initials}
      </span>
      <span className="hidden max-w-[96px] truncate text-[11px] font-bold leading-tight text-slate-800 md:inline lg:max-w-[130px]">
        {name}
      </span>
    </>
  );
  const pill =
    "flex h-10 shrink-0 items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-1.5 shadow-2xs lg:px-3";
  return (
    <header className="z-20 flex h-16 min-w-0 shrink-0 items-center justify-between gap-1.5 border-b border-slate-200/80 bg-white/90 px-2 backdrop-blur-md sm:gap-2 sm:px-4">
      <div className="flex min-w-0 flex-1 items-center gap-1.5 sm:gap-2.5">
        {mobileNavigation === undefined ? (
          <button
            type="button"
            className={cn(
              "grid size-9 shrink-0 place-items-center rounded-lg text-slate-500 hover:bg-slate-100 focus-visible:ring-2 focus-visible:ring-brand-500",
              academic ? "lg:hidden" : "md:hidden",
            )}
            aria-label="Open navigation"
            onClick={onOpenNavigation}
          >
            <Menu size={19} />
          </button>
        ) : (
          mobileNavigation
        )}
        {campus === undefined ? <OperatingCampusControl compact /> : campus}
      </div>
      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2 lg:gap-3">
        {searchItems.length > 0 && <QuickSearch items={searchItems} />}
        {year === undefined ? <OperatingAcademicYearControl compact /> : year}
        {actions}
        {profilePath ? (
          <Link
            aria-label="Open profile"
            title={name}
            to={profilePath}
            className={cn(
              pill,
              "transition-colors hover:border-slate-300 hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-brand-500",
            )}
          >
            {profile}
          </Link>
        ) : (
          <div title={name} className={pill}>
            {profile}
          </div>
        )}
      </div>
    </header>
  );
}
