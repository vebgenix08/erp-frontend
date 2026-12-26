import { createContext } from "react";

// Signed logo URLs belong to the active layout. Printing a batch must not fetch a profile per student.
export const InstitutionLetterhead = createContext<{
  logoLoading?: boolean;
  logoError?: boolean;
  name?: string | null | undefined;
  logoUrl?: string | null | undefined;
}>({});
