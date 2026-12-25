import {
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  MapPin,
  Plus,
  Printer,
  RefreshCw,
  Search,
  Users,
} from "lucide-react";
import { type FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Link, useParams } from "react-router-dom";
import { createAcademicRoom } from "../../academic-planning/api/academic-planning.api";
import { Badge } from "../../../shared/ui/badge";
import { Button } from "../../../shared/ui/button";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../../../shared/ui/dialog";
import { Input } from "../../../shared/ui/input";
import { Label } from "../../../shared/ui/label";
import { ErrorState, LoadingState } from "../../../shared/ui/page-state";
import { ServerPagination } from "../../../shared/ui/server-pagination";
import { hasSessionPermission } from "../../session/api/session.api";
import { useSession } from "../../session/model/session-provider";
import { useSelectedCampus } from "../../tenant-settings/model/selected-campus-provider";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../../../shared/ui/table";
import {
  getAllCurrentExaminationSeats,
  getExaminationEvent,
  getExaminationLogistics,
  generateExaminationSeating,
  saveExaminationLogistics,
} from "../api/examinations.api";
import type {
  ExaminationEvent,
  ExaminationLogisticsWorkspace,
  ExaminationPaper,
  ExaminationSeat,
} from "../model/examinations.types";
import { formatExamDate } from "../model/date-format";
import { ExaminationSelect } from "./examination-select";

const pageSizeDefault = 50;

export function ExaminationLogisticsPage() {
  const { eventId = "", paperId = "" } = useParams();
  const { session } = useSession();
  const { selectedCampus } = useSelectedCampus();
  const canManage = Boolean(
    session && hasSessionPermission(session, "academics.examination.manage"),
  );
  const canManageRooms = Boolean(
    session &&
      (["TENANT_ADMIN", "ADMIN"].includes(session.user.role ?? "") ||
        hasSessionPermission(session, "academics.timetable.manage")),
  );
  const [event, setEvent] = useState<ExaminationEvent | null>(null);
  const [workspace, setWorkspace] = useState<ExaminationLogisticsWorkspace | null>(null);
  const [roomSelection, setRoomSelection] = useState<string[]>([]);
  const [invigilatorSelection, setInvigilatorSelection] = useState<string[] | null>(null);
  const [evaluatorSelection, setEvaluatorSelection] = useState<string[] | null>(null);
  const [search, setSearch] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(pageSizeDefault);
  const [staffSearchInput, setStaffSearchInput] = useState("");
  const [staffSearch, setStaffSearch] = useState("");
  const [staffPage, setStaffPage] = useState(1);
  const [staffPageSize, setStaffPageSize] = useState(25);
  const [evaluatorPage, setEvaluatorPage] = useState(1);
  const [evaluatorPageSize, setEvaluatorPageSize] = useState(25);
  const [hallTickets, setHallTickets] = useState<ExaminationSeat[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [roomFormOpen, setRoomFormOpen] = useState(false);
  const [roomForm, setRoomForm] = useState({
    code: "",
    name: "",
    roomType: "CLASSROOM",
    capacity: "",
  });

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
        getExaminationLogistics({
          eventId,
          paperId,
          search,
          page,
          pageSize,
          includeStaff: true,
          staffSearch,
          staffPage,
          staffPageSize,
          evaluatorPage,
          evaluatorPageSize,
        }),
      ]);
      setEvent(nextEvent);
      setWorkspace(nextWorkspace);
      setInvigilatorSelection(
        (current) => current ?? [...(nextWorkspace.plan?.invigilatorEmployeeIds ?? [])],
      );
      setEvaluatorSelection(
        (current) => current ?? [...(nextWorkspace.plan?.evaluatorEmployeeIds ?? [])],
      );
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
  }, [
    eventId,
    evaluatorPage,
    evaluatorPageSize,
    page,
    pageSize,
    paperId,
    search,
    staffPage,
    staffPageSize,
    staffSearch,
  ]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    setRoomSelection([]);
    setInvigilatorSelection(null);
    setEvaluatorSelection(null);
    setHallTickets(null);
    setPage(1);
    setStaffPage(1);
    setEvaluatorPage(1);
  }, [eventId, paperId]);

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

  const saveNewRoom = async (submitEvent: FormEvent<HTMLFormElement>) => {
    submitEvent.preventDefault();
    if (!event?.campusId || !canManageRooms) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const room = await createAcademicRoom({
        campusId: event.campusId,
        code: roomForm.code.trim(),
        name: roomForm.name.trim(),
        roomType: roomForm.roomType,
        capacity: Number(roomForm.capacity),
      });
      setRoomSelection((current) => [...new Set([...current, room.id])]);
      setNotice(
        `${room.name} added to ${
          selectedCampus?.id === event.campusId ? selectedCampus.name : "the examination campus"
        }. Select Save room allocation to reserve it.`,
      );
      setRoomForm({ code: "", name: "", roomType: "CLASSROOM", capacity: "" });
      setRoomFormOpen(false);
      await load();
    } catch (value) {
      setError(value instanceof Error ? value.message : "Unable to add the campus room.");
    } finally {
      setBusy(false);
    }
  };

  const saveStaffAssignments = async () => {
    if (
      !workspace ||
      (event?.mode === "ON_CAMPUS" && !workspace.plan) ||
      invigilatorSelection === null ||
      evaluatorSelection === null
    )
      return;
    setBusy(true);
    setNotice(null);
    setError(null);
    try {
      const saved = await saveExaminationLogistics({
        eventId,
        paperId,
        roomIds: workspace.plan?.roomIds ?? [],
        invigilatorEmployeeIds: invigilatorSelection,
        evaluatorEmployeeIds: evaluatorSelection,
        ...(workspace.plan ? { expectedVersion: workspace.plan.version } : {}),
      });
      setInvigilatorSelection([...saved.invigilatorEmployeeIds]);
      setEvaluatorSelection([...saved.evaluatorEmployeeIds]);
      setNotice("Invigilator and evaluator assignments saved.");
      await load();
    } catch (value) {
      setError(value instanceof Error ? value.message : "Unable to save examination staff.");
    } finally {
      setBusy(false);
    }
  };

  const printAllHallTickets = async () => {
    if (!workspace?.seatingCurrent || workspace.seats.total < 1) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const seats = await getAllCurrentExaminationSeats(eventId, paperId);
      setHallTickets(seats);
    } catch (value) {
      setError(value instanceof Error ? value.message : "Unable to load hall tickets.");
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (!hallTickets) return;
    const clear = () => setHallTickets(null);
    window.addEventListener("afterprint", clear, { once: true });
    const printTimer = window.setTimeout(() => window.print(), 50);
    return () => {
      window.clearTimeout(printTimer);
      window.removeEventListener("afterprint", clear);
    };
  }, [hallTickets]);

  const toggleStaff = (employeeId: string, duty: "INVIGILATOR" | "EVALUATOR") => {
    const other = duty === "INVIGILATOR" ? evaluatorSelection : invigilatorSelection;
    if (other?.includes(employeeId)) {
      setError("Remove this person from the other examination duty first.");
      return;
    }
    const update = duty === "INVIGILATOR" ? setInvigilatorSelection : setEvaluatorSelection;
    update((current) => {
      const selected = current ?? [];
      return selected.includes(employeeId)
        ? selected.filter((id) => id !== employeeId)
        : [...selected, employeeId];
    });
    setError(null);
    setNotice(null);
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
    <>
      {hallTickets
        ? createPortal(
            <HallTicketSheet
              campusName={selectedCampus?.id === event.campusId ? selectedCampus.name : undefined}
              eventName={event.name}
              paper={paper}
              seats={hallTickets}
            />,
            document.body,
          )
        : null}
      <main className="space-y-5 pb-10">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <Link
              to="/admin/examinations"
              className="mb-2 inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:underline"
            >
              <ArrowLeft size={14} /> Examination Management
            </Link>
            <h1 className="text-xl font-bold text-slate-950">
              {event.mode === "ON_CAMPUS" ? "Rooms and seating" : "Staff assignments"}
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              {event.name} · {paperLabel(paper)} · {formatExamDate(paper.examDate)} ·{" "}
              {formatTime(paper.startTime)}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => void load()}
              disabled={loading || busy}
            >
              <RefreshCw /> Refresh
            </Button>
            {event.mode === "ON_CAMPUS" && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => void printAllHallTickets()}
                disabled={busy || !workspace.seatingCurrent || !workspace.seats.total}
              >
                <Printer /> Print all hall tickets
              </Button>
            )}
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

        {event.mode === "ON_CAMPUS" && (
          <>
            {" "}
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
          </>
        )}

        <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-semibold text-slate-900">Invigilators and evaluators</h2>
              <p className="mt-1 text-sm text-slate-500">
                Active staff at this campus only. Evaluators must be teaching staff; one person
                cannot hold both duties or cover overlapping papers.
              </p>
            </div>
            <span className="text-xs text-slate-500">
              {invigilatorSelection?.length ?? 0} invigilators · {evaluatorSelection?.length ?? 0}{" "}
              evaluators
            </span>
          </div>
          <form
            className="flex flex-wrap gap-2"
            onSubmit={(submitEvent) => {
              submitEvent.preventDefault();
              setStaffSearch(staffSearchInput.trim());
              setStaffPage(1);
              setEvaluatorPage(1);
            }}
          >
            <Label htmlFor="exam-staff-search" className="sr-only">
              Search campus staff
            </Label>
            <Input
              id="exam-staff-search"
              value={staffSearchInput}
              onChange={(changeEvent) => setStaffSearchInput(changeEvent.target.value)}
              placeholder="Find staff by name or employee no."
              className="w-72"
            />
            <Button type="submit" variant="outline" disabled={loading}>
              Search staff
            </Button>
          </form>
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="space-y-3">
              <StaffAssignmentList
                title="Invigilators"
                staff={workspace.availableStaff.items}
                selectedIds={invigilatorSelection ?? []}
                otherSelectedIds={evaluatorSelection ?? []}
                busy={busy || loading || !canManage || !allocationOpen}
                onToggle={(id) => toggleStaff(id, "INVIGILATOR")}
              />
              {!workspace.availableStaff.items.length ? (
                <p className="text-sm text-slate-500">No active staff match this search.</p>
              ) : null}
              <ServerPagination
                page={workspace.availableStaff.page}
                pageSize={workspace.availableStaff.pageSize}
                total={workspace.availableStaff.total}
                onPageChange={setStaffPage}
                onPageSizeChange={(size) => {
                  setStaffPageSize(size);
                  setStaffPage(1);
                }}
              />
            </div>
            <div className="space-y-3">
              <StaffAssignmentList
                title="Evaluators"
                staff={workspace.availableEvaluators.items}
                selectedIds={evaluatorSelection ?? []}
                otherSelectedIds={invigilatorSelection ?? []}
                busy={busy || loading || !canManage || !allocationOpen}
                onToggle={(id) => toggleStaff(id, "EVALUATOR")}
              />
              {!workspace.availableEvaluators.items.length ? (
                <p className="text-sm text-slate-500">No teaching staff match this search.</p>
              ) : null}
              <ServerPagination
                page={workspace.availableEvaluators.page}
                pageSize={workspace.availableEvaluators.pageSize}
                total={workspace.availableEvaluators.total}
                onPageChange={setEvaluatorPage}
                onPageSizeChange={(size) => {
                  setEvaluatorPageSize(size);
                  setEvaluatorPage(1);
                }}
              />
            </div>
          </div>
          <div className="flex justify-end border-t border-slate-100 pt-3">
            <Button
              onClick={() => void saveStaffAssignments()}
              disabled={
                busy ||
                !canManage ||
                !allocationOpen ||
                (event.mode === "ON_CAMPUS" && !workspace.plan)
              }
            >
              Save staff assignments
            </Button>
          </div>
        </section>

        {event.mode === "ON_CAMPUS" && (
          <>
            {" "}
            <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="font-semibold text-slate-900">Assign examination rooms</h2>
                  <p className="mt-1 text-sm text-slate-500">
                    The selected room capacity must cover every active candidate. Overlapping papers
                    cannot reserve the same room.
                  </p>
                </div>
                {canManageRooms && selectedCampus ? (
                  <Button variant="outline" onClick={() => setRoomFormOpen(true)} disabled={busy}>
                    <Plus /> Add room
                  </Button>
                ) : null}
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
                  No active rooms are configured at this campus. Add a room to continue with
                  seating.
                </div>
              )}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
                <p
                  className={`text-sm ${hasEnoughCapacity ? "text-emerald-700" : "text-amber-700"}`}
                >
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
            <Dialog open={roomFormOpen} onOpenChange={setRoomFormOpen}>
              <DialogContent className="max-w-xl">
                <DialogHeader>
                  <DialogTitle>Add examination room</DialogTitle>
                  <p className="mt-1 text-sm text-slate-500">
                    Room details are saved to the selected campus and can be reused for other exams.
                  </p>
                </DialogHeader>
                <form onSubmit={(submitEvent) => void saveNewRoom(submitEvent)}>
                  <DialogBody>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="space-y-1">
                        <Label htmlFor="exam-room-code">Room code</Label>
                        <Input
                          id="exam-room-code"
                          value={roomForm.code}
                          onChange={(changeEvent) =>
                            setRoomForm((current) => ({
                              ...current,
                              code: changeEvent.target.value,
                            }))
                          }
                          required
                          maxLength={40}
                          autoComplete="off"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="exam-room-name">Room name</Label>
                        <Input
                          id="exam-room-name"
                          value={roomForm.name}
                          onChange={(changeEvent) =>
                            setRoomForm((current) => ({
                              ...current,
                              name: changeEvent.target.value,
                            }))
                          }
                          required
                          maxLength={120}
                          autoComplete="off"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="exam-room-type">Room type</Label>
                        <ExaminationSelect
                          id="exam-room-type"
                          className="w-full"
                          icon={<MapPin size={16} />}
                          menuLabel="Room category"
                          value={roomForm.roomType}
                          onValueChange={(value) =>
                            setRoomForm((current) => ({
                              ...current,
                              roomType: value,
                            }))
                          }
                          options={[
                            { value: "CLASSROOM", label: "Classroom" },
                            { value: "LAB", label: "Laboratory" },
                            { value: "COMPUTER_LAB", label: "Computer laboratory" },
                            { value: "AUDITORIUM", label: "Auditorium" },
                            { value: "SEMINAR_HALL", label: "Seminar hall" },
                            { value: "PLAYGROUND", label: "Playground" },
                            { value: "OTHER", label: "Other" },
                          ]}
                        />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="exam-room-capacity">Seat capacity</Label>
                        <Input
                          id="exam-room-capacity"
                          type="number"
                          min={1}
                          step={1}
                          value={roomForm.capacity}
                          onChange={(changeEvent) =>
                            setRoomForm((current) => ({
                              ...current,
                              capacity: changeEvent.target.value,
                            }))
                          }
                          required
                        />
                      </div>
                    </div>
                  </DialogBody>
                  <DialogFooter>
                    <Button type="button" variant="outline" onClick={() => setRoomFormOpen(false)}>
                      Cancel
                    </Button>
                    <Button type="submit" disabled={busy || !canManageRooms || !selectedCampus}>
                      Add room
                    </Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            </Dialog>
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
                    placeholder="Name or roll number"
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
                        <TableHead>Roll no.</TableHead>
                        <TableHead>Room</TableHead>
                        <TableHead>Seat</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {workspace.seats.items.map((seat) => (
                        <TableRow key={seat.id}>
                          <TableCell className="font-medium">{seat.studentName}</TableCell>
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
          </>
        )}

        {loading && workspace ? (
          <p role="status" className="text-xs text-slate-500">
            Refreshing seating data…
          </p>
        ) : null}
      </main>
    </>
  );
}

function StaffAssignmentList({
  title,
  staff,
  selectedIds,
  otherSelectedIds,
  busy,
  onToggle,
}: {
  title: string;
  staff: ExaminationLogisticsWorkspace["availableStaff"]["items"];
  selectedIds: string[];
  otherSelectedIds: string[];
  busy: boolean;
  onToggle: (employeeId: string) => void;
}) {
  return (
    <div className="space-y-2 rounded-lg border border-slate-200 p-3">
      <h3 className="text-sm font-semibold text-slate-800">{title}</h3>
      <div className="max-h-64 space-y-1 overflow-y-auto">
        {staff.map((employee) => {
          const selected = selectedIds.includes(employee.id);
          const assignedElsewhere = otherSelectedIds.includes(employee.id);
          return (
            <label
              key={employee.id}
              className={`flex items-center gap-3 rounded-md px-2 py-2 text-sm ${assignedElsewhere ? "bg-slate-50 text-slate-400" : "hover:bg-slate-50"}`}
            >
              <input
                type="checkbox"
                checked={selected}
                onChange={() => onToggle(employee.id)}
                disabled={busy || (assignedElsewhere && !selected)}
                className="accent-brand-600"
              />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium text-slate-800">
                  {employee.fullName}
                </span>
                <span className="block text-xs text-slate-500">
                  {employee.employeeCode} · {employee.staffType.replaceAll("_", " ")}
                </span>
              </span>
              {selected ? <Badge variant="success">Assigned</Badge> : null}
              {assignedElsewhere ? <span className="text-xs">Other duty</span> : null}
            </label>
          );
        })}
      </div>
    </div>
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

function HallTicketSheet({
  campusName,
  eventName,
  paper,
  seats,
}: {
  campusName: string | undefined;
  eventName: string;
  paper: ExaminationPaper;
  seats: ExaminationSeat[];
}) {
  const date = formatExamDate(paper.examDate);
  const start = formatTime(paper.startTime);
  return (
    <section className="exam-hall-ticket-print hidden" aria-label="Examination hall tickets">
      <style>{`
        @media print {
          @page { size: A4 portrait; margin: 10mm; }
          html, body { height: auto !important; overflow: visible !important; background: white !important; }
          body > :not(.exam-hall-ticket-print) { display: none !important; }
          .exam-hall-ticket-print {
            display: grid !important;
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 3mm;
            padding-inline: 1mm;
            color: #172c48;
            font-size: 9pt;
            line-height: 1.35;
            overflow-wrap: anywhere;
          }
          .exam-hall-ticket {
            break-inside: avoid;
            padding: 3.5mm;
            border: 0.75pt solid #8294a9;
            border-top: 2pt solid #0d7161;
            border-radius: 2mm;
          }
        }
      `}</style>
      {seats.map((seat) => {
        const group =
          paper.classId && paper.classId === seat.classId
            ? [paper.className, paper.sectionId === seat.sectionId ? paper.sectionName : null]
                .filter(Boolean)
                .join(" · ")
            : "";
        return (
          <article key={seat.id} className="exam-hall-ticket">
            <header className="flex items-start justify-between gap-2">
              <h2 className="shrink-0 font-extrabold uppercase tracking-wide text-emerald-800">
                Hall ticket
              </h2>
              {campusName ? <span className="text-right font-semibold">{campusName}</span> : null}
            </header>
            <p className="mt-1">{eventName}</p>
            <p className="font-bold">{paperLabel(paper)}</p>
            <p>
              {date} · {start} · {paper.durationMinutes} min
            </p>
            <div className="mt-2 border-t border-slate-300 pt-1">
              <p>
                Candidate: <strong>{seat.studentName}</strong>
              </p>
              <p>Registration no.: {seat.registrationNumber}</p>
              <div className="flex flex-wrap justify-between gap-x-2">
                <span>Roll no.: {seat.rollNumber || "—"}</span>
                {group ? <span>{group}</span> : null}
              </div>
            </div>
            <div className="mt-2 flex items-start justify-between gap-3 border-t border-slate-300 pt-1">
              <span className="min-w-0">
                Room: <strong>{seat.roomName}</strong>
              </span>
              <span className="max-w-[50%] shrink-0">
                Seat: <strong>{seat.seatLabel}</strong>
              </span>
            </div>
          </article>
        );
      })}
    </section>
  );
}

function paperLabel(paper: ExaminationPaper) {
  return `${paper.subjectName?.trim() || "Paper"} · ${paper.maximumMarks} marks`;
}

function formatTime(value: string) {
  const [hours, minutes] = value.split(":").map(Number);
  if (!Number.isInteger(hours) || !Number.isInteger(minutes)) return value;
  return new Date(2000, 0, 1, hours, minutes).toLocaleTimeString("en-IN", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}
