import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getFileDownloadUrl } from "../../storage/api/files.api";
import { getInstitutionBranding } from "../api/settings.api";
import {
  publishMemberProfilePhoto,
  useMemberProfilePhoto,
} from "../../session/model/use-member-profile-photo";
import { useInstitutionBranding } from "./use-institution-branding";

vi.mock("../../storage/api/files.api", () => ({ getFileDownloadUrl: vi.fn() }));
vi.mock("../api/settings.api", () => ({ getInstitutionBranding: vi.fn() }));

function BrandingProbe() {
  const branding = useInstitutionBranding("tenant-1");
  const memberPhoto = useMemberProfilePhoto("file-member-1");
  return (
    <>
      <output data-testid="tenant-name">{branding.name}</output>
      <output data-testid="tenant-logo">{branding.logoUrl}</output>
      <output data-testid="member-photo">{memberPhoto}</output>
    </>
  );
}

describe("tenant branding hooks", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getInstitutionBranding).mockResolvedValue({
      name: "Vebgenix School",
      logoFileId: "file-logo-1",
    });
    vi.mocked(getFileDownloadUrl).mockImplementation(async (fileId) =>
      fileId === "file-logo-1"
        ? "https://storage.test/institution.png"
        : "https://storage.test/member.png",
    );
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("renews signed images before expiry and uses the newly uploaded photo ID", async () => {
    vi.useFakeTimers();
    render(<BrandingProbe />);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    act(() => publishMemberProfilePhoto("https://storage.test/new.png", "file-new"));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(45 * 60 * 1000);
    });
    expect(getFileDownloadUrl).toHaveBeenCalledWith("file-new");
    expect(getInstitutionBranding).toHaveBeenCalledTimes(2);
  });

  it("loads the institution logo and current member photo", async () => {
    render(<BrandingProbe />);
    await waitFor(() =>
      expect(screen.getByTestId("tenant-logo")).toHaveTextContent(
        "https://storage.test/institution.png",
      ),
    );
    expect(screen.getByTestId("tenant-name")).toHaveTextContent("Vebgenix School");
    expect(screen.getByTestId("member-photo")).toHaveTextContent("https://storage.test/member.png");
  });

  it("updates the member image immediately after a profile photo change", async () => {
    render(<BrandingProbe />);
    await waitFor(() => expect(screen.getByTestId("member-photo")).toHaveTextContent("member.png"));
    act(() => publishMemberProfilePhoto("https://storage.test/new-member.png"));
    expect(screen.getByTestId("member-photo")).toHaveTextContent("new-member.png");
  });

  it("refreshes a changed logo from the active session when another tab saves", async () => {
    const close = vi.fn();
    let notify!: (event: { data: string }) => void;
    vi.stubGlobal(
      "BroadcastChannel",
      class {
        close = close;
        set onmessage(listener: typeof notify) {
          notify = listener;
        }
      },
    );
    const view = render(<BrandingProbe />);
    await screen.findByText("Vebgenix School");
    vi.mocked(getInstitutionBranding).mockResolvedValue({
      name: "New Campus",
      logoFileId: "logo-2",
    });
    act(() => notify({ data: "refresh" }));
    expect(await screen.findByText("New Campus")).toBeInTheDocument();
    expect(getInstitutionBranding).toHaveBeenLastCalledWith(true);
    expect(getFileDownloadUrl).toHaveBeenCalledWith("logo-2");
    view.unmount();
    expect(close).toHaveBeenCalledOnce();
  });

  it("avoids another signing burst on focus and preserves existing images when renewal fails", async () => {
    vi.useFakeTimers();
    render(<BrandingProbe />);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    window.dispatchEvent(new Event("focus"));
    expect(getFileDownloadUrl).toHaveBeenCalledTimes(2);
    vi.mocked(getFileDownloadUrl).mockRejectedValue(new Error("Busy"));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(45 * 60_000);
    });
    expect(getFileDownloadUrl).toHaveBeenCalledTimes(4);
    expect(screen.getByTestId("tenant-name")).toHaveTextContent("Vebgenix School");
    expect(screen.getByTestId("tenant-logo")).toHaveTextContent("institution.png");
    expect(screen.getByTestId("member-photo")).toHaveTextContent("member.png");
  });
});
