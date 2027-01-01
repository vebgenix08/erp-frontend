import { ChevronLeft, ChevronRight, Search, UsersRound } from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import {
  listStudentLookupPage,
  type StudentLookupPage,
} from "../../features/students/api/students.api";
import { useSelectedAcademicYear } from "../../features/tenant-settings/model/selected-academic-year-provider";
import { useSelectedCampus } from "../../features/tenant-settings/model/selected-campus-provider";
import { Button } from "../../shared/ui/button";
import { EmptyState, ErrorState, LoadingState } from "../../shared/ui/page-state";
import { Input } from "../../shared/ui/input";
import { ModernSelect } from "../../shared/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../../shared/ui/table";

const pageSizes = [10, 20, 50] as const;
const parsePositiveInteger = (value: string | null, fallback: number) => {
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : fallback;
};

const statusLabel = (status: string) => status[0] + status.slice(1).toLowerCase();

export function RoleWorkspaceStudentsPage() {
  const { selectedCampus } = useSelectedCampus();
  const { selectedAcademicYear } = useSelectedAcademicYear();
  const [query, setQuery] = useSearchParams();
  const search = query.get("search") ?? "";
  const status = query.get("status") ?? "";
  const page = parsePositiveInteger(query.get("page"), 1);
  const requestedPageSize = parsePositiveInteger(query.get("pageSize"), 20);
  const pageSize = pageSizes.includes(requestedPageSize as (typeof pageSizes)[number])
    ? requestedPageSize
    : 20;
  const [draftSearch, setDraftSearch] = useState(search);
  const [result, setResult] = useState<StudentLookupPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!selectedCampus || !selectedAcademicYear) {
      setResult(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const pageResult = await listStudentLookupPage({
        campusId: selectedCampus.id,
        academicYearId: selectedAcademicYear.id,
        ...(status
          ? { status: status as "ACTIVE" | "INACTIVE" | "GRADUATED" | "TRANSFERRED" }
          : {}),
        ...(search ? { search } : {}),
        page,
        pageSize,
      });
      setResult(pageResult);
    } catch (value) {
      setError(value instanceof Error ? value.message : "Unable to load the student lookup.");
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, search, selectedAcademicYear, selectedCampus, status]);

  useEffect(() => {
    setDraftSearch(search);
  }, [search]);

  useEffect(() => {
    void load();
  }, [load]);

  function updateQuery(values: Record<string, string | number>) {
    const next = new URLSearchParams(query);
    for (const [key, value] of Object.entries(values)) {
      if (value === "") next.delete(key);
      else next.set(key, String(value));
    }
    if (!("page" in values)) next.set("page", "1");
    setQuery(next, { replace: true });
  }

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    updateQuery({ search: draftSearch.trim() });
  }

  if (!selectedCampus || !selectedAcademicYear) {
    return (
      <EmptyState
        title="Select a campus and academic year"
        description="Student lookup is limited to the campus and year selected in the top bar."
      />
    );
  }

  return (
    <section className="mx-auto max-w-6xl space-y-5 pb-10">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-brand-700">
            {selectedCampus.name} · {selectedAcademicYear.name}
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">Student lookup</h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-600">
            Search student names and view their current class and section. Personal, guardian, fee,
            attendance, and academic records are restricted to authorized roles.
          </p>
        </div>
        <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-600 shadow-sm">
          <UsersRound size={17} className="text-brand-700" />
          <span>{result?.total.toLocaleString() ?? "—"} matching students</span>
        </div>
      </header>

      <form
        onSubmit={submitSearch}
        className="flex flex-col gap-2 rounded-xl border border-slate-200 bg-white p-3 shadow-sm sm:flex-row"
      >
        <div className="relative min-w-0 flex-1">
          <Search
            size={16}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <Input
            aria-label="Search by student name"
            value={draftSearch}
            onChange={(event) => setDraftSearch(event.target.value)}
            placeholder="Search by student name"
            className="h-10 rounded-lg pl-9"
          />
        </div>
        <ModernSelect
          aria-label="Student status"
          value={status}
          onValueChange={(value) => updateQuery({ status: value })}
          className="h-10 w-full sm:w-44"
          options={[
            { label: "All statuses", value: "" },
            { label: "Active", value: "ACTIVE" },
            { label: "Inactive", value: "INACTIVE" },
            { label: "Graduated", value: "GRADUATED" },
            { label: "Transferred", value: "TRANSFERRED" },
          ]}
        />
        <Button type="submit" className="h-10 px-5">
          Search
        </Button>
        {search || status ? (
          <Button
            type="button"
            variant="outline"
            className="h-10"
            onClick={() => {
              setDraftSearch("");
              setQuery(new URLSearchParams({ page: "1", pageSize: String(pageSize) }), {
                replace: true,
              });
            }}
          >
            Clear
          </Button>
        ) : null}
      </form>

      {error ? (
        <ErrorState message={error} retry={() => void load()} />
      ) : loading ? (
        <LoadingState label="Loading student lookup" />
      ) : result?.items.length ? (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <Table className="mobile-records">
              <TableHeader>
                <TableRow className="bg-slate-50">
                  <TableHead>Student</TableHead>
                  <TableHead>Class</TableHead>
                  <TableHead>Section</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {result.items.map((student) => (
                  <TableRow key={student.id}>
                    <TableCell data-label="Student" className="font-semibold text-slate-900">
                      {student.name}
                    </TableCell>
                    <TableCell data-label="Class">{student.className}</TableCell>
                    <TableCell data-label="Section">
                      {student.sectionName ?? "Not placed"}
                    </TableCell>
                    <TableCell data-label="Status">
                      <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
                        {statusLabel(student.status)}
                      </span>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-4 py-3 text-sm text-slate-600">
            <span>
              Showing {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, result.total)} of{" "}
              {result.total.toLocaleString()}
            </span>
            <div className="flex items-center gap-2">
              <ModernSelect
                aria-label="Rows per page"
                value={String(pageSize)}
                onValueChange={(value) => updateQuery({ pageSize: Number(value), page: 1 })}
                className="h-8 w-28"
                options={pageSizes.map((size) => ({
                  label: `${size} per page`,
                  value: String(size),
                }))}
              />
              <Button
                aria-label="Previous page"
                variant="outline"
                size="icon-sm"
                disabled={page <= 1}
                onClick={() => updateQuery({ page: page - 1 })}
              >
                <ChevronLeft size={16} />
              </Button>
              <span className="min-w-20 text-center">
                Page {page} of {Math.max(1, result.totalPages)}
              </span>
              <Button
                aria-label="Next page"
                variant="outline"
                size="icon-sm"
                disabled={page >= result.totalPages}
                onClick={() => updateQuery({ page: page + 1 })}
              >
                <ChevronRight size={16} />
              </Button>
            </div>
          </div>
        </div>
      ) : (
        <EmptyState
          title="No students found"
          description="No students match this name and status in the selected campus and academic year."
        />
      )}
    </section>
  );
}
