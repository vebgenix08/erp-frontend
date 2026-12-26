import { useEffect, useState } from "react";
import { getFileDownloadUrl } from "../../storage/api/files.api";
import { getInstitutionBranding } from "../api/settings.api";
import { subscribeToInstitutionBranding } from "./institution-branding";

type Branding = {
  name: string | null;
  logoUrl: string | null;
  logoLoading: boolean;
  logoError: boolean;
};

const initial: Branding = { name: null, logoUrl: null, logoLoading: true, logoError: false };

export function useInstitutionBranding(tenantId: string | undefined) {
  const [branding, setBranding] = useState(initial);

  useEffect(() => {
    let active = true;
    let revision = 0;
    let lastSuccess = 0;
    let lastFile: string | null = null;
    let pending = false;
    setBranding(initial);
    const refresh = async () => {
      if (pending || (lastSuccess && Date.now() - lastSuccess < 40 * 60_000)) return;
      pending = true;
      const current = ++revision;
      try {
        const profile = await getInstitutionBranding();
        if (!active || current !== revision) return;
        const name = profile?.name ?? null;
        const file = profile?.logoFileId ?? null;
        if (file && lastFile !== file) {
          setBranding({ ...initial, name });
        }
        lastFile = file;
        const logoUrl = file ? await getFileDownloadUrl(file) : (profile?.logoUrl ?? null);
        if (!active || current !== revision) return;
        lastSuccess = Date.now();
        setBranding({ name, logoUrl, logoLoading: false, logoError: false });
      } catch {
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
    void refresh();
    const timer = window.setInterval(refresh, 45 * 60 * 1000);
    window.addEventListener("focus", refresh);
    return () => {
      active = false;
      unsubscribe();
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, [tenantId]);
  return branding;
}
