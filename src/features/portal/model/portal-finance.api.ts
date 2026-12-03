import { graphqlClient } from "../../../shared/api/graphql-client";
import type { PortalFeeLedger } from "./portal.types";

const PORTAL_FEE_LEDGER_QUERY = `
  query MyPortalFeeLedger($studentId: ID!) {
    myPortalFeeLedger(studentId: $studentId) {
      studentName totalAmount paidAmount balance
      orders { orderNumber title academicYear totalAmount paidAmount balance status }
      payments { receiptNumber amount method status paidAt reference }
    }
  }
`;

export async function getPortalFeeLedger(studentId: string, signal?: AbortSignal) {
  const result = await graphqlClient<{ myPortalFeeLedger: PortalFeeLedger }, { studentId: string }>(
    PORTAL_FEE_LEDGER_QUERY,
    { studentId },
    signal,
    { bypassCache: true, cacheTimeMs: 0 },
  );
  return result.myPortalFeeLedger;
}
