import { forgetBranding } from "../../session/model/workspace-cache";

export const INSTITUTION_BRANDING_UPDATED_EVENT = "erp:institution-branding-updated";

export interface InstitutionBrandingUpdate {
  name?: string | null;
  logoUrl?: string | null;
}

export function publishInstitutionBranding(
  update: InstitutionBrandingUpdate,
  notifyOtherTabs = true,
): void {
  forgetBranding();
  if (notifyOtherTabs && typeof window.BroadcastChannel === "function") {
    // Other tabs must fetch their own data. Never broadcast a signed or blob URL.
    try {
      const channel = new window.BroadcastChannel(INSTITUTION_BRANDING_UPDATED_EVENT);
      channel.postMessage("refresh");
      channel.close();
    } catch {
      // Browser policy may block cross-tab communication.
    }
  }
  window.dispatchEvent(
    new CustomEvent<InstitutionBrandingUpdate>(INSTITUTION_BRANDING_UPDATED_EVENT, {
      detail: update,
    }),
  );
}

export function subscribeToBrandingRefresh(refresh: () => void): () => void {
  if (typeof window.BroadcastChannel === "function") {
    try {
      const channel = new window.BroadcastChannel(INSTITUTION_BRANDING_UPDATED_EVENT);
      channel.onmessage = (event) => {
        if (event.data === "refresh") {
          forgetBranding();
          refresh();
        }
      };
      return () => channel.close();
    } catch {
      // Continue with normal expiry when cross-tab messaging is unavailable.
    }
  }
  return () => undefined;
}

export function subscribeToInstitutionBranding(
  listener: (update: InstitutionBrandingUpdate) => void,
): () => void {
  const handle = (event: Event) => {
    listener((event as CustomEvent<InstitutionBrandingUpdate>).detail);
  };
  window.addEventListener(INSTITUTION_BRANDING_UPDATED_EVENT, handle);
  return () => window.removeEventListener(INSTITUTION_BRANDING_UPDATED_EVENT, handle);
}
