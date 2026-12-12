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

type ContextControlProps = {
  compact?: boolean;
};

export function OperatingCampusControl({ compact = false }: ContextControlProps) {
  const {
    campuses,
    selectedCampus,
    loading: campusesLoading,
    error: campusError,
    selectCampus,
  } = useSelectedCampus();
  return (
    <div
      className={cn(
        "flex h-10 min-w-0 items-center gap-1.5 rounded-xl border bg-white px-2.5 text-xs shadow-2xs transition-all hover:border-slate-300 sm:gap-2 sm:px-3",
        compact ? "max-w-[145px] sm:max-w-[300px]" : "max-w-[300px]",
        campusError ? "border-rose-200 bg-rose-50" : "border-slate-200",
      )}
    >
      <Building2 size={15} className="shrink-0 text-brand-600" />
      <div className="flex min-w-0 flex-1 flex-col justify-center">
        <span className="hidden text-[9px] font-extrabold uppercase leading-none tracking-wider text-slate-400 sm:block">
          Campus
        </span>
        <Select
          disabled={campusesLoading || !campuses.length}
          value={selectedCampus?.id ?? ""}
          onValueChange={(val) => selectCampus(val)}
        >
          <SelectTrigger
            aria-label="Operating campus"
            className={cn(
              "h-5 min-w-0 max-w-full gap-1 border-0 bg-transparent p-0 text-xs font-bold text-slate-900 shadow-none focus:ring-0 [&>span:first-child]:min-w-0 [&>span:first-child]:truncate",
              compact ? "w-[108px] sm:w-auto sm:min-w-[130px]" : "min-w-[130px]",
            )}
          >
            <SelectValue placeholder={campusesLoading ? "Loading..." : "Select campus"} />
          </SelectTrigger>
          <SelectContent
            align="start"
            className="min-w-[180px] rounded-xl border border-slate-200 bg-white p-1 shadow-lg"
          >
            {campuses.map((campus) => (
              <SelectItem
                key={campus.id}
                value={campus.id}
                className="cursor-pointer rounded-lg py-2 pl-3 pr-9 text-xs font-semibold"
              >
                {campus.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}

export function OperatingAcademicYearControl({ compact = false }: ContextControlProps) {
  const {
    academicYears,
    selectedAcademicYear,
    loading: yearsLoading,
    error: yearsError,
    selectAcademicYear,
    refreshAcademicYears,
  } = useSelectedAcademicYear();
  return (
    <div
      className={cn(
        "flex h-10 min-w-0 items-center gap-1.5 rounded-xl border px-2.5 text-xs shadow-2xs transition-all sm:gap-2 sm:px-3",
        yearsError
          ? "border-amber-200 bg-amber-50"
          : "border-slate-200 bg-white hover:border-slate-300",
      )}
    >
      {yearsError ? (
        <AlertCircle size={15} className="shrink-0 text-amber-700" aria-hidden="true" />
      ) : (
        <Calendar size={15} className="shrink-0 text-brand-600" aria-hidden="true" />
      )}
      <div className="flex min-w-0 flex-col justify-center">
        <span className="hidden text-[9px] font-extrabold uppercase leading-none tracking-wider text-slate-400 sm:block">
          Academic Year
        </span>
        {yearsError ? (
          <div className="flex min-w-0 items-center gap-1.5">
            <span role="alert" className="truncate text-[11px] font-semibold text-amber-900">
              Academic years unavailable
            </span>
            <button
              type="button"
              aria-label="Retry loading academic years"
              title="Retry loading academic years"
              disabled={yearsLoading}
              onClick={() => void refreshAcademicYears()}
              className="inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 py-1 font-bold text-amber-800 hover:bg-amber-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-600 disabled:cursor-wait disabled:opacity-60"
            >
              <RefreshCw
                size={12}
                className={cn(yearsLoading && "animate-spin")}
                aria-hidden="true"
              />
              <span>{compact ? "Retry" : "Try again"}</span>
            </button>
          </div>
        ) : (
          <Select
            disabled={yearsLoading || !academicYears.length}
            value={selectedAcademicYear?.id ?? ""}
            onValueChange={(val) => selectAcademicYear(val)}
          >
            <SelectTrigger
              aria-label="Operating academic year"
              className={cn(
                "h-6 min-w-0 gap-1 border-0 bg-transparent p-0 text-xs font-bold text-slate-900 shadow-none focus:ring-0 [&>span:first-child]:min-w-0 [&>span:first-child]:truncate",
                compact ? "w-[78px] sm:w-auto sm:min-w-[82px]" : "min-w-[82px]",
              )}
            >
              <SelectValue placeholder={yearsLoading ? "Loading..." : "Select year"} />
            </SelectTrigger>
            <SelectContent
              align="start"
              className="min-w-[130px] rounded-xl border border-slate-200 bg-white p-1 shadow-lg"
            >
              {academicYears.map((year) => (
                <SelectItem
                  key={year.id}
                  value={year.id}
                  className="cursor-pointer rounded-lg py-2 pl-3 pr-9 text-xs font-semibold"
                >
                  {year.code}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </div>
    </div>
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
