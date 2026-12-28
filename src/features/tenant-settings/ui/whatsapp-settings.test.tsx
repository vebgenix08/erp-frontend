import { cleanup, render, screen, fireEvent, waitFor } from "@testing-library/react";
import { vi, expect, it, afterEach } from "vitest";
import { WhatsAppSettings } from "./whatsapp-settings";
const client = vi.hoisted(() => vi.fn());
vi.mock("../../../shared/api/graphql-client", () => ({ graphqlClient: client }));
vi.mock("../model/selected-campus-provider", () => ({
  useSelectedCampus: () => ({ selectedCampus: { id: "campus" } }),
}));
vi.mock("../model/selected-academic-year-provider", () => ({
  useSelectedAcademicYear: () => ({ selectedAcademicYear: { id: "year" } }),
}));
afterEach(() => {
  cleanup();
  client.mockReset();
});
function link(enabled: boolean, state = "DISCONNECTED") {
  return { whatsAppLink: { permitted: true, enabled, available: true, state, deliveries: [] } };
}
it("keeps recipient data hidden until enabled, accepts a different country and asks before disabling", async () => {
  client
    .mockResolvedValueOnce(link(false))
    .mockResolvedValueOnce({ setWhatsAppEnabled: true })
    .mockResolvedValueOnce(link(true))
    .mockResolvedValueOnce({ setWhatsAppEnabled: true })
    .mockResolvedValueOnce(link(false));
  render(<WhatsAppSettings />);
  const enable = await screen.findByText("Enable WhatsApp");
  expect(screen.queryByText("Preview messages")).toBeNull();
  fireEvent.click(enable);
  const phone = await screen.findByLabelText(/Number with country/);
  expect((phone as HTMLInputElement).value.trim()).toBe("+91");
  expect((screen.getByText("Get pairing code") as HTMLButtonElement).disabled).toBe(true);
  fireEvent.change(phone, { target: { value: "+44 7700 900123" } });
  expect((screen.getByText("Get pairing code") as HTMLButtonElement).disabled).toBe(false);
  fireEvent.click(screen.getByText("Disable WhatsApp"));
  expect(client).toHaveBeenCalledTimes(3);
  fireEvent.click(screen.getByText("Confirm disable"));
  await screen.findByText("Enable WhatsApp");
  expect(screen.queryByText("Preview messages")).toBeNull();
  expect(client.mock.calls[3]?.[1]).toEqual({ enabled: false });
});
it("requires review, applies the selected scope, and never queues by preview alone", async () => {
  client
    .mockResolvedValueOnce(link(true, "CONNECTED"))
    .mockResolvedValueOnce({
      whatsAppPreview: [
        {
          key: "one",
          person: "Anagha",
          recipient: "Ending 1234",
          message: "Birthday greeting",
          ready: true,
          sent: false,
        },
      ],
    })
    .mockResolvedValueOnce({ queueWhatsApp: true })
    .mockResolvedValueOnce(link(true, "CONNECTED"));
  render(<WhatsAppSettings />);
  fireEvent.click(await screen.findByText("Birthdays"));
  fireEvent.click(screen.getByText("Preview messages"));
  fireEvent.click(await screen.findByText("Review and send"));
  expect(client).toHaveBeenCalledTimes(2);
  expect(client.mock.calls[1]?.[1].input).toMatchObject({
    campusId: "campus",
    academicYearId: "year",
    kind: "BIRTHDAY",
  });
  fireEvent.click(screen.getByText("Confirm and send"));
  await waitFor(() => expect(screen.getByText("Already submitted")).toBeTruthy());
  expect(client.mock.calls[2]?.[1].key).toBe("one");
});

it("batches only the reviewed, eligible keys and resets selections when filters change", async () => {
  const rows = [
    { key: "a", person: "Anusha", ready: true },
    { key: "b", person: "Aarav", ready: true },
    { key: "c", person: "Avani", ready: false },
    { key: "d", person: "Arjun", ready: true, sent: true },
  ].map((row) => ({ ...row, recipient: "Ending 1234", message: "Attendance" }));
  client
    .mockResolvedValueOnce(link(true, "CONNECTED"))
    .mockResolvedValueOnce({ whatsAppPreview: rows })
    .mockResolvedValueOnce({ whatsAppPreview: rows })
    .mockResolvedValueOnce({ queueWhatsAppBatch: 2 })
    .mockResolvedValueOnce(link(true, "CONNECTED"));
  render(<WhatsAppSettings />);
  fireEvent.click(await screen.findByText("Preview messages"));
  fireEvent.click(await screen.findByText("Select all eligible messages"));
  fireEvent.click(screen.getByText("Daily absences"));
  fireEvent.click(screen.getByText("Preview messages"));
  expect(await screen.findByText("Review selected (0)")).toBeTruthy();
  fireEvent.click(screen.getByText("Select all eligible messages"));
  fireEvent.click(screen.getByText("Review selected (2)"));
  expect(client).toHaveBeenCalledTimes(3);
  fireEvent.click(screen.getByText("Confirm and schedule"));
  await screen.findByText(/2 scheduled/);
  expect(client.mock.calls[3]?.[1].keys).toEqual(["a", "b"]);
  expect(client.mock.calls[3]?.[1].input.kind).toBe("ABSENCE");
});

it("requires confirmation to opt in, keeps birthday wishes manual and persists independent settings", async () => {
  const enabled = {
    whatsAppLink: { ...link(true).whatsAppLink, autoReceipts: true, autoAbsences: false },
  };
  client
    .mockResolvedValueOnce(link(true))
    .mockResolvedValueOnce({ setWhatsAppAutomation: true })
    .mockResolvedValueOnce(enabled)
    .mockResolvedValueOnce({ setWhatsAppAutomation: true })
    .mockResolvedValueOnce(link(true));
  render(<WhatsAppSettings />);
  const receipt = await screen.findByRole("switch", { name: "Payment receipts" });
  expect(screen.getAllByRole("switch")).toHaveLength(2);
  fireEvent.click(receipt);
  const save = screen.getByText("Save preferences") as HTMLButtonElement;
  expect(save.disabled).toBe(true);
  fireEvent.click(screen.getByLabelText(/Parents have agreed/));
  fireEvent.click(save);
  await screen.findByText(/Saved. Link the institution phone/);
  expect(client.mock.calls[1]?.[1]).toEqual({ receipts: true, absences: false });
  fireEvent.click(screen.getByRole("switch", { name: "Payment receipts" }));
  expect(screen.queryByLabelText(/Parents have agreed/)).toBeNull();
  fireEvent.click(screen.getByText("Save preferences"));
  await screen.findByText("Automatic messages are off.");
  expect(client.mock.calls[3]?.[1]).toEqual({ receipts: false, absences: false });
});
it("keeps an unsuccessful attendance opt-in editable and never sends messages from settings", async () => {
  client
    .mockResolvedValueOnce(link(true, "CONNECTED"))
    .mockRejectedValueOnce(new Error("Try again later"));
  render(<WhatsAppSettings />);
  fireEvent.click(await screen.findByRole("switch", { name: "Absence alerts" }));
  fireEvent.click(screen.getByLabelText(/Parents have agreed/));
  fireEvent.click(screen.getByText("Save preferences"));
  await screen.findByText("Try again later");
  expect(client.mock.calls[1]?.[1]).toEqual({ receipts: false, absences: true });
  expect(client).toHaveBeenCalledTimes(2);
  expect((screen.getByText("Save preferences") as HTMLButtonElement).disabled).toBe(false);
});

it("removes the tenant toggle if access is revoked while opening the tab", async () => {
  const onAccess = vi.fn();
  client.mockResolvedValueOnce({ whatsAppLink: { ...link(false).whatsAppLink, permitted: false } });
  render(<WhatsAppSettings onAccess={onAccess} />);
  await waitFor(() => expect(onAccess).toHaveBeenCalledWith({ permitted: false, enabled: false }));
  expect(screen.queryByText("Enable WhatsApp")).toBeNull();
});
