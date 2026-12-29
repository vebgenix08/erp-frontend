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
  // Older accounts can have the sign-in address or its username saved as the name.
  const login = user?.email?.trim().split("@")[0]?.toLowerCase();
  const name = [staffName, user?.fullName]
    .map((value) => value?.trim())
    .find((value) => value && !value.includes("@") && value.toLowerCase() !== login);
  const showName = name && name.toLowerCase() !== roleLabel.toLowerCase();
  const label = showName ? name : roleLabel;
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
        title={collapsed ? roleLabel : undefined}
        aria-hidden="true"
      >
        {photo ? <AvatarImage src={photo} alt="" /> : null}
        <AvatarFallback className="rounded-lg bg-brand-600 text-xs font-bold text-white">
          {initials}
        </AvatarFallback>
      </Avatar>
      <div className={collapsed ? "sr-only" : "min-w-0 flex-1"}>
        <p className="truncate text-sm font-semibold text-white">{label}</p>
        {showName ? <p className="truncate text-xs text-slate-300">{roleLabel}</p> : null}
      </div>
    </>
  );
}
