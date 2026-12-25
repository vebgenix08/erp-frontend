import { describe, it, expect } from "vitest";
import type { ExaminationPaper, ExaminationSeat } from "./examinations.types";
import { assembleHallTickets } from "./hall-tickets";

const paper = (id: string, examDate: string): ExaminationPaper => ({
  id,
  examDate,
  subjectOfferingId: id,
  subjectName: id,
  startTime: "09:00",
  durationMinutes: 120,
  maximumMarks: 100,
  passingMarks: 35,
});
const seat = (paperId: string, candidateId: string, roomId: string): ExaminationSeat => ({
  eventId: "annual",
  paperId,
  id: paperId + candidateId,
  candidateId,
  studentId: candidateId,
  registrationNumber: candidateId,
  studentName: candidateId,
  classId: "VIII",
  roomId,
  roomCode: roomId,
  roomName: roomId,
  seatLabel: "04",
  createdAt: "2026-04-01",
});
const papers = [paper("Science", "2026-04-05"), paper("English", "2026-04-03")];
describe("Candidate timetable", () => {
  it("keeps rooms with their dates and omits unassigned electives", async () => {
    const tickets = await assembleHallTickets("annual", papers, async (_, id) =>
      id === "Science"
        ? [seat(id, "Mira", "Lab")]
        : [seat(id, "Mira", "Hall"), seat(id, "Arun", "Room 2")],
    );
    expect(
      tickets.map((t) => t.sittings.map((s) => [s.paper.subjectName, s.seat.roomName])),
    ).toEqual([
      [
        ["English", "Hall"],
        ["Science", "Lab"],
      ],
      [["English", "Room 2"]],
    ]);
  });
  it("refuses an incomplete timetable", async () => {
    await expect(
      assembleHallTickets("annual", papers, async (_, id) =>
        id === "English" ? [] : [seat(id, "Mira", "Lab")],
      ),
    ).rejects.toThrow(/English/);
  });
  it("rejects duplicate seats and identity mismatches", async () => {
    await expect(
      assembleHallTickets("annual", papers, async (_, id) => [
        seat(id, "Mira", "Hall"),
        seat(id, "Arun", "Hall"),
      ]),
    ).rejects.toThrow(/conflict/);
    await expect(
      assembleHallTickets("annual", papers, async (_, id) => [
        { ...seat(id, "Mira", "Hall"), registrationNumber: id },
      ]),
    ).rejects.toThrow(/conflict/);
  });
});
