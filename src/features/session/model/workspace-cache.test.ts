import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getFileDownloadUrl } from "../../storage/api/files.api";

vi.mock("../../storage/api/files.api", () => ({ getFileDownloadUrl: vi.fn() }));

const link = "https://storage.invalid/photo?X-Amz-Signature=temp";
const image = () =>
  new Response(new Uint8Array([1, 2, 3]), { headers: { "Content-Type": "image/png" } });
const fetched = vi.fn(async () => image());
const revoked = vi.fn();
const files = new Map<string, Response>();
let cache: typeof import("./workspace-cache");
let id = 0;

async function boot(tenant = "north", user = "user-a") {
  vi.resetModules();
  cache = await import("./workspace-cache");
  cache.activateWorkspaceCache(tenant, user);
}

describe("workspace images", () => {
  beforeEach(async () => {
    files.clear();
    vi.clearAllMocks();
    vi.mocked(getFileDownloadUrl).mockResolvedValue(link);
    vi.stubGlobal("fetch", fetched);
    vi.stubGlobal(
      "URL",
      class extends URL {
        static createObjectURL = () => "blob:cached-" + ++id;
        static revokeObjectURL = revoked;
      },
    );
    vi.stubGlobal("caches", {
      open: async () => ({
        put: async (key: string, value: Response) => files.set(key, value),
        match: async (key: string) => files.get(key)?.clone(),
        delete: async (key: string) => files.delete(key),
      }),
      delete: async () => files.clear(),
    });
    await boot();
  });

  afterEach(async () => {
    await cache.clearWorkspaceCache();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("shares the signing request across components, then reuses the image on reload", async () => {
    const first = cache.getWorkspaceImage("logo", "logo-1");
    expect(cache.getWorkspaceImage("logo", "logo-1")).toBe(first);
    const url = await first;
    expect(url).toMatch(/^blob:/);
    expect(await cache.getWorkspaceImage("logo", "logo-1")).toBe(url);
    await vi.waitFor(() => expect(files.size).toBe(1));
    const [key, response] = [...files][0]!;
    expect(key).toBe(window.location.origin + "/__erp_workspace__/logo");
    expect(response.url).toBe("");
    expect(JSON.stringify([...response.headers])).not.toContain("Signature");
    await boot();
    expect(await cache.getWorkspaceImage("logo", "logo-1")).toMatch(/^blob:/);
    expect(getFileDownloadUrl).toHaveBeenCalledTimes(1);
    expect(fetched).toHaveBeenCalledTimes(1);
  });

  it("keeps at most one copy of each type and removes only the changed photo", async () => {
    const logo = await cache.getWorkspaceImage("logo", "logo-1");
    const old = await cache.getWorkspaceImage("photo", "photo-1");
    const next = await cache.getWorkspaceImage("photo", "photo-2");
    expect(next).not.toBe(old);
    expect(revoked).toHaveBeenCalledWith(old);
    await vi.waitFor(() => expect(files.size).toBe(2));
    await cache.forgetWorkspaceImage("photo");
    expect(files.size).toBe(1);
    expect(revoked).toHaveBeenCalledWith(next);
    expect(await cache.getWorkspaceImage("logo", "logo-1")).toBe(logo);
    expect(getFileDownloadUrl).toHaveBeenCalledTimes(3);
  });

  it.each([
    ["south", "user-a"],
    ["north", "user-b"],
  ])("isolates cached data from %s / %s", async (tenant, user) => {
    cache.rememberBranding("north", { name: "North Campus", logoFileId: "logo-1" });
    await cache.getWorkspaceImage("photo", "photo-1");
    await vi.waitFor(() => expect(files.size).toBe(1));
    await boot(tenant, user);
    expect(cache.readBranding(tenant)).toBeNull();
    await cache.getWorkspaceImage("photo", "photo-1");
    expect(getFileDownloadUrl).toHaveBeenCalledTimes(2);
    await cache.clearWorkspaceCache();
    expect(files.size).toBe(0);
    expect(sessionStorage.getItem("erp:workspace-brand")).toBeNull();
  });

  it("expires metadata and photos independently, without persisting extra fields", async () => {
    const brand = {
      name: "North Campus",
      logoFileId: "logo-1",
      logoUrl: link,
      contactEmail: "private@example.org",
    };
    cache.rememberBranding("north", brand);
    expect(cache.readBranding("north")).toEqual({ name: brand.name, logoFileId: brand.logoFileId });
    expect(sessionStorage.getItem("erp:workspace-brand")).not.toMatch(/Signature|contactEmail/);
    const url = await cache.getWorkspaceImage("photo", "photo-1");
    vi.useFakeTimers();
    vi.advanceTimersByTime(6 * 60_000);
    expect(cache.readBranding("north")).toBeNull();
    expect(await cache.getWorkspaceImage("photo", "photo-1")).toBe(url);
    vi.advanceTimersByTime(35 * 60_000);
    expect(await cache.getWorkspaceImage("photo", "photo-1")).not.toBe(url);
    expect(fetched).toHaveBeenCalledTimes(2);
  });

  it("does not repopulate a signed-out session when a late request finishes", async () => {
    let finish!: (value: Response) => void;
    fetched.mockImplementationOnce(
      () =>
        new Promise<Response>((resolve) => {
          finish = resolve;
        }),
    );
    const late = cache.getWorkspaceImage("photo", "old");
    await vi.waitFor(() => expect(fetched).toHaveBeenCalledOnce());
    await cache.clearWorkspaceCache();
    finish(image());
    await expect(late).rejects.toMatchObject({ name: "AbortError" });
    expect(files.size).toBe(0);
  });

  it("uses memory when the browser blocks Cache Storage", async () => {
    vi.stubGlobal("caches", {
      open: async () => {
        throw new Error("blocked");
      },
    });
    const photo = await cache.getWorkspaceImage("photo", "photo-1");
    expect(photo).toMatch(/^blob:/);
    expect(await cache.getWorkspaceImage("photo", "photo-1")).toBe(photo);
    expect(fetched).toHaveBeenCalledOnce();
  });

  it("falls back to normal display without storing invalid, oversized or inaccessible content", async () => {
    fetched.mockResolvedValueOnce(new Response("unsupported"));
    fetched.mockResolvedValueOnce(new Response(null, { headers: { "content-length": "5242881" } }));
    fetched.mockRejectedValueOnce(new TypeError("Cross-origin read blocked"));
    for (const file of ["one", "two", "three"]) {
      expect(await cache.getWorkspaceImage("logo", file)).toBe(link);
    }
    expect(files.size).toBe(0);
  });
});
