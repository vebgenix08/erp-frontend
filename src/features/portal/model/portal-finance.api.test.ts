import { describe, expect, it, vi } from "vitest";
import { graphqlClient } from "../../../shared/api/graphql-client";
import { getPortalFeeLedger } from "./portal-finance.api";

vi.mock("../../../shared/api/graphql-client", () => ({ graphqlClient: vi.fn() }));

describe("portal finance API", () => {
  it("requests the IDs needed for fee payment and receipt download actions", async () => {
    vi.mocked(graphqlClient).mockResolvedValueOnce({
      myPortalFeeLedger: { orders: [], payments: [] },
    } as never);

    await getPortalFeeLedger("student-1");

    const [query] = vi.mocked(graphqlClient).mock.calls[0] ?? [];
    expect(query).toContain("orders { feeOrderId orderNumber");
    expect(query).toContain("payments { paymentId receiptNumber");
  });
});
