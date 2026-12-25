import { beforeEach, describe, expect, it, vi } from "vitest";
import { graphqlClient } from "../../../shared/api/graphql-client";
import { getAllCurrentExaminationSeats } from "./examinations.api";

vi.mock("../../../shared/api/graphql-client", () => ({ graphqlClient: vi.fn() }));

function workspacePage(page: number, generation: string, total = 2) {
  return {
    examinationLogisticsWorkspace: {
      activeCandidateCount: total,
      seatingCurrent: true,
      plan: { seatingGeneration: generation },
      seats: {
        items: Array.from(
          { length: page === 1 ? Math.min(100, total) : total - 100 },
          (_, index) => {
            const sequence = (page - 1) * 100 + index + 1;
            return { id: `seat-${sequence}`, seatLabel: `A-${sequence}` };
          },
        ),
        page,
        pageSize: 100,
        total,
        totalPages: Math.ceil(total / 100),
      },
    },
  };
}

describe("getAllCurrentExaminationSeats", () => {
  beforeEach(() => vi.mocked(graphqlClient).mockReset());

  it("fetches every page and refuses to combine different seating generations", async () => {
    vi.mocked(graphqlClient)
      .mockResolvedValueOnce(workspacePage(1, "generation-1", 101) as never)
      .mockResolvedValueOnce(workspacePage(2, "generation-1", 101) as never);

    const seats = await getAllCurrentExaminationSeats("event-1", "paper-1");

    expect(seats).toHaveLength(101);
    expect(seats[0]?.id).toBe("seat-1");
    expect(seats[100]?.id).toBe("seat-101");
    expect(graphqlClient).toHaveBeenCalledTimes(2);
    expect(graphqlClient).toHaveBeenNthCalledWith(
      1,
      expect.any(String),
      {
        input: expect.objectContaining({ page: 1, pageSize: 100, includeStaff: false }),
      },
      undefined,
      { bypassCache: true },
    );
    expect(graphqlClient).toHaveBeenNthCalledWith(
      2,
      expect.any(String),
      {
        input: expect.objectContaining({ page: 2, pageSize: 100, includeStaff: false }),
      },
      undefined,
      { bypassCache: true },
    );
  });

  it("stops if the generated seating plan changes while pages are loading", async () => {
    vi.mocked(graphqlClient)
      .mockResolvedValueOnce(workspacePage(1, "generation-1", 101) as never)
      .mockResolvedValueOnce(workspacePage(2, "generation-2", 101) as never);

    await expect(getAllCurrentExaminationSeats("event-1", "paper-1")).rejects.toThrow(
      /Seating changed while hall tickets were loading/,
    );
  });

  it("blocks a partial seat list even when the generation is current", async () => {
    const partial = workspacePage(1, "generation-1");
    partial.examinationLogisticsWorkspace.activeCandidateCount = 3;
    vi.mocked(graphqlClient).mockResolvedValueOnce(partial as never);
    await expect(getAllCurrentExaminationSeats("event-1", "paper-1")).rejects.toThrow(/seat count/);
  });

  it("does not load an unbounded print job", async () => {
    vi.mocked(graphqlClient).mockResolvedValueOnce(workspacePage(1, "generation-1", 5001) as never);

    await expect(getAllCurrentExaminationSeats("event-1", "paper-1")).rejects.toThrow(
      /more than 5,000 candidates/,
    );
    expect(graphqlClient).toHaveBeenCalledTimes(1);
  });
});
