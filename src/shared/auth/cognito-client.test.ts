import { afterEach, describe, expect, it, vi } from "vitest";
import { changeCognitoPassword, normalizeCognitoUsername } from "./cognito-client";

afterEach(() => vi.unstubAllGlobals());

describe("normalizeCognitoUsername", () => {
  it("normalizes regular email sign-in without changing its identity", () => {
    expect(normalizeCognitoUsername(" Admin@Example.COM ")).toBe("admin@example.com");
  });

  it("maps a portal login ID to the internal Cognito email alias", () => {
    expect(normalizeCognitoUsername(" TBL-S12345 ")).toBe("tbl-s12345@login.vebgenix.internal");
  });
});

describe("Cognito password update", () => {
  it("uses the signed-in access token and current password", async () => {
    const fetch = vi.fn().mockResolvedValue(new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", fetch);

    await changeCognitoPassword({
      accessToken: "access-token",
      currentPassword: "Old@Password123",
      newPassword: "New@Password123",
    });

    expect(fetch).toHaveBeenCalledWith(
      expect.stringContaining("cognito-idp.ap-south-1.amazonaws.com"),
      expect.objectContaining({
        headers: expect.objectContaining({
          "x-amz-target": "AWSCognitoIdentityProviderService.ChangePassword",
        }),
        body: JSON.stringify({
          AccessToken: "access-token",
          PreviousPassword: "Old@Password123",
          ProposedPassword: "New@Password123",
        }),
      }),
    );
  });

  it("does not blame a correct password for an expired session", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          new Response(
            JSON.stringify({
              __type: "NotAuthorizedException",
              message: "Access Token has expired",
            }),
            { status: 400 },
          ),
        ),
    );
    await expect(
      changeCognitoPassword({
        accessToken: "expired-token",
        currentPassword: "Current@Password123",
        newPassword: "Next@Password123",
      }),
    ).rejects.toThrow("Please sign in again");
  });
  it("shows a clear error when the current password is wrong", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          new Response(
            JSON.stringify({ __type: "NotAuthorizedException", message: "Not authorized" }),
            { status: 400 },
          ),
        ),
    );

    await expect(
      changeCognitoPassword({
        accessToken: "access-token",
        currentPassword: "wrong",
        newPassword: "New@Password123",
      }),
    ).rejects.toThrow("The current password is incorrect.");
  });
});
