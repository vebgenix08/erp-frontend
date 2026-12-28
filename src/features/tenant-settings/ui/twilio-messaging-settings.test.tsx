import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  getTwilioMessagingIntegration,
  saveTwilioMessagingIntegration,
  sendTwilioIntegrationTestMessage,
  testTwilioMessagingConnection,
} from "../api/settings.api";
import type { TwilioMessagingIntegration } from "../model/settings.types";
import { TwilioMessagingSettings } from "./twilio-messaging-settings";

vi.mock("../api/settings.api", () => ({
  getTwilioMessagingIntegration: vi.fn(),
  saveTwilioMessagingIntegration: vi.fn(),
  testTwilioMessagingConnection: vi.fn(),
  sendTwilioIntegrationTestMessage: vi.fn(),
}));

const emptyIntegration: TwilioMessagingIntegration = {
  configured: false,
  environment: "Development",
  hasCredentials: false,
  sms: { enabled: false },
  whatsapp: { enabled: false },
};

describe("tenant Twilio settings", () => {
  afterEach(cleanup);

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getTwilioMessagingIntegration).mockResolvedValue(emptyIntegration);
    vi.mocked(saveTwilioMessagingIntegration).mockImplementation(async (input) => ({
      ...emptyIntegration,
      configured: true,
      accountSid: input.accountSid,
      hasCredentials: true,
      sms: input.sms,
      whatsapp: input.whatsapp,
    }));
    vi.mocked(testTwilioMessagingConnection).mockResolvedValue({
      channel: "SMS",
      connected: true,
      message: "Connection verified with Twilio.",
      checkedAt: "2026-12-06T05:00:00.000Z",
    });
    vi.mocked(sendTwilioIntegrationTestMessage).mockResolvedValue({
      channel: "SMS",
      messageSid: "SM123",
      status: "queued",
      recipientMasked: "••••3210",
    });
  });

  it("keeps SMS available but hides WhatsApp unless enabled by the tenant", async () => {
    const { rerender } = render(<TwilioMessagingSettings />);
    await screen.findByText("Development");
    expect(screen.queryByRole("option", { name: "WhatsApp" })).toBeNull();
    expect(screen.getByRole("option", { name: "SMS" })).toBeInTheDocument();
    rerender(<TwilioMessagingSettings whatsAppEnabled />);
    expect(screen.getByRole("option", { name: "WhatsApp" })).toBeInTheDocument();
  });

  it("saves per-tenant credentials, clears the secret field, and checks the selected channel", async () => {
    render(<TwilioMessagingSettings />);
    expect(await screen.findByText("Development")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Account SID"), {
      target: { value: `AC${"a".repeat(32)}` },
    });
    fireEvent.change(screen.getByLabelText("API Key SID"), {
      target: { value: `SK${"b".repeat(32)}` },
    });
    fireEvent.change(screen.getByLabelText("API Key secret"), {
      target: { value: "one-time-secret" },
    });
    fireEvent.click(screen.getByRole("checkbox", { name: "Enable SMS" }));
    fireEvent.change(screen.getByLabelText("SMS Messaging Service SID"), {
      target: { value: `MG${"c".repeat(32)}` },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save Twilio settings" }));

    await waitFor(() => expect(saveTwilioMessagingIntegration).toHaveBeenCalledOnce());
    expect(saveTwilioMessagingIntegration).toHaveBeenCalledWith(
      expect.objectContaining({
        apiKeySecret: "one-time-secret",
        sms: expect.objectContaining({ enabled: true }),
      }),
    );
    expect(screen.getByLabelText("API Key secret")).toHaveValue("");
    expect(await screen.findByText(/encrypted and will not be shown again/i)).toBeInTheDocument();

    fireEvent.click(screen.getAllByRole("button", { name: "Check connection" })[0]!);
    await waitFor(() => expect(testTwilioMessagingConnection).toHaveBeenCalledWith("SMS"));
    expect(await screen.findByText("Connection verified with Twilio.")).toBeInTheDocument();
  });

  it("keeps the message send disabled until a configured channel and recipient are selected", async () => {
    render(<TwilioMessagingSettings />);
    await screen.findByText("Development");
    expect(screen.getAllByRole("button", { name: "Send test message" })[0]!).toBeDisabled();
    expect(sendTwilioIntegrationTestMessage).not.toHaveBeenCalled();
  });

  it("sends an explicit test to the number entered by the Tenant Admin", async () => {
    render(<TwilioMessagingSettings />);
    await screen.findByText("Development");
    fireEvent.change(screen.getByLabelText("Account SID"), {
      target: { value: `AC${"a".repeat(32)}` },
    });
    fireEvent.change(screen.getByLabelText("API Key SID"), {
      target: { value: `SK${"b".repeat(32)}` },
    });
    fireEvent.change(screen.getByLabelText("API Key secret"), {
      target: { value: "one-time-secret" },
    });
    fireEvent.click(screen.getByRole("checkbox", { name: "Enable SMS" }));
    fireEvent.change(screen.getByLabelText("SMS Messaging Service SID"), {
      target: { value: `MG${"c".repeat(32)}` },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save Twilio settings" }));
    await waitFor(() => expect(saveTwilioMessagingIntegration).toHaveBeenCalledOnce());

    fireEvent.change(screen.getByLabelText("Recipient phone (E.164)"), {
      target: { value: "+919876543210" },
    });
    fireEvent.click(screen.getAllByRole("button", { name: "Send test message" })[0]!);
    await waitFor(() =>
      expect(sendTwilioIntegrationTestMessage).toHaveBeenCalledWith(
        expect.objectContaining({ channel: "SMS", to: "+919876543210" }),
      ),
    );
    expect(await screen.findByText(/test accepted by Twilio/i)).toBeInTheDocument();
  });
});
