import { useState } from "react";
import { Button } from "../../../shared/ui/button";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "../../../shared/ui/dialog";
import { Input } from "../../../shared/ui/input";
import { formatExamDate } from "../model/date-format";
import { formatPaperTime, type HallTicket } from "../model/hall-tickets";
import type { ExaminationEvent } from "../model/examinations.types";
import {
  AcademicLetterhead,
  CandidateIdentity,
  DocumentSignatures,
  PrintDocuments,
  type AcademicDocumentOrigin,
} from "./academic-document";

type Props = AcademicDocumentOrigin & {
  event: Pick<ExaminationEvent, "name" | "status" | "version">;
  singlePaper: boolean;
};

export function CandidateHallTicket({
  ticket,
  event,
  singlePaper,
  ...origin
}: Props & { ticket: HallTicket }) {
  const { candidate, sittings } = ticket;
  const group = Array.from(
    new Set(
      sittings
        .map(({ paper }) =>
          paper.classId === candidate.classId
            ? [paper.className, paper.sectionId === candidate.sectionId ? paper.sectionName : null]
                .filter(Boolean)
                .join(" · ")
            : "",
        )
        .filter(Boolean),
    ),
  ).join(", ");
  const draft = !["PUBLISHED", "IN_PROGRESS"].includes(event.status);
  return (
    <article className="academic-statement exam-hall-ticket">
      <AcademicLetterhead
        {...origin}
        exam={event.name}
        title="Examination hall ticket"
        state={
          <b className={draft ? "document-draft" : ""}>
            {draft ? "Office copy" : "Candidate copy"} · Version {event.version}
          </b>
        }
      />
      <CandidateIdentity
        name={candidate.studentName}
        registration={candidate.registrationNumber}
        group={group}
        roll={candidate.rollNumber}
        photo
      />
      <section>
        <h3 className="document-heading">
          {singlePaper ? "Single paper only" : "Examination timetable"}
        </h3>
        <div className="statement-grid">
          <table>
            <caption className="sr-only">Assigned examination rooms and seats</caption>
            <thead>
              <tr>
                <th scope="col">Date</th>
                <th scope="col">Start time</th>
                <th scope="col">Subject</th>
                <th scope="col">Duration</th>
                <th scope="col">Room</th>
                <th scope="col">Seat</th>
                <th scope="col">Invigilator initials</th>
              </tr>
            </thead>
            <tbody>
              {sittings.map(({ paper, seat }) => (
                <tr key={paper.id}>
                  <th scope="row">{formatExamDate(paper.examDate)}</th>
                  <td data-title="Start time">{formatPaperTime(paper.startTime)}</td>
                  <td data-title="Subject">
                    <b>{paper.subjectName?.trim() || "Paper"}</b>
                    <small>{paper.maximumMarks} marks</small>
                  </td>
                  <td data-title="Duration">{paper.durationMinutes} min</td>
                  <td data-title="Room">{seat.roomName}</td>
                  <td data-title="Seat">
                    <b>{seat.seatLabel}</b>
                  </td>
                  <td data-title="Invigilator initials"></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <aside className="document-instructions">
        <h3 className="document-heading">Instructions to the candidate</h3>
        <ol>
          <li>
            Check your name, registration number and subjects. Report any discrepancy to the
            examination office before the examination.
          </li>
          <li>Bring this hall ticket and your institution identity card to each paper.</li>
          <li>
            Check the room and seat for each paper. Arrive before the start time and follow the
            invigilator’s instructions.
          </li>
        </ol>
        {draft && <strong>For office review only. This copy is not valid for entry.</strong>}
      </aside>
      <DocumentSignatures
        labels={["Candidate’s signature", "Authorised signatory"]}
        registration={candidate.registrationNumber}
        exam={event.name}
      />
    </article>
  );
}

export function HallTicketPreview({
  tickets,
  onClose,
  ...props
}: Props & { tickets: HallTicket[]; onClose: () => void }) {
  const [search, setSearch] = useState("");
  const query = search.trim().toLowerCase();
  const filtered = query
    ? tickets.filter(({ candidate: c }) =>
        [c.studentName, c.rollNumber, c.registrationNumber].some((value) =>
          value?.toLowerCase().includes(query),
        ),
      )
    : tickets;
  return (
    <Dialog
      open
      onOpenChange={(value) => {
        if (!value) onClose();
      }}
    >
      <DialogContent className="statement-dialog sm:max-w-5xl">
        <DialogHeader className="print:hidden">
          <DialogTitle>Hall tickets</DialogTitle>
          <DialogDescription>
            {props.singlePaper ? "Current paper only." : "One timetable per candidate."} Only
            matching tickets will print.
          </DialogDescription>
          <Input
            type="search"
            aria-label="Find a candidate"
            placeholder="Name, roll or registration number"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </DialogHeader>
        <DialogBody key={query} className="statement-body space-y-5 bg-slate-50 p-3 sm:p-6">
          {filtered.map((ticket) => (
            <CandidateHallTicket {...props} key={ticket.candidate.candidateId} ticket={ticket} />
          ))}
          {!filtered.length && <p className="p-6 text-center">No matching candidates.</p>}
        </DialogBody>
        <div className="flex flex-wrap items-center justify-end gap-2 border-t p-3 print:hidden">
          <span role="status" className="mr-auto text-sm">
            {filtered.length} of {tickets.length} tickets
          </span>
          <Button className="hidden sm:inline-flex" variant="outline" onClick={onClose}>
            Close preview
          </Button>
          <PrintDocuments disabled={!filtered.length} />
        </div>
      </DialogContent>
    </Dialog>
  );
}
