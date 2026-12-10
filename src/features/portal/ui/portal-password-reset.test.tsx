import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { changeCognitoPassword, getCognitoAccessToken } = vi.hoisted(() => ({
  changeCognitoPassword: vi.fn(),
  getCognitoAccessToken: vi.fn(),
}));

vi.mock("../../../shared/auth/cognito-client", () => ({ changeCognitoPassword }));
vi.mock("../../../shared/auth/cognito-token", () => ({ getCognitoAccessToken }));

import { PortalPasswordReset } from "./portal-password-reset";

afterEach(() => cleanup());

describe("portal password update", () => {
  beforeEach(() => {
    changeCognitoPassword.mockReset();
    getCognitoAccessToken.mockReset().mockResolvedValue("access-token");
  });

  it("keeps the update action at the top and changes the signed-in password", async () => {
    const user = userEvent.setup();
    render(<PortalPasswordReset loginId="TBL-S12345" />);

    const openButton = screen.getByRole("button", { name: "Update password" });
    expect(openButton).toBeVisible();
    await user.click(openButton);
    await user.type(screen.getByLabelText("Current password"), "Old@Password123");
    await user.type(screen.getByLabelText("New password"), "New@Password123");
    await user.type(screen.getByLabelText("Confirm new password"), "New@Password123");
    await user.click(screen.getByRole("button", { name: "Update password" }));

    await waitFor(() =>
      expect(changeCognitoPassword).toHaveBeenCalledWith({
        accessToken: "access-token",
        currentPassword: "Old@Password123",
        newPassword: "New@Password123",
      }),
    );
    expect(await screen.findByRole("status")).toHaveTextContent("Password updated successfully");
  });

  it("does not send mismatched new passwords to Cognito", async () => {
    const user = userEvent.setup();
    render(<PortalPasswordReset loginId="TBL-P12345" />);
    await user.click(screen.getAllByRole("button", { name: "Update password" })[0]!);
    await user.type(screen.getByLabelText("Current password"), "Old@Password123");
    await user.type(screen.getByLabelText("New password"), "New@Password123");
    await user.type(screen.getByLabelText("Confirm new password"), "Different@Password123");
    await user.click(screen.getAllByRole("button", { name: "Update password" }).at(-1)!);

    expect(await screen.findByRole("alert")).toHaveTextContent("The passwords do not match.");
    expect(changeCognitoPassword).not.toHaveBeenCalled();
    expect(getCognitoAccessToken).not.toHaveBeenCalled();
  });
});
