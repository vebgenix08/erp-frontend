export interface AcademicRouteItem {
  id: string;
  code?: string;
  name: string;
}

const slug = (value: string) =>
  value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

export function academicRouteKey(item: AcademicRouteItem) {
  return slug(item.code || item.name) || item.id;
}

export function findByAcademicRouteKey<T extends AcademicRouteItem>(
  items: T[],
  key?: string | null,
) {
  if (!key) return undefined;
  const normalized = key.trim().toLowerCase();
  return items.find(
    (item) =>
      item.id === key ||
      item.code?.trim().toLowerCase() === normalized ||
      academicRouteKey(item) === normalized,
  );
}
