import { describe, expect, it } from "vitest";
import { normalizeCognitoUsername } from "./cognito-client";

describe("normalizeCognitoUsername", () => {
  it("normalizes regular email sign-in without changing its identity", () => {
    expect(normalizeCognitoUsername(" Admin@Example.COM ")).toBe("admin@example.com");
  });

  it("maps a portal login ID to the internal Cognito email alias", () => {
    expect(normalizeCognitoUsername(" TBL-S12345 ")).toBe("tbl-s12345@login.vebgenix.internal");
  });
});
