import { useEffect, useLayoutEffect, useState } from "react";

export type PortalTheme = "light" | "dark" | "matte";
type Preference = { mode: "light" | "dark" | null; darkStyle: "dark" | "matte" };
const storageKey = "vebgenix.portal.theme";
const darkPreference = "(prefers-color-scheme: dark)";

// Keep the original light/dark settings readable and remember the chosen
// dark palette when the header toggle temporarily switches to light.
function readPreference(): Preference {
  try {
    const value = window.localStorage.getItem(storageKey);
    if (value === "dark" || value === "light") return { mode: value, darkStyle: "dark" };
    if (value === "matte" || value === "light-matte") {
      return { mode: value === "matte" ? "dark" : "light", darkStyle: "matte" };
    }
  } catch {
    // Private browsing can disable storage.
  }
  return { mode: null, darkStyle: "dark" };
}

function resolveTheme({ mode, darkStyle }: Preference, systemDark: boolean): PortalTheme {
  return (mode ?? (systemDark ? "dark" : "light")) === "dark" ? darkStyle : "light";
}

const prefersDark = () => window.matchMedia?.(darkPreference)?.matches ?? false;

export function getPortalTheme(): PortalTheme {
  return resolveTheme(readPreference(), prefersDark());
}

export function usePortalTheme() {
  const [preference, setPreference] = useState(readPreference);
  const [systemDark, setSystemDark] = useState(prefersDark);
  const theme = resolveTheme(preference, systemDark);

  useEffect(() => {
    const media = window.matchMedia?.(darkPreference);
    const syncMedia = () => setSystemDark(media?.matches ?? false);
    const syncPreference = (event: StorageEvent) => {
      if (event.key === storageKey || event.key === null) setPreference(readPreference());
    };
    media?.addEventListener?.("change", syncMedia);
    window.addEventListener("storage", syncPreference);
    return () => {
      media?.removeEventListener?.("change", syncMedia);
      window.removeEventListener("storage", syncPreference);
    };
  }, []);

  // Include dialogs rendered outside the layout and restore the app on portal exit.
  useLayoutEffect(() => {
    const { body } = document;
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    const previousColor = meta?.content;
    body.dataset.portalTheme = theme;
    if (meta) meta.content = getComputedStyle(body).backgroundColor;
    return () => {
      delete body.dataset.portalTheme;
      if (meta && previousColor !== undefined) meta.content = previousColor;
    };
  }, [theme]);

  function chooseTheme(next: PortalTheme) {
    const darkStyle = next === "light" ? preference.darkStyle : next;
    setPreference({ mode: next === "light" ? "light" : "dark", darkStyle });
    try {
      window.localStorage.setItem(
        storageKey,
        next === "light" && darkStyle === "matte" ? "light-matte" : next,
      );
    } catch {
      // The selection still works during this session.
    }
  }

  function toggleTheme() {
    chooseTheme(theme === "light" ? preference.darkStyle : "light");
  }

  return { theme, chooseTheme, toggleTheme };
}
