import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { graphqlClient } from "../../../shared/api/graphql-client";
import { getFileDownloadUrl, uploadFile } from "../../storage/api/files.api";
import type { MyPortalContext } from "../model/portal.types";
import { PortalContextProvider } from "../model/portal-context";
import { PortalProfilePhoto } from "./portal-profile-photo";

vi.mock("../../../shared/api/graphql-client", () => ({ graphqlClient: vi.fn() }));
vi.mock("../../storage/api/files.api", () => ({
  deleteFile: vi.fn().mockResolvedValue(undefined),
  getFileDownloadUrl: vi.fn().mockResolvedValue("https://files.example.test/portrait.png"),
  uploadFile: vi.fn(),
}));
vi.mock("../../../shared/ui/image-editor-dialog", () => ({
  ImageEditorDialog: ({
    file,
    onConfirm,
  }: {
    file: File | null;
    onConfirm: (file: File) => void;
  }) =>
    file ? (
      <button type="button" onClick={() => onConfirm(file)}>
        Confirm photo
      </button>
    ) : null,
}));

const portalContext: MyPortalContext = {
  accountType: "STUDENT",
  displayName: "Aditi Acharya",
  loginId: "TBL-S40242",
  students: [
    {
      studentId: "student-1",
      registrationNumber: "REG-1",
      fullName: "Aditi Acharya",
      timetable: [],
      examinations: [],
      results: [],
      learningResources: [],
      notices: [],
      attendance: {
        held: 0,
        attended: 0,
        absent: 0,
        percentage: null,
        bySubject: [],
        recentSessions: [],
      },
    },
  ],
};

describe("PortalProfilePhoto", () => {
  beforeEach(() => {
    cleanup();
    vi.resetAllMocks();
    vi.mocked(getFileDownloadUrl).mockResolvedValue("https://files.example.test/portrait.png");
  });

  it("uploads, links and previews a cropped profile photo", async () => {
    vi.mocked(graphqlClient)
      .mockResolvedValueOnce({ myPortalContext: portalContext })
      .mockResolvedValueOnce({ setMyPortalProfilePhoto: "file-photo-1" });
    vi.mocked(uploadFile).mockResolvedValue({
      id: "file-photo-1",
      fileName: "portrait.png",
      contentType: "image/png",
      sizeBytes: 1024,
      status: "AVAILABLE",
      scopeType: "TENANT",
    });

    render(
      <PortalContextProvider role="STUDENT">
        <PortalProfilePhoto displayName="Aditi Acharya" />
      </PortalContextProvider>,
    );

    const file = new File(["portrait"], "portrait.png", { type: "image/png" });
    fireEvent.change(await screen.findByLabelText("Choose profile photo"), {
      target: { files: [file] },
    });
    fireEvent.click(await screen.findByRole("button", { name: "Confirm photo" }));

    expect(await screen.findByText("Profile photo updated.")).toBeInTheDocument();
    expect(uploadFile).toHaveBeenCalledWith(
      expect.objectContaining({
        file,
        scopeType: "TENANT",
        metadata: { category: "portal_profile" },
      }),
    );
    await waitFor(() =>
      expect(
        vi
          .mocked(graphqlClient)
          .mock.calls.some(([query]) => String(query).includes("setMyPortalProfilePhoto")),
      ).toBe(true),
    );
    expect(getFileDownloadUrl).toHaveBeenCalledWith("file-photo-1");
    expect(await screen.findByRole("img", { name: "Aditi Acharya profile photo" })).toHaveAttribute(
      "src",
      "https://files.example.test/portrait.png",
    );
  });

  it("rejects unsupported image types before uploading", async () => {
    vi.mocked(graphqlClient).mockResolvedValue({ myPortalContext: portalContext });
    render(
      <PortalContextProvider role="STUDENT">
        <PortalProfilePhoto displayName="Aditi Acharya" />
      </PortalContextProvider>,
    );

    const file = new File(["not an image"], "notes.txt", { type: "text/plain" });
    fireEvent.change(await screen.findByLabelText("Choose profile photo"), {
      target: { files: [file] },
    });

    expect(await screen.findByRole("alert")).toHaveTextContent("Choose a JPG, PNG or WEBP image.");
    expect(uploadFile).not.toHaveBeenCalled();
  });
});
