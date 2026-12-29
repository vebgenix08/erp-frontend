import { AlertCircle, Building2, Calendar, RefreshCw } from "lucide-react";
import { useSelectedAcademicYear } from "../../features/tenant-settings/model/selected-academic-year-provider";
import { useSelectedCampus } from "../../features/tenant-settings/model/selected-campus-provider";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../shared/ui/select";
import { cn } from "../../shared/ui/utils";

type ContextControlProps = { compact?: boolean };

type ContextSelectProps = ContextControlProps & {
  kind: "campus" | "academic year";
  options: readonly { id: string; label: string }[];
  value: string;
  loading: boolean;
  onChange: (id: string) => void;
};

export function ContextSelect({
  kind,
  options,
  value,
  loading,
  onChange,
  compact,
}: ContextSelectProps) {
  const campus = kind === "campus";
  const Icon = campus ? Building2 : Calendar;
  const label = campus ? "Campus" : "Academic Year";
  const selected = options.find((option) => option.id === value);
  const hint = loading ? "Loading..." : campus ? "Select campus" : "Select year";
  return (
    <Select disabled={loading || !options.length} value={value} onValueChange={onChange}>
      <SelectTrigger
        aria-label={"Operating " + kind}
        title={selected?.label ?? hint}
        className={cn(
          "h-10 w-auto min-w-0 gap-1.5 px-2 py-0 text-xs font-bold text-slate-900 focus-visible:ring-2 sm:gap-2 sm:px-3 [&>svg:last-child]:ml-0",
          campus ? "max-w-[300px]" : "shrink-0",
          compact && !campus && "max-sm:gap-1 max-sm:px-1.5",
        )}
      >
        <Icon
          size={15}
          className={cn("shrink-0 text-brand-600", compact && "max-sm:hidden")}
          aria-hidden="true"
        />
        <span className="flex min-w-0 flex-col items-start justify-center text-left">
          <span
            aria-hidden="true"
            className="hidden text-[9px] font-extrabold uppercase leading-none tracking-wider text-slate-400 sm:block"
          >
            {label}
          </span>
          <span className={cn("block w-full truncate text-xs leading-4", !campus && "max-w-24")}>
            <SelectValue placeholder={hint} />
          </span>
        </span>
      </SelectTrigger>
      <SelectContent
        align="start"
        className={cn(
          "rounded-xl border border-slate-200 bg-white p-1 shadow-lg",
          campus ? "min-w-[180px]" : "min-w-[130px]",
        )}
      >
        {options.map((option) => (
          <SelectItem
            key={option.id}
            value={option.id}
            className="cursor-pointer whitespace-normal rounded-lg py-2 pl-3 pr-9 text-xs font-semibold [overflow-wrap:anywhere]"
          >
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function ContextRetry({
  kind,
  loading,
  onRetry,
}: {
  kind: ContextSelectProps["kind"];
  loading: boolean;
  onRetry: () => Promise<void>;
}) {
  const campus = kind === "campus";
  const label = campus ? "Retry loading campuses" : "Retry loading academic years";
  return (
    <div className="flex h-10 min-w-0 items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-2 shadow-2xs">
      <AlertCircle
        size={15}
        className="hidden shrink-0 text-amber-700 sm:block"
        aria-hidden="true"
      />
      <span role="alert" className="text-[11px] font-semibold text-amber-900 max-xl:sr-only">
        {campus ? "Campuses unavailable" : "Academic years unavailable"}
      </span>
      <button
        type="button"
        aria-label={label}
        title={label}
        disabled={loading}
        onClick={() => void onRetry()}
        className="inline-flex shrink-0 items-center gap-1 rounded-md py-1 text-xs font-bold text-amber-800 hover:bg-amber-100 focus-visible:outline-2 focus-visible:outline-amber-600 disabled:cursor-wait disabled:opacity-60"
      >
        <RefreshCw size={13} className={cn(loading && "animate-spin")} aria-hidden="true" />
        <span className="xl:hidden">{campus ? "Campus" : "Year"}</span>
        <span className="hidden xl:inline">Retry</span>
      </button>
    </div>
  );
}

export function OperatingCampusControl({ compact = false }: ContextControlProps) {
  const { campuses, selectedCampus, loading, error, selectCampus, refreshCampuses } =
    useSelectedCampus();
  if (error && !campuses.length)
    return <ContextRetry kind="campus" loading={loading} onRetry={refreshCampuses} />;
  return (
    <ContextSelect
      kind="campus"
      compact={compact}
      options={campuses.map((c) => ({ id: c.id, label: c.name }))}
      value={selectedCampus?.id ?? ""}
      loading={loading}
      onChange={selectCampus}
    />
  );
}

export function OperatingAcademicYearControl({ compact = false }: ContextControlProps) {
  const {
    academicYears,
    selectedAcademicYear,
    loading,
    error,
    selectAcademicYear,
    refreshAcademicYears,
  } = useSelectedAcademicYear();
  if (error)
    return <ContextRetry kind="academic year" loading={loading} onRetry={refreshAcademicYears} />;
  return (
    <ContextSelect
      kind="academic year"
      compact={compact}
      options={academicYears.map((year) => ({ id: year.id, label: year.code }))}
      value={selectedAcademicYear?.id ?? ""}
      loading={loading}
      onChange={selectAcademicYear}
    />
  );
}

export function OperatingContextControls() {
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <OperatingCampusControl />
      <OperatingAcademicYearControl />
    </div>
  );
}
