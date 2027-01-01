import { useEffect, useState } from "react";
import {
  getWorkspaceImage,
  peekWorkspaceImage,
  readBranding,
  rememberBranding,
} from "../../session/model/workspace-cache";
import { getInstitutionBranding } from "../api/settings.api";
import { subscribeToBrandingRefresh, subscribeToInstitutionBranding } from "./institution-branding";

type Branding = {
  name: string | null;
  logoUrl: string | null;
  logoLoading: boolean;
  logoError: boolean;
};

const initial: Branding = { name: null, logoUrl: null, logoLoading: true, logoError: false };

function initialBranding(tenantId: string | undefined): Branding {
  const cached = readBranding(tenantId);
  if (!cached) return initial;
  const logoUrl = peekWorkspaceImage("logo", cached.logoFileId);
  return { ...initial, name: cached.name, logoUrl, logoLoading: !!cached.logoFileId && !logoUrl };
}

export function useInstitutionBranding(tenantId: string | undefined) {
  const [branding, setBranding] = useState(() => initialBranding(tenantId));

  useEffect(() => {
    let active = true;
    let revision = 0;
    let lastSuccess = 0;
    let lastFile: string | null = null;
    let pending = false;
    setBranding(initialBranding(tenantId));
    const refresh = async (force = false): Promise<void> => {
      if (!force && (pending || (lastSuccess && Date.now() - lastSuccess < 5 * 60_000))) return;
      pending = true;
      const current = ++revision;
      const stored = force ? null : readBranding(tenantId);
      try {
        const profile = stored ? { ...stored, logoUrl: null } : await getInstitutionBranding(force);
        if (!active || current !== revision) return;
        if (!stored && profile && (profile.logoFileId || !profile.logoUrl))
          rememberBranding(tenantId, profile);
        const name = profile?.name ?? null;
        const file = profile?.logoFileId ?? null;
        if (file && lastFile !== file && !peekWorkspaceImage("logo", file)) {
          setBranding({ ...initial, name });
        }
        lastFile = file;
        const logoUrl = file ? await getWorkspaceImage("logo", file) : (profile?.logoUrl ?? null);
        if (!active || current !== revision) return;
        lastSuccess = Date.now();
        setBranding({ name, logoUrl, logoLoading: false, logoError: false });
      } catch {
        if (active && current === revision && stored) {
          // A logo can be replaced by another device while this tab still has the old ID.
          await refresh(true);
          return;
        }
        if (active && current === revision) {
          setBranding((prev) => ({ ...prev, logoLoading: false, logoError: !prev.logoUrl }));
        }
      } finally {
        if (current === revision) pending = false;
      }
    };
    const unsubscribe = subscribeToInstitutionBranding((update) => {
      if (update.logoUrl !== undefined) {
        revision++;
        pending = false;
        lastSuccess = Date.now();
        lastFile = null;
      }
      setBranding((prev) => ({
        ...prev,
        ...(update.name !== undefined ? { name: update.name } : {}),
        ...(update.logoUrl !== undefined
          ? { logoUrl: update.logoUrl, logoLoading: false, logoError: false }
          : {}),
      }));
    });
    const onFocus = () => void refresh();
    const stopRefresh = subscribeToBrandingRefresh(() => void refresh(true));
    void refresh();
    const timer = window.setInterval(onFocus, 45 * 60 * 1000);
    window.addEventListener("focus", onFocus);
    return () => {
      active = false;
      unsubscribe();
      window.clearInterval(timer);
      stopRefresh();
      window.removeEventListener("focus", onFocus);
    };
  }, [tenantId]);
  return branding;
}
