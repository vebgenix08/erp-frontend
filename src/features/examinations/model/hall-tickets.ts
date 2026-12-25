import type { ExaminationPaper, ExaminationSeat } from "./examinations.types";

export type HallTicket = {
  candidate: ExaminationSeat;
  sittings: Array<{ paper: ExaminationPaper; seat: ExaminationSeat }>;
};

export async function assembleHallTickets(
  eventId: string,
  papers: ExaminationPaper[],
  load: (eventId: string, paperId: string) => Promise<ExaminationSeat[]>,
) {
  const tickets = new Map<string, HallTicket>();
  const students = new Map<string, string>();
  const sorted = [...papers].sort(
    (a, b) =>
      a.examDate.localeCompare(b.examDate) ||
      a.startTime.localeCompare(b.startTime, undefined, { numeric: true }),
  );
  const changed =
    "Candidate or seat details conflict. Review seating and regenerate the affected plan.";
  if (!papers.length || new Set(papers.map((p) => p.id)).size !== papers.length)
    throw new Error("Review the examination timetable before printing.");
  // Keep simultaneous requests bounded even for programmes with many electives.
  for (let start = 0; start < sorted.length; start += 2) {
    const batches = await Promise.all(
      sorted.slice(start, start + 2).map(async (paper) => {
        try {
          const seats = await load(eventId, paper.id);
          if (!seats.length) throw new Error("No allocated seats.");
          return { paper, seats };
        } catch (error) {
          throw new Error(
            (paper.subjectName || "Paper") +
              " — " +
              (error instanceof Error ? error.message : "Unable to load seats."),
          );
        }
      }),
    );
    for (const { paper, seats } of batches) {
      const occupied = new Set<string>();
      const enrolled = new Set<string>();
      for (const seat of seats) {
        const place = JSON.stringify([seat.roomId, seat.seatLabel]);
        const ticket = tickets.get(seat.candidateId) ?? { candidate: seat, sittings: [] };
        const previous = ticket.candidate;
        if (
          seat.eventId !== eventId ||
          seat.paperId !== paper.id ||
          !seat.candidateId ||
          !seat.studentId ||
          !seat.roomId ||
          !seat.seatLabel?.trim() ||
          !seat.roomName?.trim() ||
          occupied.has(place) ||
          enrolled.has(seat.candidateId) ||
          (students.has(seat.studentId) && students.get(seat.studentId) !== seat.candidateId) ||
          previous.studentId !== seat.studentId ||
          previous.registrationNumber !== seat.registrationNumber ||
          previous.studentName !== seat.studentName ||
          previous.rollNumber !== seat.rollNumber ||
          previous.classId !== seat.classId ||
          previous.sectionId !== seat.sectionId
        )
          throw new Error(changed);
        occupied.add(place);
        enrolled.add(seat.candidateId);
        students.set(seat.studentId, seat.candidateId);
        ticket.sittings.push({ paper, seat });
        tickets.set(seat.candidateId, ticket);
        if (tickets.size > 5000)
          throw new Error("Select a single paper to print fewer than 5,000 tickets at once.");
      }
    }
  }
  return [...tickets.values()];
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
