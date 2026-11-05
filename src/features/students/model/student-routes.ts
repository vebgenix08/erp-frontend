export function studentDirectoryPath(pathname: string): string {
  return pathname.startsWith("/accountant/") ? "/accountant/students" : "/admin/students";
}

export function studentDetailPath(pathname: string, studentId: string): string {
  return `${studentDirectoryPath(pathname)}/${encodeURIComponent(studentId)}`;
}
