import { useContext } from "react";
import { PortalContext } from "./portal-context-store";

export function usePortalContext() {
  const context = useContext(PortalContext);
  if (!context) {
    throw new Error("usePortalContext must be used within a PortalContextProvider");
  }
  return context;
}
