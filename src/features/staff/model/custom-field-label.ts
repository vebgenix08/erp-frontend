export function legacyStaffFieldLabel(value: string | undefined): string | null {
  if (!value) return null;
  const match = /^SF(\d+)(?:\b|[_\s-])/i.exec(value.trim());
  return match ? `Additional detail ${Number(match[1])}` : null;
}
