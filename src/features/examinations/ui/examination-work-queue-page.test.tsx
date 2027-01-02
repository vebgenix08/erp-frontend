import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import {
  getExaminationEvaluatorQueue,
  getExaminationMarkReviewQueue,
} from "../api/examinations.api";
import type { ExaminationMarkQueuePage } from "../model/examinations.types";
import { ExaminationWorkQueuePage } from "./examination-work-queue-page";

const sessionState = vi.hoisted(() => ({
  current: null as null | {
    user: { role: string; roles: Array<{ code: string }>; permissions: string[] };
  },
}));

vi.mock("../api/examinations.api", () => ({
  getExaminationEvaluatorQueue: vi.fn(),
  getExaminationMarkReviewQueue: vi.fn(),
}));
vi.mock("../../session/model/session-provider", () => ({
  useSession: () => ({ session: sessionState.current }),
}));

const queue: ExaminationMarkQueuePage = {
  items: [
    {
      eventId: "event-1",
      paperId: "paper-1",
      eventName: "Semester Examination",
      eventStatus: "EVALUATION_PENDING" as const,
      subjectName: "Applied Mathematics",
      className: "Grade 2",
      sectionName: "A",
      examDate: "2026-12-01",
      startTime: "09:00",
      paperMaximumMarks: 100,
      candidateCount: 52,
      enteredCount: 12,
      missingCount: 40,
      sheetStatus: "DRAFT" as const,
      sheetVersion: 14,
    },
  ],
  page: 1,
  pageSize: 25,
  total: 1,
  totalPages: 1,
};

describe("ExaminationWorkQueuePage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getExaminationEvaluatorQueue).mockResolvedValue(queue);
    vi.mocked(getExaminationMarkReviewQueue).mockResolvedValue({
      ...queue,
      items: [{ ...queue.items[0]!, sheetStatus: "SUBMITTED" }],
    });
  });
  afterEach(() => cleanup());

  it("shows paper assignments to an evaluator without requesting the reviewer queue", async () => {
    sessionState.current = {
      user: { role: "TEACHER", roles: [], permissions: ["academics.examination.evaluate"] },
    };
    render(
      <MemoryRouter>
        <ExaminationWorkQueuePage />
      </MemoryRouter>,
    );
    expect(await screen.findByText("Papers assigned to me")).toBeTruthy();
    expect(screen.getByText("Grade 2 · A")).toBeTruthy();
    expect(screen.getByText("9:00 AM")).toBeTruthy();
    expect(screen.getByText("12 of 52 statuses entered")).toBeTruthy();
    expect(screen.getByRole("link", { name: /Open marks register/ })).toHaveAttribute(
      "href",
      "/examinations/events/event-1/papers/paper-1/marks",
    );
    expect(getExaminationEvaluatorQueue).toHaveBeenCalledTimes(1);
    expect(getExaminationMarkReviewQueue).not.toHaveBeenCalled();
  });

  it("omits redundant pagination for an empty queue but keeps the refresh action", async () => {
    sessionState.current = {
      user: { role: "TEACHER", roles: [], permissions: ["academics.examination.evaluate"] },
    };
    vi.mocked(getExaminationEvaluatorQueue).mockResolvedValue({ ...queue, total: 0, items: [] });
    render(
      <MemoryRouter>
        <ExaminationWorkQueuePage />
      </MemoryRouter>,
    );
    expect(await screen.findByText("No papers are assigned to you.")).toBeInTheDocument();
    expect(screen.queryByRole("combobox", { name: "Rows per page" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Refresh" })).toBeEnabled();
  });

  it("shows separate evaluation and moderation queues to an HOD with both permissions", async () => {
    sessionState.current = {
      user: {
        role: "HOD",
        roles: [],
        permissions: ["academics.examination.evaluate", "academics.marks.approve"],
      },
    };
    render(
      <MemoryRouter>
        <ExaminationWorkQueuePage />
      </MemoryRouter>,
    );
    await waitFor(() => expect(getExaminationMarkReviewQueue).toHaveBeenCalledTimes(1));
    expect(await screen.findByText("Papers assigned to me")).toBeTruthy();
    expect(await screen.findByText("Marks submitted for review")).toBeTruthy();
    expect(screen.getByRole("link", { name: /Review marks/ })).toBeTruthy();
  });
});
