import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { changeCognitoPassword, getCognitoAccessToken } = vi.hoisted(() => ({
  changeCognitoPassword: vi.fn(),
  getCognitoAccessToken: vi.fn(),
}));

vi.mock("../../../shared/auth/cognito-client", () => ({ changeCognitoPassword }));
vi.mock("../../../shared/auth/cognito-token", () => ({ getCognitoAccessToken }));

import { AccountPassword } from "./account-password";

afterEach(() => cleanup());

describe("account password update", () => {
  beforeEach(() => {
    changeCognitoPassword.mockReset();
    getCognitoAccessToken.mockReset().mockResolvedValue("access-token");
  });

  it("keeps the update action at the top and changes the signed-in password", async () => {
    const user = userEvent.setup();
    render(<AccountPassword portal loginId="TBL-S12345" />);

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

  it("offers recovery for staff and rejects a reused password before submitting", async () => {
    render(<AccountPassword loginId="teacher+staff@example.com" />);
    fireEvent.click(screen.getByRole("button", { name: "Update password" }));
    expect(screen.getByRole("link", { name: "Forgot your password?" })).toHaveAttribute(
      "href",
      "/forgot-password?username=teacher%2Bstaff%40example.com",
    );
    for (const label of ["Current password", "New password", "Confirm new password"]) {
      fireEvent.change(screen.getByLabelText(label), { target: { value: "Current@Password123" } });
    }
    fireEvent.click(screen.getAllByRole("button", { name: "Update password" }).at(-1)!);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "different from your current password",
    );
    expect(changeCognitoPassword).not.toHaveBeenCalled();
  });
  it("does not send mismatched new passwords to Cognito", async () => {
    const user = userEvent.setup();
    render(<AccountPassword loginId="TBL-P12345" />);
    await user.click(screen.getAllByRole("button", { name: "Update password" })[0]!);
    await user.type(screen.getByLabelText("Current password"), "Old@Password123");
    await user.type(screen.getByLabelText("New password"), "New@Password123");
    await user.type(screen.getByLabelText("Confirm new password"), "Different@Password123");
    await user.click(screen.getAllByRole("button", { name: "Update password" }).at(-1)!);

    expect(await screen.findByRole("alert")).toHaveTextContent("The passwords do not match.");
    expect(changeCognitoPassword).not.toHaveBeenCalled();
    expect(getCognitoAccessToken).not.toHaveBeenCalled();
  });

  it("reveals only the chosen field and clears the form when closed", () => {
    render(<AccountPassword loginId="sample" />);
    const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
    click("Update password");
    const labels = ["Current password", "New password", "Confirm new password"];
    const fields = () => labels.map((label) => screen.getByLabelText<HTMLInputElement>(label));
    const types = () => fields().map((field) => field.type);
    fields().forEach((field) => fireEvent.change(field, { target: { value: "sample" } }));
    click("Show new password");
    expect(types()).toEqual(["password", "text", "password"]);
    click("Hide new password");
    click("Show password confirmation");
    expect(types()).toEqual(["password", "password", "text"]);
    click("Show current password");
    click("Close");
    click("Update password");
    expect(types()).toEqual(["password", "password", "password"]);
    expect(fields().map((field) => field.value)).toEqual(["", "", ""]);
  });
});
