import { Avatar, AvatarFallback, AvatarImage } from "../../../shared/ui/avatar";
import type { SessionUserSnapshot } from "../model/session.types";

type SidebarAccountProps = {
  user: Pick<SessionUserSnapshot, "fullName" | "email"> | undefined;
  roleLabel: string;
  staffName?: string | undefined;
  photo?: string | null;
  collapsed?: boolean;
};

export function SidebarAccount({
  user,
  roleLabel,
  staffName,
  photo,
  collapsed = false,
}: SidebarAccountProps) {
  const login = user?.email?.split("@")[0]?.trim();
  const name = [staffName, user?.fullName]
    .map((value) => value?.trim())
    .find(
      (value) =>
        value &&
        !value.includes("@") &&
        value.toLowerCase() !== login?.toLowerCase() &&
        value.toLowerCase() !== roleLabel.toLowerCase(),
    );
  // Legacy accounts may only have a login. Keep the address private.
  const fallback = login
    ?.replace(/[._-]+/g, " ")
    .replace(/\b[a-z]/g, (letter) => letter.toUpperCase());
  const label =
    name ||
    (fallback && fallback.toLowerCase() !== roleLabel.toLowerCase() ? fallback : "My account");
  const initials = label
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0])
    .join("")
    .toUpperCase();

  return (
    <>
      <Avatar
        className="h-8 w-8 shrink-0 rounded-lg"
        title={collapsed ? label + " · " + roleLabel : undefined}
        aria-hidden="true"
      >
        {photo ? <AvatarImage src={photo} alt="" /> : null}
        <AvatarFallback className="rounded-lg bg-brand-600 text-xs font-bold text-white">
          {initials}
        </AvatarFallback>
      </Avatar>
      <div className={collapsed ? "sr-only" : "min-w-0 flex-1"}>
        <p className="truncate text-sm font-semibold text-white" title={label}>
          {label}
        </p>
        <p className="truncate text-xs text-slate-300" title={roleLabel}>
          {roleLabel}
        </p>
      </div>
    </>
  );
}
