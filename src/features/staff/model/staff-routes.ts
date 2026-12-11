export function staffDirectoryPath(pathname: string): string {
  return pathname.startsWith("/operations/") ? "/operations/staff" : "/admin/staff";
}

export function staffCreatePath(pathname: string): string {
  return `${staffDirectoryPath(pathname)}/new`;
}

export function staffDetailPath(pathname: string, employeeId: string): string {
  return `${staffDirectoryPath(pathname)}/${encodeURIComponent(employeeId)}`;
}
