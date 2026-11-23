import {
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  MapPin,
  Printer,
  RefreshCw,
  Search,
  Users,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Badge } from "../../../shared/ui/badge";
import { Button } from "../../../shared/ui/button";
import { Input } from "../../../shared/ui/input";
import { Label } from "../../../shared/ui/label";
import { ErrorState, LoadingState } from "../../../shared/ui/page-state";
import { ServerPagination } from "../../../shared/ui/server-pagination";
import { hasSessionPermission } from "../../session/api/session.api";
import { useSession } from "../../session/model/session-provider";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../../../shared/ui/table";
import {
  getExaminationEvent,
  getExaminationLogistics,
  generateExaminationSeating,
  saveExaminationLogistics,
} from "../api/examinations.api";
import type {
  ExaminationEvent,
  ExaminationLogisticsWorkspace,
  ExaminationPaper,
} from "../model/examinations.types";

const pageSizeDefault = 50;

export function ExaminationLogisticsPage() {
  const { eventId = "", paperId = "" } = useParams();
  const { session } = useSession();
  const canManage = Boolean(
    session && hasSessionPermission(session, "academics.examination.manage"),
  );
  const [event, setEvent] = useState<ExaminationEvent | null>(null);
  const [workspace, setWorkspace] = useState<ExaminationLogisticsWorkspace | null>(null);
  const [roomSelection, setRoomSelection] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(pageSizeDefault);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const paper = useMemo(
    () => event?.papers.find((item) => item.id === paperId) ?? null,
    [event, paperId],
  );
  const roomCapacity = useMemo(
    () =>
      workspace?.rooms
        .filter((room) => roomSelection.includes(room.id))
        .reduce((total, room) => total + room.capacity, 0) ?? 0,
    [roomSelection, workspace?.rooms],
  );
  const hasEnoughCapacity = Boolean(
    workspace && roomSelection.length && roomCapacity >= workspace.activeCandidateCount,
  );
  const allocationOpen = Boolean(event && ["VALIDATED", "PUBLISHED"].includes(event.status));

  const load = useCallback(async () => {
    if (!eventId || !paperId) {
      setError("The examination and paper in this link are incomplete.");
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const eventWorkspace = await getExaminationEvent(eventId);
      const [nextEvent, nextWorkspace] = await Promise.all([
        Promise.resolve(eventWorkspace.event),
        getExaminationLogistics({ eventId, paperId, search, page, pageSize }),
      ]);
      setEvent(nextEvent);
      setWorkspace(nextWorkspace);
      setRoomSelection((current) => {
        if (nextWorkspace.plan && current.length === 0) return [...nextWorkspace.plan.roomIds];
        if (
          current.length &&
          current.every((id) => nextWorkspace.rooms.some((room) => room.id === id))
        )
          return current;
        return [...(nextWorkspace.plan?.roomIds ?? [])];
      });
    } catch (value) {
      setError(
        value instanceof Error ? value.message : "Unable to load examination room planning.",
      );
    } finally {
      setLoading(false);
    }
  }, [eventId, page, pageSize, paperId, search]);

  useEffect(() => {
    void load();
  }, [load]);

  const saveRooms = async () => {
    if (!workspace || !roomSelection.length) return;
    setBusy(true);
    setNotice(null);
    setError(null);
    try {
      await saveExaminationLogistics({
        eventId,
        paperId,
        roomIds: roomSelection,
        ...(workspace.plan ? { expectedVersion: workspace.plan.version } : {}),
      });
      setNotice(
        "Room allocation saved. Generate seating again if the roster or room selection changed.",
      );
      await load();
    } catch (value) {
      setError(value instanceof Error ? value.message : "Unable to save the room allocation.");
    } finally {
      setBusy(false);
    }
  };

  const generateSeating = async () => {
    if (!workspace?.plan) return;
    setBusy(true);
    setNotice(null);
    setError(null);
    try {
      await generateExaminationSeating({
        eventId,
        paperId,
        expectedVersion: workspace.plan.version,
      });
      setPage(1);
      setNotice("Seating plan generated from the current frozen candidate roster.");
      await load();
    } catch (value) {
      setError(value instanceof Error ? value.message : "Unable to generate the seating plan.");
    } finally {
      setBusy(false);
    }
  };

  const applySearch = () => {
    setSearch(searchInput.trim());
    setPage(1);
  };

  const toggleRoom = (roomId: string) => {
    setRoomSelection((current) =>
      current.includes(roomId) ? current.filter((id) => id !== roomId) : [...current, roomId],
    );
    setNotice(null);
  };

  if (loading && !workspace) return <LoadingState label="Loading examination logistics" />;
  if (error && !workspace) return <ErrorState message={error} retry={() => void load()} />;
  if (!event || !workspace || !paper)
    return (
      <ErrorState
        message={error ?? "This paper is no longer part of the selected examination."}
        retry={() => void load()}
      />
    );

  return (
    <main className="space-y-5 pb-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            to="/admin/examinations"
            className="mb-2 inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:underline"
          >
            <ArrowLeft size={14} /> Examination Management
          </Link>
          <h1 className="text-xl font-bold text-slate-950">Rooms and seating</h1>
          <p className="mt-1 text-sm text-slate-500">
            {event.name} · {paperLabel(paper)} · {paper.examDate} · {formatTime(paper.startTime)}
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => void load()}
            disabled={loading || busy}
          >
            <RefreshCw /> Refresh
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => window.print()}
            disabled={!workspace.seatingCurrent || !workspace.seats.total}
          >
            <Printer /> Print current page
          </Button>
        </div>
      </div>

      {error ? (
        <div
          role="alert"
          className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
        >
          {error}
        </div>
      ) : null}
      {notice ? (
        <div
          role="status"
          className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
        >
          {notice}
        </div>
      ) : null}

      <section className="grid gap-3 sm:grid-cols-3">
        <SummaryTile
          icon={<Users size={17} />}
          label="Frozen candidates"
          value={workspace.activeCandidateCount}
        />
        <SummaryTile
          icon={<MapPin size={17} />}
          label="Selected seat capacity"
          value={roomCapacity}
        />
        <SummaryTile
          icon={<CalendarDays size={17} />}
          label="Seating plan"
          value={workspace.seatingCurrent ? "Current" : "Needs generation"}
          positive={workspace.seatingCurrent}
        />
      </section>

      <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div>
          <h2 className="font-semibold text-slate-900">Assign examination rooms</h2>
          <p className="mt-1 text-sm text-slate-500">
            The selected room capacity must cover every active candidate. Overlapping papers cannot
            reserve the same room.
          </p>
        </div>
        {workspace.rooms.length ? (
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {workspace.rooms.map((room) => {
              const checked = roomSelection.includes(room.id);
              return (
                <label
                  key={room.id}
                  className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition ${checked ? "border-brand-500 bg-brand-50" : "border-slate-200 hover:bg-slate-50"}`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleRoom(room.id)}
                    disabled={busy || !canManage || !allocationOpen}
                    className="mt-1 accent-brand-600"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold text-slate-900">{room.name}</span>
                    <span className="mt-1 block text-xs text-slate-500">
                      {room.code} · {room.roomType || "Room"} · {room.capacity} seats
                    </span>
                  </span>
                  {checked ? <Badge variant="success">Selected</Badge> : null}
                </label>
              );
            })}
          </div>
        ) : (
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
            No active rooms are configured at this campus. Add rooms in Academic Setup before
            continuing.
          </div>
        )}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
          <p className={`text-sm ${hasEnoughCapacity ? "text-emerald-700" : "text-amber-700"}`}>
            {hasEnoughCapacity
              ? `${roomCapacity} seats available for ${workspace.activeCandidateCount} candidates.`
              : `${Math.max(0, workspace.activeCandidateCount - roomCapacity)} more seats are required.`}
          </p>
          <div className="flex gap-2">
            <Button
              variant="outline"
              onClick={() => void saveRooms()}
              disabled={busy || !hasEnoughCapacity || !canManage || !allocationOpen}
            >
              Save room allocation
            </Button>
            <Button
              onClick={() => void generateSeating()}
              disabled={
                busy || !workspace.plan || !hasEnoughCapacity || !canManage || !allocationOpen
              }
            >
              <CheckCircle2 /> Generate seating
            </Button>
          </div>
        </div>
        {!canManage ? (
          <p className="text-xs text-slate-500">
            You have read-only access to examination seating.
          </p>
        ) : !allocationOpen ? (
          <p className="text-xs text-slate-500">
            Room allocation is available after the exam schedule is validated.
          </p>
        ) : null}
      </section>

      <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-semibold text-slate-900">Candidate seating</h2>
            <p className="mt-1 text-sm text-slate-500">
              {workspace.seatingCurrent
                ? `Version ${workspace.plan?.version} · ${workspace.seats.total} candidate seats`
                : "The current roster and room assignment do not have a generated seating plan."}
            </p>
          </div>
          <form
            className="flex gap-2"
            onSubmit={(submitEvent) => {
              submitEvent.preventDefault();
              applySearch();
            }}
          >
            <Label htmlFor="exam-seat-search" className="sr-only">
              Search candidates
            </Label>
            <Input
              id="exam-seat-search"
              value={searchInput}
              onChange={(changeEvent) => setSearchInput(changeEvent.target.value)}
              placeholder="Name or admission no."
              className="w-56"
            />
            <Button variant="outline" type="submit" disabled={loading}>
              <Search /> Search
            </Button>
          </form>
        </div>
        {workspace.seatingCurrent && workspace.seats.items.length ? (
          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Candidate</TableHead>
                  <TableHead>Admission no.</TableHead>
                  <TableHead>Roll no.</TableHead>
                  <TableHead>Room</TableHead>
                  <TableHead>Seat</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {workspace.seats.items.map((seat) => (
                  <TableRow key={seat.id}>
                    <TableCell className="font-medium">{seat.studentName}</TableCell>
                    <TableCell>{seat.admissionNumber}</TableCell>
                    <TableCell>{seat.rollNumber || "—"}</TableCell>
                    <TableCell>{seat.roomName}</TableCell>
                    <TableCell className="font-semibold">{seat.seatLabel}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <ServerPagination
              page={workspace.seats.page}
              pageSize={workspace.seats.pageSize}
              total={workspace.seats.total}
              onPageChange={setPage}
              onPageSizeChange={(size) => {
                setPageSize(size);
                setPage(1);
              }}
            />
          </div>
        ) : (
          <p className="rounded-lg bg-slate-50 p-4 text-sm text-slate-500">
            Generate seating to view the assigned room and seat for each candidate.
          </p>
        )}
      </section>

      {loading && workspace ? (
        <p role="status" className="text-xs text-slate-500">
          Refreshing seating data…
        </p>
      ) : null}
    </main>
  );
}

function SummaryTile({
  icon,
  label,
  value,
  positive = false,
}: {
  icon: React.ReactNode;
  label: string;
  value: string | number;
  positive?: boolean;
}) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
      <span
        className={`grid h-9 w-9 place-items-center rounded-lg ${positive ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}
      >
        {icon}
      </span>
      <span>
        <span className="block text-xs text-slate-500">{label}</span>
        <span className="block text-sm font-bold text-slate-900">{value}</span>
      </span>
    </div>
  );
}

function paperLabel(paper: ExaminationPaper) {
  return `Paper · ${paper.maximumMarks} marks`;
}

function formatTime(value: string) {
  const [hours, minutes] = value.split(":").map(Number);
  if (!Number.isInteger(hours) || !Number.isInteger(minutes)) return value;
  return new Date(2000, 0, 1, hours, minutes).toLocaleTimeString("en-IN", {
    hour: "numeric",
    minute: "2-digit",
  });
}
