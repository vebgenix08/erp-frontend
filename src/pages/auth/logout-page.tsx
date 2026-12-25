import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { logoutSession } from "../../features/session/api/session.api";
import { useSession } from "../../features/session/model/session-provider";
import { LoadingScreen } from "../../shared/ui/offline-screen";
import { detachCurrentPushSubscription } from "../../shared/pwa/push-notifications";

export function LogoutPage() {
  const { clearSession } = useSession();
  const navigate = useNavigate();
  useEffect(() => {
    let active = true;
    void detachCurrentPushSubscription()
      .catch(() => undefined)
      .then(() => logoutSession())
      .catch(() => ({ success: false }))
      .finally(() => {
        if (!active) return;
        clearSession();
        navigate("/login", { replace: true });
      });
    return () => {
      active = false;
    };
  }, [clearSession, navigate]);
  return <LoadingScreen label="Signing out…" />;
}
