import { afterEach, describe, expect, it, vi } from "vitest";
import { requestPasswordReset, validateNewPassword } from "./password-recovery";

afterEach(() => vi.unstubAllGlobals());

describe("password recovery validation", () => {
  it("validates the complete password policy before Cognito confirmation", () => {
    expect(validateNewPassword("short")).toMatch(/12 characters/);
    expect(validateNewPassword("lowercase123!")).toMatch(/uppercase/);
    expect(validateNewPassword("UPPERCASE123!")).toMatch(/lowercase/);
    expect(validateNewPassword("NoNumberHere!")).toMatch(/number/);
    expect(validateNewPassword("NoSpecial1234")).toMatch(/special/);
    expect(validateNewPassword("Valid@1234567")).toBeNull();
  });

  it("does not send portal reset codes to the synthetic, non-deliverable email alias", async () => {
    const fetch = vi.fn().mockResolvedValue(new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", fetch);

    await expect(requestPasswordReset("TBL-S12345")).rejects.toThrow(
      /ask your institution administrator/i,
    );
    expect(fetch).not.toHaveBeenCalled();
  });

  it("uses the supplied email for regular Cognito password recovery", async () => {
    const fetch = vi.fn().mockResolvedValue(new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", fetch);

    await requestPasswordReset("Staff@Example.com");

    expect(JSON.parse(fetch.mock.calls[0]?.[1]?.body as string)).toMatchObject({
      Username: "staff@example.com",
    });
  });
});
