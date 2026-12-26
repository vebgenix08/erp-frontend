import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getFileDownloadUrl, uploadFile } from "./files.api";
import { resetRequestSession } from "../../../shared/api/request-coordinator";

describe("file upload integrity", () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem("erp.cognito.idToken", "test-token");
  });
  afterEach(() => {
    resetRequestSession();
    localStorage.clear();
    sessionStorage.clear();
    vi.unstubAllGlobals();
  });
  it("sends metadata once, uploads bytes and only then completes the file", async () => {
    const calls: Array<{ url: string; body: unknown }> = [];
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation(async (url, init) => {
        calls.push({ url: String(url), body: init?.body });
        if (String(url).endsWith("/upload-url"))
          return new Response(
            JSON.stringify({
              file: { id: "file-1" },
              uploadUrl: "https://storage.test/upload",
              fields: { key: "tenant/file/photo.png", "Content-Type": "image/png" },
            }),
            { headers: { "content-type": "application/json" } },
          );
        if (String(url) === "https://storage.test/upload") expect(init?.method).toBe("POST");
        if (String(url) === "https://storage.test/upload")
          return new Response(null, { status: 200 });
        return new Response(JSON.stringify({ id: "file-1", status: "AVAILABLE" }), {
          headers: { "content-type": "application/json" },
        });
      }),
    );
    const file = new File(["photo"], "photo.png", { type: "image/png" });
    await expect(uploadFile({ file, scopeType: "TENANT" })).resolves.toMatchObject({
      status: "AVAILABLE",
    });
    expect(JSON.parse(String(calls[0]?.body))).toMatchObject({
      fileName: "photo.png",
      sizeBytes: 5,
    });
    expect(calls[1]?.body).toBeInstanceOf(FormData);
    expect((calls[1]?.body as FormData).get("file")).toBe(file);
    expect(calls[2]?.url).toContain("/files/file-1/complete-upload");
  });
  it("does not confirm an unsuccessful byte upload", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            file: { id: "file-1" },
            uploadUrl: "https://storage.test/upload",
            fields: {},
          }),
          { headers: { "content-type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(new Response(null, { status: 503 }));
    vi.stubGlobal("fetch", fetchMock);
    await expect(
      uploadFile({ file: new File(["photo"], "photo.png"), scopeType: "TENANT" }),
    ).rejects.toThrow("Upload failed");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it.each([503, 429])(
    "shares simultaneous file reads and retries a temporary %s once",
    async (status) => {
      const send = vi
        .fn()
        .mockResolvedValueOnce(new Response("Busy", { status }))
        .mockResolvedValueOnce(Response.json({ downloadUrl: "https://files.test/document.pdf" }));
      vi.stubGlobal("fetch", send);
      const link = "https://files.test/document.pdf";
      await expect(
        Promise.all([getFileDownloadUrl("file-A"), getFileDownloadUrl("file-A")]),
      ).resolves.toEqual([link, link]);
      expect(send).toHaveBeenCalledTimes(2);
    },
  );
  it.each([
    [403, 1],
    [404, 1],
    [503, 2],
  ])("bounds failures on download %s", async (status, attempts) => {
    const send = vi
      .fn()
      .mockImplementation(async () => Response.json({ message: "Unavailable" }, { status }));
    vi.stubGlobal("fetch", send);
    await expect(getFileDownloadUrl("file-A")).rejects.toMatchObject({ status });
    expect(send).toHaveBeenCalledTimes(attempts);
  });
  it("does not replay upload creation on a 503", async () => {
    const send = vi.fn().mockImplementation(async () => new Response(null, { status: 503 }));
    vi.stubGlobal("fetch", send);
    await expect(
      uploadFile({ file: new File(["a"], "a.pdf"), scopeType: "TENANT" }),
    ).rejects.toMatchObject({ status: 503 });
    expect(send).toHaveBeenCalledTimes(1);
  });
});
