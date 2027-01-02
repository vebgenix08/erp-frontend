import type { LucideIcon } from "lucide-react";

// The wings fold into the pages of an open book.
export function StudyOwl({
  badge: Badge,
  resting = false,
}: {
  badge?: LucideIcon;
  resting?: boolean;
}) {
  return (
    <span aria-hidden="true" className="study-owl">
      <svg viewBox="0 0 112 80" fill="none">
        <ellipse cx="56" cy="72" rx="39" ry="4" fill="#8ca4c0" opacity=".18" />
        <path d="M26 43C12 27 31 5 51 9s19 0 29 3c25 7 23 50-3 56H36Z" fill="#d4f2e8" />
        <path d="M32 13l14 6q10-3 20 0l14-6-3 19q9 32-21 35Q26 64 35 32Z" fill="#17314b" />
        <path d="M56 29c-16-17-33 8-12 16q12 6 24 0c21-8 4-33-12-16" fill="#fafdfa" />
        {resting ? (
          <path
            d="M42 35q4 6 8 0M62 35q4 6 8 0"
            stroke="#17314b"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
        ) : (
          <g fill="#17314b">
            <circle cx="47" cy="35" r="3.4" />
            <circle cx="65" cy="35" r="3.4" />
          </g>
        )}
        <path d="m52 40 4 6 4-6-4-2Z" fill="#eb942e" />
        <path d="M24 48q17 0 32 7 15-7 32-7l-5 18q-17 0-27 5-10-5-27-5Z" fill="#20765d" />
        <path
          d="M28 44q18 0 28 8 10-8 28-8l-4 18q-14 0-24 6-10-6-24-6Z"
          fill="#fff"
          stroke="#20765d"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <path
          d="M56 53v14m-20-16 13 4m27-4-13 4"
          stroke="#81b6a7"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <path d="M31 47q-12 3-5 13 6 1 8-7Zm50 0q12 3 5 13-6 1-8-7Z" fill="#235277" />
      </svg>
      {Badge && <Badge size={19} />}
    </span>
  );
}
