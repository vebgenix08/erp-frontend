import { describe, expect, it } from "vitest";
import { sanitizeInstitutionProfileInput } from "./settings.api";
import type { InstitutionProfileInput } from "../model/settings.types";

describe("sanitizeInstitutionProfileInput", () => {
  it("drops institution response fields before sending the GraphQL input", () => {
    const loadedProfile = {
      id: "institution_1",
      tenantId: "tenant_1",
      name: "Vebgenix Academy",
      shortName: "Vebgenix",
      contactEmail: "office@example.edu",
      contactPhone: "0800000000",
      address: "Bengaluru",
      logoFileId: "file_1",
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-02T00:00:00.000Z",
    } as InstitutionProfileInput;

    expect(sanitizeInstitutionProfileInput(loadedProfile)).toEqual({
      name: "Vebgenix Academy",
      shortName: "Vebgenix",
      contactEmail: "office@example.edu",
      contactPhone: "0800000000",
      address: "Bengaluru",
      logoFileId: "file_1",
    });
  });
});
