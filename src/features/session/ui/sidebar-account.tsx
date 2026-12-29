import { resolveAccountName } from "../model/account-name";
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
  const label = resolveAccountName(user, staffName, roleLabel);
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
