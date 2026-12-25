import { beforeEach, describe, expect, it, vi } from "vitest";
import { graphqlClient } from "../../../shared/api/graphql-client";
import { getAllHallTicketCandidates } from "./examinations.api";

vi.mock("../../../shared/api/graphql-client", () => ({ graphqlClient: vi.fn() }));

const page = (n: number, version = 1, total = 2) => ({
  examinationRosterWorkspace: {
    eventId: "event",
    roster: { version, candidateCount: total },
    candidates: { items: [{ id: String(n) }], total, totalPages: 2, page: n },
  },
});
describe("hall ticket roster", () => {
  const query = vi.mocked(graphqlClient);
  beforeEach(() => {
    query.mockReset();
  });
  it("loads all pages without caching signed URLs", async () => {
    query.mockResolvedValueOnce(page(1)).mockResolvedValueOnce(page(2));
    expect(await getAllHallTicketCandidates("event")).toHaveLength(2);
    expect(query).toHaveBeenLastCalledWith(
      expect.stringContaining("photoUrl paperIds"),
      {
        input: {
          eventId: "event",
          includeHallTickets: true,
          status: "ACTIVE",
          page: 2,
          pageSize: 100,
        },
      },
      undefined,
      { bypassCache: true, cacheTimeMs: 0 },
    );
  });
  it("rejects a changed roster", async () => {
    query.mockResolvedValueOnce(page(1)).mockResolvedValueOnce(page(2, 2));
    await expect(getAllHallTicketCandidates("event")).rejects.toThrow(/changed/);
  });
  it("rejects a partial roster", async () => {
    query.mockResolvedValueOnce(page(1, 1, 3)).mockResolvedValueOnce(page(2, 1, 3));
    await expect(getAllHallTicketCandidates("event")).rejects.toThrow(/missing/);
  });
  it("refuses unbounded jobs", async () => {
    query.mockResolvedValueOnce(page(1, 1, 5001));
    await expect(getAllHallTicketCandidates("event")).rejects.toThrow(/5,000/);
  });
});
