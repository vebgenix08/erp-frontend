import { resetRequestSession } from "../api/request-coordinator";
import { refreshCognitoSession } from "./cognito-client";

type TokenProvider = () => string | null | Promise<string | null>;

const ID_TOKEN_STORAGE_KEY = "erp.cognito.idToken";
const REFRESH_TOKEN_STORAGE_KEY = "erp.cognito.refreshToken";
const REFRESH_BEFORE_EXPIRY_MS = 2 * 60 * 1000;

function readStoredToken(): string | null {
  return globalThis.sessionStorage?.getItem(ID_TOKEN_STORAGE_KEY) ?? null;
}

let provider: TokenProvider = readStoredToken;
let refreshInFlight: Promise<string | null> | null = null;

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

async function refreshStoredToken(currentToken: string): Promise<string | null> {
  const refreshToken = globalThis.sessionStorage?.getItem(REFRESH_TOKEN_STORAGE_KEY);
  if (!refreshToken) return currentToken;

  const expiresAt = tokenExpiresAt(currentToken);
  if (expiresAt !== null && expiresAt - Date.now() > REFRESH_BEFORE_EXPIRY_MS) {
    return currentToken;
  }

  if (!refreshInFlight) {
    refreshInFlight = refreshCognitoSession(refreshToken)
      .then(({ idToken, refreshToken: nextRefreshToken }) => {
        storeCognitoSessionTokens({ idToken, refreshToken: nextRefreshToken ?? refreshToken });
        return idToken;
      })
      .catch(() => {
        const currentExpiry = tokenExpiresAt(currentToken);
        if (currentExpiry !== null && currentExpiry > Date.now()) return currentToken;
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

export async function getCognitoIdToken(): Promise<string | null> {
  const token = await provider();
  const currentToken = token?.trim();
  if (!currentToken) return null;
  if (provider !== readStoredToken) return currentToken;
  return refreshStoredToken(currentToken);
}

export function storeCognitoIdToken(token: string): void {
  storeCognitoSessionTokens({ idToken: token });
}

export function storeCognitoSessionTokens(input: { idToken: string; refreshToken?: string }): void {
  resetRequestSession();
  globalThis.sessionStorage?.setItem(ID_TOKEN_STORAGE_KEY, input.idToken);
  if (input.refreshToken) {
    globalThis.sessionStorage?.setItem(REFRESH_TOKEN_STORAGE_KEY, input.refreshToken);
  } else {
    globalThis.sessionStorage?.removeItem(REFRESH_TOKEN_STORAGE_KEY);
  }
}

export function clearCognitoIdToken(): void {
  resetRequestSession();
  globalThis.sessionStorage?.removeItem(ID_TOKEN_STORAGE_KEY);
  globalThis.sessionStorage?.removeItem(REFRESH_TOKEN_STORAGE_KEY);
}
