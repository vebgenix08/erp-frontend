import type { SessionUserSnapshot } from "./session.types";

export function resolveAccountName(
  user: Pick<SessionUserSnapshot, "fullName" | "email"> | undefined,
  staffName?: string,
  roleLabel?: string,
) {
  const login = user?.email?.split("@")[0]?.trim();
  const name = [staffName, user?.fullName]
    .map((value) => value?.trim())
    .find(
      (value) =>
        value &&
        !value.includes("@") &&
        value.toLowerCase() !== login?.toLowerCase() &&
        value.toLowerCase() !== roleLabel?.toLowerCase(),
    );
  // Legacy accounts may only have a login. Keep the address private.
  const fallback = login
    ?.replace(/[._-]+/g, " ")
    .replace(/\b[a-z]/g, (letter) => letter.toUpperCase());
  return (
    name ||
    (fallback && fallback.toLowerCase() !== roleLabel?.toLowerCase() ? fallback : "My account")
  );
}
