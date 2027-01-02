import "./workspace-hub.css";
import { Link } from "react-router-dom";
import type { ReactNode } from "react";
import { ArrowUpRight, type LucideIcon } from "lucide-react";

export interface HubMetric {
  label: string;
  value: ReactNode;
  note: string;
  icon: LucideIcon;
  to?: string;
  action?: { name: string; open: () => void };
}
export function Metrics({ items }: { items: HubMetric[] }) {
  return (
    <div className="hub-stats">
      {items.map(({ label, value, note, icon: Icon, to, action }) => {
        const body = (
          <>
            <span>
              <Icon size={17} aria-hidden />
              {label}
            </span>
            <strong>{value}</strong>
            <small>{note}</small>
          </>
        );
        if (action)
          return (
            <button
              key={label}
              type="button"
              aria-label={action.name}
              aria-haspopup="dialog"
              onClick={action.open}
            >
              {body}
            </button>
          );
        return to ? (
          <Link key={label} to={to}>
            {body}
          </Link>
        ) : (
          <div key={label}>{body}</div>
        );
      })}
    </div>
  );
}

export function ToolLinks({ items }: { items: { to: string; label: string; icon: LucideIcon }[] }) {
  return (
    <nav aria-label="Quick actions" className="hub-tools print:hidden">
      {items.map(({ to, label, icon: Icon }) => (
        <Link key={to} to={to}>
          <Icon size={17} aria-hidden />
          {label}
        </Link>
      ))}
    </nav>
  );
}

export function HubPanel({
  title,
  to,
  children,
  aside,
}: {
  title: string;
  to?: string;
  children: ReactNode;
  aside?: ReactNode;
}) {
  return (
    <section className="hub-panel">
      <header>
        <h2>
          {to ? (
            <Link to={to}>
              {title}
              <ArrowUpRight size={16} aria-hidden />
            </Link>
          ) : (
            title
          )}
        </h2>
        {aside}
      </header>
      {children}
    </section>
  );
}
