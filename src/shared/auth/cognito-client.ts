import { env } from "../config/env";

interface CognitoAuthenticationResult {
  IdToken?: string;
  AccessToken?: string;
  RefreshToken?: string;
}

interface CognitoResponse {
  AuthenticationResult?: CognitoAuthenticationResult;
  ChallengeName?: string;
  Session?: string;
  ChallengeParameters?: Record<string, string>;
  message?: string;
  __type?: string;
}

export class CognitoAuthError extends Error {
  constructor(
    message: string,
    readonly code: string,
  ) {
    super(message);
    this.name = "CognitoAuthError";
  }
}

export function validateNewPassword(password: string): string[] {
  const errors: string[] = [];
  if (password.length < 12) errors.push("Use at least 12 characters");
  if (!/[A-Z]/.test(password)) errors.push("Add an uppercase letter");
  if (!/[a-z]/.test(password)) errors.push("Add a lowercase letter");
  if (!/\d/.test(password)) errors.push("Add a number");
  if (!/[^A-Za-z0-9\s]/.test(password)) errors.push("Add a special character");
  return errors;
}

export type SignInResult =
  | { type: "authenticated"; idToken: string; accessToken: string; refreshToken?: string }
  | { type: "new-password-required"; session: string; username: string };

export interface CognitoSessionTokens {
  idToken: string;
  accessToken?: string;
  refreshToken?: string;
}

export function normalizeCognitoUsername(value: string) {
  const trimmed = value.trim();
  return trimmed.includes("@")
    ? trimmed.toLowerCase()
    : `${trimmed.toLowerCase()}@login.vebgenix.internal`;
}

async function cognitoRequest(
  target: string,
  body: Record<string, unknown>,
): Promise<CognitoResponse> {
  if (!env.awsRegion || !env.cognitoClientId) {
    throw new Error("Cognito frontend configuration is incomplete");
  }

  const response = await fetch(`https://cognito-idp.${env.awsRegion}.amazonaws.com/`, {
    method: "POST",
    headers: {
      "content-type": "application/x-amz-json-1.1",
      "x-amz-target": `AWSCognitoIdentityProviderService.${target}`,
    },
    body: JSON.stringify(body),
  });
  const payload = (await response.json()) as CognitoResponse;
  if (!response.ok) {
    const code = payload.__type?.split("#").pop() || "AuthenticationError";
    throw new CognitoAuthError(payload.message || code, code);
  }
  return payload;
}

export async function signIn(username: string, password: string): Promise<SignInResult> {
  const normalizedUsername = normalizeCognitoUsername(username);
  const payload = await cognitoRequest("InitiateAuth", {
    AuthFlow: "USER_PASSWORD_AUTH",
    ClientId: env.cognitoClientId,
    AuthParameters: { USERNAME: normalizedUsername, PASSWORD: password },
  });

  if (payload.ChallengeName === "NEW_PASSWORD_REQUIRED" && payload.Session) {
    return {
      type: "new-password-required",
      session: payload.Session,
      username: normalizedUsername,
    };
  }
  const idToken = payload.AuthenticationResult?.IdToken;
  const accessToken = payload.AuthenticationResult?.AccessToken;
  if (!idToken || !accessToken)
    throw new Error(`Unsupported Cognito challenge: ${payload.ChallengeName ?? "unknown"}`);
  return {
    type: "authenticated",
    idToken,
    accessToken,
    ...(payload.AuthenticationResult?.RefreshToken
      ? { refreshToken: payload.AuthenticationResult.RefreshToken }
      : {}),
  };
}

export async function completeNewPassword(input: {
  username: string;
  newPassword: string;
  session: string;
}): Promise<CognitoSessionTokens> {
  const validationErrors = validateNewPassword(input.newPassword);
  if (validationErrors.length)
    throw new CognitoAuthError(validationErrors.join(". "), "PasswordPolicyError");
  const payload = await cognitoRequest("RespondToAuthChallenge", {
    ChallengeName: "NEW_PASSWORD_REQUIRED",
    ClientId: env.cognitoClientId,
    Session: input.session,
    ChallengeResponses: { USERNAME: input.username, NEW_PASSWORD: input.newPassword },
  });
  const authenticationResult = payload.AuthenticationResult;
  const idToken = authenticationResult?.IdToken;
  const accessToken = authenticationResult?.AccessToken;
  if (!idToken || !accessToken)
    throw new Error("Cognito did not return a complete session after password change");
  return {
    idToken,
    accessToken,
    ...(authenticationResult.RefreshToken
      ? { refreshToken: authenticationResult.RefreshToken }
      : {}),
  };
}

export async function refreshCognitoSession(refreshToken: string): Promise<CognitoSessionTokens> {
  const payload = await cognitoRequest("InitiateAuth", {
    AuthFlow: "REFRESH_TOKEN_AUTH",
    ClientId: env.cognitoClientId,
    AuthParameters: { REFRESH_TOKEN: refreshToken },
  });
  const authenticationResult = payload.AuthenticationResult;
  if (!authenticationResult?.IdToken || !authenticationResult.AccessToken) {
    throw new CognitoAuthError(
      "Cognito did not return an ID token during session refresh",
      "RefreshError",
    );
  }
  return {
    idToken: authenticationResult.IdToken,
    accessToken: authenticationResult.AccessToken,
    ...(authenticationResult.RefreshToken
      ? { refreshToken: authenticationResult.RefreshToken }
      : {}),
  };
}

export async function changeCognitoPassword(input: {
  accessToken: string;
  currentPassword: string;
  newPassword: string;
}): Promise<void> {
  try {
    await cognitoRequest("ChangePassword", {
      AccessToken: input.accessToken,
      PreviousPassword: input.currentPassword,
      ProposedPassword: input.newPassword,
    });
  } catch (error) {
    if (error instanceof CognitoAuthError && error.code === "NotAuthorizedException") {
      if (/token|session|scope/i.test(error.message)) {
        throw new CognitoAuthError(
          "Please sign in again before changing your password.",
          error.code,
        );
      }
      throw new CognitoAuthError("The current password is incorrect.", error.code);
    }
    throw error;
  }
}
