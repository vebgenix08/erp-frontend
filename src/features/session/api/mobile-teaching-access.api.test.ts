import { beforeEach, describe, expect, it, vi } from "vitest";

const { graphqlClient } = vi.hoisted(() => ({ graphqlClient: vi.fn() }));
vi.mock("../../../shared/api/graphql-client", () => ({ graphqlClient }));

import { getMobileTeachingAccess } from "./mobile-teaching-access.api";

describe("mobile teaching access API", () => {
  beforeEach(() => {
    graphqlClient.mockReset();
  });

  it("allows access when an active teaching assignment exists", async () => {
    graphqlClient.mockResolvedValue({
      teacherWorkloadWorkspace: { assignments: [{ id: "assignment-1" }] },
    });

    await expect(getMobileTeachingAccess()).resolves.toBe(true);
  });

  it("blocks access when the employee has no active assignment", async () => {
    graphqlClient.mockResolvedValue({ teacherWorkloadWorkspace: { assignments: [] } });

    await expect(getMobileTeachingAccess()).resolves.toBe(false);
  });

  it("treats a missing teaching employee as no mobile teaching access", async () => {
    graphqlClient.mockImplementation(async () => {
      throw new Error("User is not linked to an active teaching employee");
    });

    expect(await getMobileTeachingAccess()).toBe(false);
  });

  it("preserves operational failures so the UI can offer retry", async () => {
    graphqlClient.mockImplementation(async () => {
      throw new Error("Service unavailable");
    });

    let failure: unknown;
    try {
      await getMobileTeachingAccess();
    } catch (error) {
      failure = error;
    }
    expect(failure).toBeInstanceOf(Error);
    expect((failure as Error).message).toBe("Service unavailable");
  });
});
