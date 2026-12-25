import { resetRequestSession } from "../api/request-coordinator";
import { refreshCognitoSession } from "./cognito-client";

type TokenProvider = () => string | null | Promise<string | null>;

export const COGNITO_ID_TOKEN_STORAGE_KEY = "erp.cognito.idToken";
const ACCESS_TOKEN_STORAGE_KEY = "erp.cognito.accessToken";
const REFRESH_TOKEN_STORAGE_KEY = "erp.cognito.refreshToken";
const REFRESH_BEFORE_EXPIRY_MS = 2 * 60 * 1000;

function sharedStorage(): Storage | undefined {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
}

function tabStorage(): Storage | undefined {
  try {
    return globalThis.sessionStorage;
  } catch {
    return undefined;
  }
}

function readStoredValue(key: string): string | null {
  const shared = sharedStorage();
  try {
    const value = shared?.getItem(key);
    if (value) return value;
  } catch {
    // Fall back to the current tab if shared browser storage is unavailable.
  }
  const tab = tabStorage();
  try {
    const value = tab?.getItem(key) ?? null;
    if (value && shared) {
      try {
        shared.setItem(key, value);
        tab?.removeItem(key);
      } catch {
        // Keep using the tab token if migration is blocked by the browser.
      }
    }
    return value;
  } catch {
    return null;
  }
}

function writeStoredValue(key: string, value: string): void {
  const shared = sharedStorage();
  try {
    if (shared) {
      shared.setItem(key, value);
      tabStorage()?.removeItem(key);
      return;
    }
  } catch {
    // Fall through to per-tab storage when localStorage is blocked.
  }
  try {
    tabStorage()?.setItem(key, value);
  } catch {
    // Storage can be disabled by the browser; the in-memory session still works.
  }
}

function removeStoredValue(key: string): void {
  for (const storage of [sharedStorage(), tabStorage()]) {
    try {
      storage?.removeItem(key);
    } catch {
      // Best-effort cleanup in restricted browser contexts.
    }
  }
}

function readStoredToken(): string | null {
  return readStoredValue(COGNITO_ID_TOKEN_STORAGE_KEY);
}

let provider: TokenProvider = readStoredToken;
let refreshInFlight: Promise<import("./cognito-client").CognitoSessionTokens | null> | null = null;

function tokenExpiresAt(token: string): number | null {
  try {
    const payload = token.split(".")[1];
    if (!payload) return null;
    const normalized = payload.replaceAll("-", "+").replaceAll("_", "/");
    const decoded = JSON.parse(globalThis.atob(normalized)) as { exp?: unknown };
    return typeof decoded.exp === "number" ? decoded.exp * 1000 : null;
  } catch {
    return null;
  }
}

async function refreshStoredSession(
  currentToken: string,
  force = false,
): Promise<import("./cognito-client").CognitoSessionTokens | null> {
  const refreshToken = readStoredValue(REFRESH_TOKEN_STORAGE_KEY);
  if (!refreshToken) {
    const accessToken = readStoredValue(ACCESS_TOKEN_STORAGE_KEY);
    const accessExpiry = accessToken ? tokenExpiresAt(accessToken) : null;
    return {
      idToken: currentToken,
      accessToken:
        force && accessExpiry !== null && accessExpiry <= Date.now() ? "" : (accessToken ?? ""),
    };
  }

  const expiresAt = tokenExpiresAt(currentToken);
  if (!force && expiresAt !== null && expiresAt - Date.now() > REFRESH_BEFORE_EXPIRY_MS) {
    return {
      idToken: currentToken,
      accessToken: readStoredValue(ACCESS_TOKEN_STORAGE_KEY) ?? "",
    };
  }

  if (!refreshInFlight) {
    refreshInFlight = refreshCognitoSession(refreshToken)
      .then((tokens) => {
        storeCognitoSessionTokens({ ...tokens, refreshToken: tokens.refreshToken ?? refreshToken });
        return tokens;
      })
      .catch((error: unknown) => {
        const currentExpiry = tokenExpiresAt(currentToken);
        if (currentExpiry !== null && currentExpiry > Date.now()) {
          return {
            idToken: currentToken,
            accessToken: readStoredValue(ACCESS_TOKEN_STORAGE_KEY) ?? "",
          };
        }
        // A connectivity or service failure doesn't invalidate a refresh token.
        // Propagate it without returning the expired ID token so the page can retry.
        if (
          !(
            error instanceof Error &&
            "code" in error &&
            (error.code === "NotAuthorizedException" ||
              error.code === "UserNotFoundException" ||
              error.code === "PasswordResetRequiredException")
          )
        )
          throw error;
        clearCognitoIdToken();
        return null;
      })
      .finally(() => {
        refreshInFlight = null;
      });
  }
  return refreshInFlight;
}

export function setCognitoIdTokenProvider(nextProvider: TokenProvider): void {
  resetRequestSession();
  provider = nextProvider;
}

export function hasStoredCognitoSession(): boolean {
  return provider === readStoredToken && Boolean(readStoredToken());
}

export async function getCognitoIdToken(): Promise<string | null> {
  const token = await provider();
  const currentToken = token?.trim();
  if (!currentToken) return null;
  if (provider !== readStoredToken) return currentToken;
  return (await refreshStoredSession(currentToken))?.idToken ?? null;
}

export async function getCognitoAccessToken(): Promise<string | null> {
  const idToken = await getCognitoIdToken();
  if (!idToken || provider !== readStoredToken) return null;
  const accessToken = readStoredValue(ACCESS_TOKEN_STORAGE_KEY);
  const expiresAt = accessToken ? tokenExpiresAt(accessToken) : null;
  if (accessToken && (expiresAt === null || expiresAt - Date.now() > REFRESH_BEFORE_EXPIRY_MS)) {
    return accessToken;
  }
  return (await refreshStoredSession(idToken, true))?.accessToken || null;
}

export function storeCognitoIdToken(token: string): void {
  storeCognitoSessionTokens({ idToken: token });
}

export function storeCognitoSessionTokens(input: {
  idToken: string;
  accessToken?: string;
  refreshToken?: string;
}): void {
  resetRequestSession();
  if (input.accessToken) writeStoredValue(ACCESS_TOKEN_STORAGE_KEY, input.accessToken);
  else removeStoredValue(ACCESS_TOKEN_STORAGE_KEY);
  if (input.refreshToken) {
    writeStoredValue(REFRESH_TOKEN_STORAGE_KEY, input.refreshToken);
  } else {
    removeStoredValue(REFRESH_TOKEN_STORAGE_KEY);
  }
  // Write the ID token last so another tab sees a complete token pair on login.
  writeStoredValue(COGNITO_ID_TOKEN_STORAGE_KEY, input.idToken);
}

export function clearCognitoIdToken(): void {
  resetRequestSession();
  removeStoredValue(COGNITO_ID_TOKEN_STORAGE_KEY);
  removeStoredValue(ACCESS_TOKEN_STORAGE_KEY);
  removeStoredValue(REFRESH_TOKEN_STORAGE_KEY);
}

export function subscribeToCognitoSessionChanges(
  listener: (authenticated: boolean) => void,
): () => void {
  if (typeof window === "undefined") return () => undefined;
  const onStorage = (event: StorageEvent) => {
    if (event.key !== COGNITO_ID_TOKEN_STORAGE_KEY) return;
    listener(Boolean(event.newValue));
  };
  window.addEventListener("storage", onStorage);
  return () => window.removeEventListener("storage", onStorage);
}
