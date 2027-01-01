import { useState } from "react";
import { useLocation } from "react-router-dom";
import { portalAudience, type PortalAudience } from "../../../shared/lib/portal-recovery";
import { LoadingScreen } from "../../../shared/ui/offline-screen";
import { isInstalledMobileApp } from "../../../shared/pwa/is-installed-mobile-app";
import { getPortalTheme } from "../model/use-portal-theme";
import "./portal-launch.css";

export function PortalLaunch({
  label,
  audience,
}: {
  label: string;
  audience?: PortalAudience | undefined;
}) {
  const [theme] = useState(getPortalTheme);
  return (
    <>
      <div className="portal-launch" data-portal-theme={theme} role="status" aria-busy="true">
        <div className="portal-launch-brand">
          <img src="/brand/vebgenix-logo.svg" alt="" width="96" height="90" />
          <strong>Vebgenix</strong>
          <span>
            {audience === "parent"
              ? "Parent portal"
              : audience === "student"
                ? "Student portal"
                : "Educational ERP"}
          </span>
        </div>
        <div className="portal-launch-status">
          <span aria-hidden="true" />
          {label}
        </div>
      </div>
      <div className="hidden lg:block">
        <LoadingScreen label={label} />
      </div>
    </>
  );
}

export function WorkspaceLaunch({ label }: { label: string }) {
  const { pathname } = useLocation();
  const audience = portalAudience(pathname);
  if (audience || ((pathname === "/login" || pathname === "/") && isInstalledMobileApp())) {
    return <PortalLaunch label={label} audience={audience} />;
  }
  return <LoadingScreen label={label} />;
}
