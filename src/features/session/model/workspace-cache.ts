import { getFileDownloadUrl } from "../../storage/api/files.api";

// Two private image slots, separate from the PWA shell. Never write bearer
// URLs, credentials, contact details or permission data into this cache.
const CACHE = "erp-workspace-images-v1";
const BRAND = "erp:workspace-brand";
const MAX_BYTES = 5 * 1024 * 1024;
const IMAGE_TTL = 40 * 60_000;
const BRAND_TTL = 5 * 60_000;
type Kind = "logo" | "photo";
type Entry = { fileId: string; url: string; until: number };
type Brand = { name: string; logoFileId?: string | null };
let owner = "";
let currentTenant: string | undefined;
const memory = new Map<Kind, Entry>();
const requests = new Map<Kind, { fileId: string; promise: Promise<string> }>();
const revisions = { logo: 0, photo: 0 };
let diskWork = Promise.resolve();

function disk(task: () => Promise<void>) {
  // Serialize writes and deletes so a late response cannot undo sign-out.
  diskWork = diskWork.then(task).catch(() => undefined);
  return diskWork;
}

function forget(kind: Kind) {
  revisions[kind]++;
  requests.delete(kind);
  const entry = memory.get(kind);
  if (entry?.url.startsWith("blob:")) URL.revokeObjectURL(entry.url);
  memory.delete(kind);
}

export function clearWorkspaceCache() {
  owner = "";
  currentTenant = undefined;
  forget("logo");
  forget("photo");
  forgetBranding();
  return disk(async () => {
    await window.caches?.delete(CACHE);
  });
}

// Called only after the server has verified the current session.
export function activateWorkspaceCache(tenantId: string | undefined, userId: string) {
  const next = tenantId && userId ? JSON.stringify([tenantId, userId]) : "";
  if (owner === next) return;
  if (owner) void clearWorkspaceCache();
  owner = next;
  currentTenant = tenantId;
}

export function forgetBranding() {
  try {
    sessionStorage.removeItem(BRAND);
  } catch {
    /* Storage may be disabled. */
  }
}

export function readBranding(tenantId: string | undefined): Brand | null {
  if (!owner || !tenantId || tenantId !== currentTenant) return null;
  try {
    const saved = JSON.parse(sessionStorage.getItem(BRAND) ?? "null");
    if (
      saved?.owner === owner &&
      saved.tenantId === tenantId &&
      saved.until > Date.now() &&
      typeof saved.name === "string" &&
      (saved.logoFileId === null || typeof saved.logoFileId === "string")
    ) {
      return { name: saved.name, logoFileId: saved.logoFileId };
    }
    if (saved) forgetBranding();
  } catch {
    /* Fall through to a fresh lookup. */
  }
  return null;
}

export function rememberBranding(tenantId: string | undefined, brand: Brand | null) {
  if (!owner || !tenantId || tenantId !== currentTenant || !brand?.name) return;
  try {
    sessionStorage.setItem(
      BRAND,
      JSON.stringify({
        owner,
        tenantId,
        name: brand.name,
        logoFileId: brand.logoFileId ?? null,
        until: Date.now() + BRAND_TTL,
      }),
    );
  } catch {
    /* A blocked or full store must not block navigation. */
  }
}

export function forgetWorkspaceImage(kind: Kind) {
  forget(kind);
  const key = slot(kind);
  return disk(async () => {
    await (await window.caches?.open(CACHE))?.delete(key);
  });
}

function slot(kind: Kind) {
  return new URL("/__erp_workspace__/" + kind, window.location.origin).href;
}

function validImage(blob: Blob) {
  return (
    blob.size > 0 && blob.size <= MAX_BYTES && /^image\/(png|jpeg|webp|gif|avif)$/i.test(blob.type)
  );
}

async function load(kind: Kind, fileId: string, revision: number) {
  const current = () => revisions[kind] === revision;
  const key = slot(kind);
  const tag = encodeURIComponent(JSON.stringify([owner, fileId]));
  const display = (blob: Blob, until: number) => {
    if (!current()) throw new DOMException("Image replaced", "AbortError");
    const url = URL.createObjectURL(blob);
    const old = memory.get(kind);
    memory.set(kind, { fileId, url, until });
    if (old?.url.startsWith("blob:")) URL.revokeObjectURL(old.url);
    return url;
  };
  try {
    await diskWork;
    const saved = await (await window.caches?.open(CACHE))?.match(key);
    if (saved && saved.headers.get("x-erp-image") === tag) {
      const until = Number(saved.headers.get("x-erp-until"));
      if (until > Date.now()) {
        const blob = await saved.blob();
        if (validImage(blob)) return display(blob, until);
      }
    }
  } catch {
    /* Private browsing and low disk space can disable Cache Storage. */
  }

  if (!current()) throw new DOMException("Image replaced", "AbortError");
  const signed = await getFileDownloadUrl(fileId);
  if (!current()) throw new DOMException("Image replaced", "AbortError");
  try {
    const response = await fetch(signed, {
      credentials: "omit",
      cache: "no-store",
      signal: AbortSignal.timeout(12000),
    });
    if (!current()) throw new DOMException("Image replaced", "AbortError");
    if (!response.ok || Number(response.headers.get("content-length")) > MAX_BYTES) return signed;
    const blob = await response.blob();
    if (!current()) throw new DOMException("Image replaced", "AbortError");
    if (!validImage(blob)) return signed;
    const until = Date.now() + IMAGE_TTL;
    const url = display(blob, until);
    void disk(async () => {
      if (!current()) return;
      const cache = await window.caches?.open(CACHE);
      if (cache && current())
        await cache.put(
          key,
          new Response(blob, {
            headers: { "x-erp-image": tag, "x-erp-until": String(until) },
          }),
        );
    });
    return url;
  } catch (error) {
    if (!current()) throw error;
    // Legacy buckets may permit <img> display but not cross-origin reads.
    return signed;
  }
}

export function peekWorkspaceImage(kind: Kind, fileId?: string | null): string | null {
  const hit = memory.get(kind);
  return hit && hit.fileId === fileId && hit.until > Date.now() ? hit.url : null;
}

export function getWorkspaceImage(kind: Kind, fileId: string): Promise<string> {
  if (!owner || typeof URL.createObjectURL !== "function") return getFileDownloadUrl(fileId);
  const hit = peekWorkspaceImage(kind, fileId);
  if (hit) return Promise.resolve(hit);
  const pending = requests.get(kind);
  if (pending?.fileId === fileId) return pending.promise;
  const revision = ++revisions[kind];
  const promise = load(kind, fileId, revision).finally(() => {
    if (revisions[kind] === revision) requests.delete(kind);
  });
  requests.set(kind, { fileId, promise });
  return promise;
}
