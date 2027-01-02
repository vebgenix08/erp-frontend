import { createContext } from "react";
import type { verifyPortalRazorpayPayment } from "./portal-finance.api";

// This belongs to the signed-in shell. Never put gateway signatures in browser storage.
export type CheckoutSession = Map<
  string,
  {
    proof: Parameters<typeof verifyPortalRazorpayPayment>[0];
    receipt?: string;
  }
>;
export const CheckoutContext = createContext<CheckoutSession | null>(null);
