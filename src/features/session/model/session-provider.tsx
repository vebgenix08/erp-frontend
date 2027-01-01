import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useRef,
  type ReactNode,
} from "react";
import { activateWorkspaceCache, clearWorkspaceCache } from "./workspace-cache";
import { fetchSession } from "../api/session.api";
import {
  storeCognitoSessionTokens,
  clearCognitoIdToken,
  subscribeToCognitoSessionChanges,
} from "../../../shared/auth/cognito-token";
import type { CognitoSessionTokens } from "../../../shared/auth/cognito-client";
import { OFFLINE_SESSION_MESSAGE, type SessionPayload, type SessionStatus } from "./session.types";
import { isSessionExpiredError, SESSION_EXPIRED_EVENT } from "../../../shared/auth/session-expiry";

interface SessionContextValue {
  status: SessionStatus;
  session: SessionPayload | null;
  error: string | null;
  failure: Error | null;
  expired: boolean;
  refreshSession: () => Promise<void>;
  establishSession: (tokens: CognitoSessionTokens) => Promise<void>;
  clearSession: () => void;
}

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<SessionPayload | null>(null);
  const [status, setStatus] = useState<SessionStatus>("loading");
  const [failure, setFailure] = useState<Error | null>(null);
  const [expired, setExpired] = useState(false);
  const sessionRevision = useRef(0);

  const refreshSession = useCallback(async () => {
    const revision = ++sessionRevision.current;
    setStatus("loading");
    setExpired(false);
    setFailure(null);
    try {
      if (navigator.onLine === false) throw new Error(OFFLINE_SESSION_MESSAGE);
      const nextSession = await fetchSession();
      if (revision !== sessionRevision.current) return;
      activateWorkspaceCache(
        nextSession.selectedTenant?.tenantId ?? nextSession.tenant?.tenantId,
        nextSession.user.id,
      );
      setSession(nextSession);
      setStatus("authenticated");
    } catch (err) {
      if (revision !== sessionRevision.current) return;
      const message = err instanceof Error ? err.message : "Unable to load session";
      const staleLocalSession = isSessionExpiredError(err);
      if (staleLocalSession) {
        void clearWorkspaceCache();
        clearCognitoIdToken();
        setSession(null);
        setStatus("anonymous");
        setExpired(!/no active cognito session/i.test(message));
        setFailure(null);
      } else {
        setSession(null);
        setStatus("error");
        setFailure(err instanceof Error ? err : new Error(message));
      }
    }
  }, []);

  const establishSession = useCallback(
    async (tokens: CognitoSessionTokens) => {
      void clearWorkspaceCache();
      storeCognitoSessionTokens(tokens);
      await refreshSession();
    },
    [refreshSession],
  );

  const clearSession = useCallback(() => {
    sessionRevision.current += 1;
    void clearWorkspaceCache();
    clearCognitoIdToken();
    setSession(null);
    setStatus("anonymous");
    setExpired(false);
    setFailure(null);
  }, []);

  useEffect(() => {
    void refreshSession();
  }, [refreshSession]);

  useEffect(() => {
    const endSession = () => {
      clearSession();
      setExpired(true);
    };
    window.addEventListener(SESSION_EXPIRED_EVENT, endSession);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, endSession);
  }, [clearSession]);

  useEffect(
    () =>
      subscribeToCognitoSessionChanges((authenticated) => {
        if (authenticated) void refreshSession();
        else clearSession();
      }),
    [clearSession, refreshSession],
  );

  const value = useMemo<SessionContextValue>(
    () => ({
      status,
      session,
      error: failure?.message ?? null,
      failure,
      expired,
      refreshSession,
      establishSession,
      clearSession,
    }),
    [clearSession, expired, failure, establishSession, refreshSession, session, status],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

// The hook intentionally shares this module with its provider so both use one private context.
// eslint-disable-next-line react-refresh/only-export-components
export function useSession() {
  const context = useContext(SessionContext);
  if (!context) {
    throw new Error("useSession must be used within SessionProvider");
  }
  return context;
}
