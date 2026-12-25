import type { ExaminationPaper } from "./examinations.types";
import type { TicketCandidate } from "../api/examinations.api";
export type HallTicket = { candidate: TicketCandidate; sittings: ExaminationPaper[] };

export function assembleHallTickets(
  eventId: string,
  papers: ExaminationPaper[],
  candidates: TicketCandidate[],
  onlyPaperId?: string,
) {
  const paperIds = new Set(papers.map((p) => p.id));
  if (
    !papers.length ||
    paperIds.size !== papers.length ||
    (onlyPaperId && !paperIds.has(onlyPaperId))
  )
    throw new Error("Review the examination timetable before printing.");
  const sorted = [...papers].sort(
    (a, b) =>
      a.examDate.localeCompare(b.examDate) ||
      a.startTime.localeCompare(b.startTime, undefined, { numeric: true }),
  );
  const tickets: HallTicket[] = [];
  const people = new Set<string>(),
    roster = new Set<string>();
  for (const candidate of candidates) {
    if (
      candidate.eventId !== eventId ||
      candidate.status !== "ACTIVE" ||
      !candidate.id ||
      !candidate.studentId ||
      people.has(candidate.studentId) ||
      roster.has(candidate.id)
    )
      throw new Error("The candidate list is inconsistent. Refresh before printing.");
    people.add(candidate.studentId);
    roster.add(candidate.id);
    const ids = new Set(candidate.paperIds);
    if ([...ids].some((id) => !paperIds.has(id)))
      throw new Error("The timetable has changed. Refresh before printing.");
    if (onlyPaperId && !ids.has(onlyPaperId)) continue;
    const sittings = sorted.filter((p) => ids.has(p.id) && (!onlyPaperId || p.id === onlyPaperId));
    if (!sittings.length)
      throw new Error(
        "Check subject registration for " + candidate.studentName + " before printing.",
      );
    tickets.push({ candidate, sittings });
  }
  if (!tickets.length)
    throw new Error("No active candidates are registered for the selected papers.");
  return tickets;
}

export function formatPaperTime(value: string) {
  const [hours, minutes] = value.split(":").map(Number);
  if (!Number.isInteger(hours) || !Number.isInteger(minutes)) return value;
  return new Date(2000, 0, 1, hours, minutes).toLocaleTimeString("en-IN", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}
