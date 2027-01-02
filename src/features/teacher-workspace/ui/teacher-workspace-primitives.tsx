import { StudyOwl } from "../../../shared/ui/study-owl";
import { ChoiceSelect } from "../../../shared/ui/choice-select";
import { asReportDate } from "../../../shared/ui/report-columns";
import {
  exportRowsToCsv,
  exportRowsToExcel,
  exportRowsToPdf,
  type ReportContext,
} from "../../../shared/lib/tabular-export";
import {
  CheckCircle2,
  Info,
  AlertCircle,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  ChevronLeft,
  ChevronRight,
  Columns3,
  Download,
  FileWarning,
  ListFilter,
  FilterX,
  Printer,
  Search,
  X,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { cn } from "../../../shared/ui/utils";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";

export function NoClassAssigned({ title }: { title?: string }) {
  return (
    <div className="mx-auto w-full max-w-[1500px] space-y-4 p-4 sm:p-5 lg:p-6">
      {title && <WorkspacePageHeader title={title} />}
      <section
        role="status"
        className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4"
      >
        <StudyOwl />
        <div>
          <h2 className="text-sm font-bold text-slate-900">
            No classes have been assigned to you.
          </h2>
          <p className="mt-1 text-[13px] text-slate-600">Please contact the administration.</p>
        </div>
      </section>
    </div>
  );
}

export function WorkspacePageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="teacher-heading flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0 flex-[1_1_26rem] [overflow-wrap:anywhere] max-sm:flex-auto">
        <h1 className="text-2xl font-extrabold text-slate-950">{title}</h1>
        {description && (
          <p className="mt-1 max-w-4xl text-sm font-medium text-slate-500">{description}</p>
        )}
      </div>
      {actions ? (
        <div className="teacher-actions flex min-w-0 max-w-full flex-wrap items-center gap-2 max-sm:has-[div]:w-full">
          {actions}
        </div>
      ) : null}
    </div>
  );
}

export function WorkspaceButton({
  children,
  icon: Icon,
  variant = "secondary",
  onClick,
  disabled,
  type = "button",
}: {
  children: ReactNode;
  icon?: LucideIcon;
  variant?: "primary" | "secondary" | "danger";
  onClick?: () => void;
  disabled?: boolean;
  type?: "button" | "submit";
}) {
  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "inline-flex min-h-11 items-center justify-center gap-2 rounded-md border px-3.5 text-xs font-bold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600 disabled:cursor-not-allowed disabled:opacity-50",
        variant === "primary" && "border-slate-900 bg-slate-900 text-white hover:bg-slate-800",
        variant === "secondary" &&
          "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50",
        variant === "danger" && "border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100",
      )}
    >
      {Icon ? <Icon size={15} aria-hidden="true" /> : null}
      {children}
    </button>
  );
}

export function WorkspaceSurface({
  children,
  className,
  id,
  tabIndex,
}: {
  id?: string;
  tabIndex?: number;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      id={id}
      tabIndex={tabIndex}
      className={cn(
        "teacher-surface min-w-0 rounded-lg border border-slate-200 bg-white",
        className,
      )}
    >
      {children}
    </section>
  );
}

export function WorkspaceSectionHeading({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 border-b border-slate-100 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h2 className="text-sm font-extrabold text-slate-900">{title}</h2>
        {description ? (
          <p className="mt-0.5 text-xs font-medium text-slate-500">{description}</p>
        ) : null}
      </div>
      {action}
    </div>
  );
}

export function WorkspaceKpi({
  label,
  value,
  detail,
  icon: Icon,
  tone = "navy",
}: {
  label: string;
  value: string | number;
  detail: string;
  icon: LucideIcon;
  tone?: "navy" | "blue" | "green" | "amber" | "rose";
}) {
  const colors = {
    navy: "bg-blue-50 text-slate-900",
    blue: "bg-blue-50 text-blue-700",
    green: "bg-emerald-50 text-emerald-700",
    amber: "bg-amber-50 text-amber-700",
    rose: "bg-rose-50 text-rose-700",
  } as const;
  return (
    <WorkspaceSurface className="teacher-stat grid min-h-28 grid-cols-[minmax(0,1fr)_42px] gap-3 p-4">
      <div className="min-w-0">
        <p className="text-[11px] font-extrabold uppercase text-slate-500">{label}</p>
        <strong className="mt-2 block text-2xl font-extrabold text-slate-950">{value}</strong>
        <span className="mt-1 block truncate text-xs font-medium text-slate-500">{detail}</span>
      </div>
      <span className={cn("grid h-10 w-10 place-items-center rounded-md", colors[tone])}>
        <Icon size={18} aria-hidden="true" />
      </span>
    </WorkspaceSurface>
  );
}

export function WorkspaceStatus({
  children,
  tone = "neutral",
}: {
  children: ReactNode;
  tone?: "success" | "warning" | "danger" | "info" | "neutral";
}) {
  const colors = {
    success: "border-emerald-200 bg-emerald-50 text-emerald-800",
    warning: "border-amber-200 bg-amber-50 text-amber-700",
    danger: "border-rose-200 bg-rose-50 text-rose-700",
    info: "border-blue-200 bg-blue-50 text-blue-700",
    neutral: "border-slate-200 bg-slate-50 text-slate-600",
  } as const;
  return (
    <span
      className={cn(
        "inline-flex rounded-full border px-2.5 py-1 text-[10px] font-extrabold",
        colors[tone],
      )}
    >
      {children}
    </span>
  );
}

export function WorkspaceAlert({
  children,
  tone = "info",
}: {
  children: ReactNode;
  tone?: "success" | "danger" | "info";
}) {
  const colors = {
    success: "border-emerald-200 bg-emerald-50 text-emerald-800",
    danger: "border-rose-200 bg-rose-50 text-rose-800",
    info: "border-blue-200 bg-blue-50 text-blue-800",
  } as const;
  const Icon = tone === "danger" ? AlertCircle : tone === "success" ? CheckCircle2 : Info;
  return (
    <div
      role={tone === "danger" ? "alert" : "status"}
      className={cn(
        "flex items-start gap-2 rounded-xl border px-3 py-2 text-xs font-medium",
        colors[tone],
      )}
    >
      <Icon size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
      <div className="leading-5">{children}</div>
    </div>
  );
}

export interface WorkspaceTableColumn<Row extends object> {
  key: keyof Row & string;
  label: string;
  render?: (row: Row) => ReactNode;
}

export interface WorkspaceTableFilter<Row extends object> {
  key: keyof Row & string;
  label: string;
  allLabel?: string;
  dependsOn?: keyof Row & string;
}

const allFilterLabels: Record<string, string> = {
  class: "All classes",
  section: "All sections",
  subject: "All subjects",
  assessment: "All assessments",
  grade: "All grades",
  status: "All statuses",
  "entry status": "All statuses",
  month: "All months",
  result: "All results",
  periods: "All periods",
};
function readVisibleColumns(storageKey: string, columnKeys: string[]) {
  if (typeof window === "undefined") return columnKeys;
  try {
    const saved = JSON.parse(window.localStorage.getItem(storageKey) ?? "[]");
    if (!Array.isArray(saved)) return columnKeys;
    const available = columnKeys.filter((key) => saved.includes(key));
    return available.length ? available : columnKeys;
  } catch {
    return columnKeys;
  }
}

export function WorkspaceDataTable<Row extends { id: string }>({
  rows,
  columns,
  downloadName,
  reportContext,
  onOpen,
  filters = [],
  initialFilters = {},
  onFiltersChange,
  onVisibleCountChange,
}: {
  rows: Row[];
  columns: WorkspaceTableColumn<Row>[];
  downloadName: string;
  reportContext?: ReportContext;
  onOpen?: (row: Row) => void;
  filters?: WorkspaceTableFilter<Row>[];
  initialFilters?: Record<string, string>;
  onVisibleCountChange?: (count: number) => void;
  onFiltersChange?: (filters: Record<string, string>) => void;
}) {
  const signature = columns.map((column) => column.key).join("|");
  const columnKeys = useMemo(() => signature.split("|"), [signature]);
  const storageKey = `workspace-table:${downloadName}:visible-columns`;
  const [query, setQuery] = useState("");
  const [visible, setVisible] = useState<string[]>(() =>
    readVisibleColumns(storageKey, columnKeys),
  );
  const initialFilterSignature = JSON.stringify(initialFilters);
  const [activeFilters, setActiveFilters] = useState<Record<string, string>>(initialFilters);
  const [sort, setSort] = useState<{ key: string; descending: boolean } | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  useEffect(() => {
    setVisible(readVisibleColumns(storageKey, columnKeys));
    setSelected([]);
    setPage(1);
    setSort(null);
    setActiveFilters(JSON.parse(initialFilterSignature) as Record<string, string>);
  }, [columnKeys, initialFilterSignature, signature, storageKey]);

  useEffect(() => {
    window.localStorage.setItem(storageKey, JSON.stringify(visible));
  }, [storageKey, visible]);

  const filterOptions = useMemo(
    () =>
      filters.map((filter) => {
        const dependency = filter.dependsOn;
        const optionsRows = dependency
          ? rows.filter(
              (row) =>
                Boolean(activeFilters[dependency]) &&
                String(row[dependency] ?? "") === activeFilters[dependency],
            )
          : rows;
        return {
          ...filter,
          values: [
            ...new Set(optionsRows.map((row) => String(row[filter.key] ?? "")).filter(Boolean)),
          ].sort((left, right) => left.localeCompare(right, undefined, { sensitivity: "base" })),
        };
      }),
    [activeFilters, filters, rows],
  );

  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    const faceted = rows.filter((row) =>
      Object.entries(activeFilters).every(
        ([key, value]) => !value || String(row[key as keyof Row] ?? "") === value,
      ),
    );
    const matches = !normalized
      ? faceted
      : faceted.filter((row) =>
          Object.values(row).some((value) =>
            String(value ?? "")
              .toLowerCase()
              .includes(normalized),
          ),
        );
    if (!sort) return matches;
    return [...matches].sort((a, b) => {
      const left = a[sort.key as keyof Row];
      const right = b[sort.key as keyof Row];
      // Missing values stay last in either direction.
      if (left == null || left === "") return right == null || right === "" ? 0 : 1;
      if (right == null || right === "") return -1;
      const order =
        typeof left === "number" && typeof right === "number"
          ? left - right
          : String(left).localeCompare(String(right), undefined, {
              numeric: true,
              sensitivity: "base",
            });
      return sort.descending ? -order : order;
    });
  }, [activeFilters, query, rows, sort]);
  useEffect(() => {
    onVisibleCountChange?.(filtered.length);
  }, [filtered.length, onVisibleCountChange]);
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const pageRows = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const displayedColumns = columns.filter((column) => visible.includes(column.key));
  const allSelected = pageRows.length > 0 && pageRows.every((row) => selected.includes(row.id));
  const togglePage = () => {
    setSelected((current) =>
      allSelected
        ? current.filter((id) => !pageRows.some((row) => row.id === id))
        : [...new Set([...current, ...pageRows.map((row) => row.id)])],
    );
  };
  const selectedRows = filtered.filter((row) => selected.includes(row.id));
  const exportRows = selectedRows.length ? selectedRows : filtered;

  const [exportError, setExportError] = useState("");
  const [exporting, setExporting] = useState("");
  const downloadTable = async (format: "Excel" | "CSV" | "PDF") => {
    if (exporting || !exportRows.length) return;
    setExporting(format);
    setExportError("");
    try {
      const cols = displayedColumns
        .map((c) => ({
          header: c.label,
          value: (row: Row) => {
            const value = row[c.key];
            if (typeof value === "number") return value;
            const string = String(value ?? "");
            return reportContext && /date/i.test(c.key + " " + c.label)
              ? (asReportDate(string) ?? string)
              : string;
          },
        }))
        .filter((col) =>
          exportRows.some((row) => !["", "—", "-"].includes(String(col.value(row)).trim())),
        );
      if (format === "CSV") exportRowsToCsv(downloadName, cols, exportRows);
      else if (reportContext) {
        const context = {
          ...reportContext,
          scope: [reportContext.scope, ...Object.values(activeFilters)].filter(Boolean).join(" · "),
        };
        if (format === "PDF")
          await exportRowsToPdf(downloadName, context.title, cols, exportRows, context);
        else await exportRowsToExcel(downloadName, context.title, cols, exportRows, context);
      }
    } catch (err) {
      setExportError(
        err instanceof Error ? err.message : "Could not download report. Please try again.",
      );
    } finally {
      setExporting("");
    }
  };
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 bg-slate-50/70 p-3">
        <label className="flex min-h-11 min-w-0 flex-[1_1_16rem] items-center gap-2 rounded-md border border-slate-200 bg-white px-3 text-slate-500">
          <Search size={15} aria-hidden="true" />
          <span className="sr-only">Search records</span>
          <input
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setPage(1);
            }}
            placeholder="Search records"
            className="min-w-0 flex-1 border-0 bg-transparent text-xs font-semibold text-slate-800 outline-none"
          />
        </label>
        {filterOptions.length ? (
          <div
            className="order-last flex w-full min-w-0 flex-wrap items-end gap-2"
            aria-label="Table filters"
          >
            <ListFilter
              size={15}
              className="mb-3 text-slate-500 max-sm:hidden"
              aria-hidden="true"
            />
            {filterOptions.map((filter) => (
              <div key={filter.key} className="grid min-w-0 flex-[1_1_11rem] gap-1">
                <span className="text-[9px] font-extrabold uppercase tracking-wide text-slate-500">
                  {filter.label}
                </span>
                <ChoiceSelect
                  compact
                  aria-label={`Filter by ${filter.label}`}
                  value={activeFilters[filter.key] ?? ""}
                  disabled={Boolean(filter.dependsOn && !activeFilters[filter.dependsOn])}
                  onValueChange={(value) => {
                    const next = {
                      ...activeFilters,
                      [filter.key]: value,
                    };
                    filters
                      .filter((candidate) => candidate.dependsOn === filter.key)
                      .forEach((candidate) => {
                        next[candidate.key] = "";
                      });
                    setActiveFilters(next);
                    onFiltersChange?.(next);
                    setPage(1);
                  }}
                  className="w-full min-w-0"
                  options={[
                    {
                      value: "",
                      label:
                        filter.dependsOn && !activeFilters[filter.dependsOn]
                          ? `Select ${filterOptions.find((option) => option.key === filter.dependsOn)?.label.toLowerCase() ?? "parent"} first`
                          : (filter.allLabel ??
                            allFilterLabels[filter.label.toLowerCase()] ??
                            "All"),
                    },
                    ...filter.values.map((value) => ({ value, label: value })),
                  ]}
                />
              </div>
            ))}
          </div>
        ) : null}
        <div className="ml-auto flex max-w-full flex-wrap items-center justify-end gap-2 max-sm:w-full max-sm:[&>button]:grow">
          <DropdownMenu.Root>
            <DropdownMenu.Trigger className="inline-flex min-h-11 items-center gap-2 rounded-md border border-slate-200 bg-white px-3.5 text-xs font-bold text-slate-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600">
              <Columns3 size={15} aria-hidden="true" /> Columns
            </DropdownMenu.Trigger>
            <DropdownMenu.Portal>
              <DropdownMenu.Content
                align="end"
                sideOffset={6}
                className="z-[90] w-64 rounded-md border border-slate-200 bg-white p-3 shadow-xl"
              >
                <strong className="block pb-2 text-xs font-extrabold text-slate-900">
                  Visible columns
                </strong>
                <div className="max-h-64 space-y-1 overflow-y-auto">
                  {columns.map((column) => (
                    <DropdownMenu.CheckboxItem
                      key={column.key}
                      checked={visible.includes(column.key)}
                      disabled={visible.length === 1 && visible.includes(column.key)}
                      onSelect={(event) => event.preventDefault()}
                      onCheckedChange={() =>
                        setVisible((current) =>
                          current.includes(column.key)
                            ? current.filter((key) => key !== column.key)
                            : [...current, column.key],
                        )
                      }
                      className="flex min-h-11 cursor-pointer items-center gap-2 rounded px-2 text-xs font-semibold text-slate-600 outline-none data-[highlighted]:bg-slate-100 data-[disabled]:opacity-50"
                    >
                      <span aria-hidden="true" className="w-4">
                        {visible.includes(column.key) ? "✓" : ""}
                      </span>
                      {column.label}
                    </DropdownMenu.CheckboxItem>
                  ))}
                </div>
                <DropdownMenu.Item
                  onClick={() => setVisible(columns.map((column) => column.key))}
                  className="mt-2 w-full rounded bg-blue-50 py-2 text-xs font-bold text-blue-950 hover:bg-blue-100"
                >
                  Show all
                </DropdownMenu.Item>
              </DropdownMenu.Content>
            </DropdownMenu.Portal>
          </DropdownMenu.Root>
          {reportContext ? (
            <div className="flex flex-wrap items-center gap-2">
              {selectedRows.length > 0 && (
                <span className="text-xs font-semibold">{selectedRows.length} selected</span>
              )}
              {(["Excel", "PDF", "CSV"] as const).map((format) => (
                <WorkspaceButton
                  key={format}
                  icon={Download}
                  disabled={!!exporting || !exportRows.length}
                  onClick={() => void downloadTable(format)}
                >
                  {exporting === format ? "Preparing…" : format}
                </WorkspaceButton>
              ))}
            </div>
          ) : (
            <div className="flex min-w-0 max-w-full flex-wrap gap-2 max-sm:w-full max-sm:[&>button]:grow">
              <WorkspaceButton
                icon={Download}
                disabled={!exportRows.length}
                onClick={() => void downloadTable("CSV")}
              >
                {selectedRows.length
                  ? "Download Selected (" + selectedRows.length + ")"
                  : "Download CSV"}
              </WorkspaceButton>
              <WorkspaceButton icon={Printer} onClick={() => window.print()}>
                Print / PDF
              </WorkspaceButton>
            </div>
          )}
        </div>{" "}
        {exportError && (
          <p role="alert" className="w-full text-sm text-rose-700">
            {exportError}
          </p>
        )}
        {query || Object.values(activeFilters).some(Boolean) ? (
          <WorkspaceButton
            icon={FilterX}
            onClick={() => {
              setQuery("");
              setActiveFilters({});
              onFiltersChange?.({});
              setPage(1);
            }}
          >
            Reset
          </WorkspaceButton>
        ) : null}
      </div>
      {pageRows.length > 0 && (
        <div className="flex min-w-0 flex-wrap items-center gap-2 border-b border-slate-200 bg-slate-50 px-3 py-2 lg:hidden print:hidden">
          <label className="inline-flex min-h-11 items-center gap-2 text-xs font-semibold text-slate-700">
            <input
              type="checkbox"
              className="size-5 accent-brand-600"
              aria-label="Select page records"
              checked={allSelected}
              onChange={togglePage}
            />
            All on page
          </label>
          <div className="flex min-w-0 flex-[1_1_12rem] gap-2">
            <ChoiceSelect
              aria-label="Sort by"
              value={sort?.key ?? ""}
              options={[
                { value: "", label: "Sort by" },
                ...displayedColumns.map(({ key, label }) => ({ value: key, label })),
              ]}
              onValueChange={(key) => {
                setSort(key ? { key, descending: false } : null);
                setPage(1);
              }}
              className="min-w-0 flex-1"
            />
            <button
              type="button"
              disabled={!sort}
              aria-label={sort?.descending ? "Sort ascending" : "Sort descending"}
              className="grid size-11 shrink-0 place-items-center rounded-xl border border-slate-200 bg-white text-slate-800 disabled:text-slate-400"
              onClick={() => {
                setSort((current) =>
                  current ? { ...current, descending: !current.descending } : null,
                );
                setPage(1);
              }}
            >
              {sort?.descending ? (
                <ArrowDown size={17} aria-hidden />
              ) : (
                <ArrowUp size={17} aria-hidden />
              )}
            </button>
          </div>
        </div>
      )}
      <div
        className="max-h-[65vh] overflow-auto print:max-h-none print:overflow-visible max-lg:max-h-none"
        tabIndex={0}
        role="region"
        aria-label="Records table"
      >
        <table className="teacher-records teacher-sortable w-full min-w-[760px] border-collapse">
          <thead className="sticky top-0 z-10 bg-slate-50">
            <tr className="border-b border-slate-200 bg-slate-50 text-left">
              <th className="w-12 px-3 py-3">
                <input
                  aria-label="Select current page"
                  type="checkbox"
                  checked={allSelected}
                  onChange={togglePage}
                  className="accent-slate-900"
                />
              </th>
              {displayedColumns.map((column) => (
                <th
                  key={column.key}
                  scope="col"
                  aria-sort={
                    sort?.key === column.key
                      ? sort.descending
                        ? "descending"
                        : "ascending"
                      : "none"
                  }
                  className="whitespace-nowrap px-3 py-3 text-[10px] font-extrabold uppercase text-slate-500"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setSort((current) => ({
                        key: column.key,
                        descending: current?.key === column.key && !current.descending,
                      }));
                      setPage(1);
                    }}
                    className="inline-flex min-h-11 items-center gap-2 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600"
                  >
                    {column.label}
                    {sort?.key === column.key ? (
                      sort.descending ? (
                        <ArrowDown size={13} aria-hidden="true" />
                      ) : (
                        <ArrowUp size={13} aria-hidden="true" />
                      )
                    ) : (
                      <ArrowUpDown size={13} aria-hidden="true" />
                    )}
                  </button>
                </th>
              ))}
              {onOpen ? (
                <th className="px-3 py-3 text-[10px] font-extrabold uppercase text-slate-500">
                  Action
                </th>
              ) : null}
            </tr>
          </thead>
          <tbody>
            {pageRows.length ? (
              pageRows.map((row) => (
                <tr
                  key={row.id}
                  className={cn(
                    "border-b border-slate-100 last:border-0 hover:bg-blue-50/50",
                    onOpen && "cursor-pointer",
                  )}
                  onClick={(event) => {
                    if (onOpen && !(event.target as HTMLElement).closest("button,input,a"))
                      onOpen(row);
                  }}
                >
                  <td data-label="Select record" className="px-3 py-3">
                    <input
                      aria-label={`Select ${String(
                        row[displayedColumns[0]?.key as keyof Row] ?? "record",
                      )}`}
                      type="checkbox"
                      checked={selected.includes(row.id)}
                      onChange={() =>
                        setSelected((current) =>
                          current.includes(row.id)
                            ? current.filter((id) => id !== row.id)
                            : [...current, row.id],
                        )
                      }
                      className="accent-slate-900"
                    />
                  </td>
                  {displayedColumns.map((column) => (
                    <td
                      key={column.key}
                      data-label={column.label}
                      className="px-3 py-3 text-xs font-semibold text-slate-700"
                    >
                      {column.render ? column.render(row) : String(row[column.key] ?? "—")}
                    </td>
                  ))}
                  {onOpen ? (
                    <td data-label="Action" className="px-3 py-3">
                      <button
                        onClick={() => onOpen(row)}
                        className="text-xs font-extrabold text-blue-950 hover:underline"
                      >
                        View details
                      </button>
                    </td>
                  ) : null}
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={displayedColumns.length + 2} className="px-4 py-12">
                  <div className="grid place-items-center gap-2 text-center">
                    <FileWarning size={24} className="text-slate-400" />
                    <strong className="text-sm text-slate-800">
                      {query.trim() || Object.values(activeFilters).some(Boolean)
                        ? "No matching records"
                        : "No records available"}
                    </strong>
                    <span className="text-xs text-slate-500">
                      {query.trim() || Object.values(activeFilters).some(Boolean)
                        ? "Change or reset the current search and filters."
                        : "Records will appear here when they are available for this scope."}
                    </span>
                  </div>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <div className="flex flex-col gap-3 border-t border-slate-100 px-4 py-3 text-xs font-semibold text-slate-500 sm:flex-row sm:items-center sm:justify-between">
        <span>
          {selectedRows.length ? `${selectedRows.length} selected · ` : ""}Showing{" "}
          {filtered.length ? (currentPage - 1) * pageSize + 1 : 0}-
          {Math.min(currentPage * pageSize, filtered.length)} of {filtered.length}
        </span>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex min-w-0 items-center gap-2">
            Rows
            <ChoiceSelect
              compact
              aria-label="Rows per page"
              value={String(pageSize)}
              onValueChange={(size) => {
                setPageSize(Number(size));
                setPage(1);
              }}
              options={["5", "10", "25", "50"].map((value) => ({ value, label: value }))}
              className="w-20"
            />
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              aria-label="Previous page"
              disabled={currentPage === 1}
              onClick={() => setPage(Math.max(1, currentPage - 1))}
              className="grid h-11 w-11 place-items-center rounded border border-slate-200 disabled:opacity-40"
            >
              <ChevronLeft size={15} />
            </button>
            <strong className="min-w-12 text-center text-slate-700">
              {currentPage} / {totalPages}
            </strong>
            <button
              aria-label="Next page"
              disabled={currentPage === totalPages}
              onClick={() => setPage(Math.min(totalPages, currentPage + 1))}
              className="grid h-11 w-11 place-items-center rounded border border-slate-200 disabled:opacity-40"
            >
              <ChevronRight size={15} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function WorkspaceDialog({
  open,
  title,
  children,
  onClose,
}: {
  open: boolean;
  title: string;
  children: ReactNode;
  onClose: () => void;
}) {
  if (!open) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-[80] grid place-items-center bg-slate-950/50 p-4 backdrop-blur-sm"
    >
      <div className="max-h-[88vh] w-full max-w-4xl overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-2xl">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white px-5 py-4">
          <h2 className="text-base font-extrabold text-slate-950">{title}</h2>
          <button
            aria-label="Close dialog"
            onClick={onClose}
            className="grid h-8 w-8 place-items-center rounded hover:bg-slate-100"
          >
            <X size={17} />
          </button>
        </div>
        <div className="p-5">{children}</div>
        <div className="sticky bottom-0 flex justify-end border-t border-slate-200 bg-white px-5 py-3">
          <WorkspaceButton onClick={onClose}>Done</WorkspaceButton>
        </div>
      </div>
    </div>
  );
}

export function WorkspaceDetails({ rows }: { rows: Array<[string, ReactNode]> }) {
  return (
    <div className="grid min-w-0 grid-cols-1 overflow-hidden rounded-md border border-slate-200 [overflow-wrap:anywhere] sm:grid-cols-2">
      {rows.map(([label, value]) => (
        <div
          key={label}
          className="border-b border-slate-100 p-4 last:border-0 sm:border-r sm:nth-[2n]:border-r-0"
        >
          <span className="text-[10px] font-extrabold uppercase text-slate-400">{label}</span>
          <strong className="mt-1.5 block text-sm font-bold text-slate-900">{value}</strong>
        </div>
      ))}
    </div>
  );
}
