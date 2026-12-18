import type { StoredFile } from "../../storage/api/files.api";

export function safeFileExtension(fileName: string) {
  return fileName.match(/\.[a-z0-9]{1,10}$/i)?.[0].toLowerCase() ?? "";
}

function safeNamePart(value: string) {
  return value
    .replace(/[<>:"/\\|?*]/g, "")
    .split("")
    .filter((character) => character.charCodeAt(0) > 0x1f)
    .join("")
    .replace(/\s+/g, " ")
    .trim();
}

export function studentDocumentUploadName(
  studentName: string,
  documentLabel: string,
  date: Date,
  originalFileName: string,
) {
  const stamp = `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, "0")}${String(date.getDate()).padStart(2, "0")}`;
  const name = safeNamePart(studentName) || "Student";
  const label = safeNamePart(documentLabel) || "Student document";
  return `${name} - ${label} - ${stamp}${safeFileExtension(originalFileName)}`;
}

export function applicationDocumentDisplayName(
  fileName: string,
  studentName: string,
  documentLabel: string,
) {
  const stamp = fileName.match(/ - \d{8}(?:\.[a-z0-9]{1,10})?$/i)?.[0];
  if (!stamp) return fileName;
  const suffix = ` - ${safeNamePart(documentLabel) || "Student document"}${stamp}`;
  return fileName.endsWith(suffix) ? (safeNamePart(studentName) || "Student") + suffix : fileName;
}

export function studentDocumentDisplayName(file: StoredFile, studentName: string) {
  const label =
    file.metadata?.documentLabel?.trim() ||
    file.metadata?.documentType?.replaceAll("_", " ").trim() ||
    "Student document";
  const date = file.createdAt
    ? new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" })
        .format(new Date(file.createdAt))
        .replaceAll("-", "")
    : "Date unavailable";
  const extension = safeFileExtension(file.fileName);
  const safeStudentName = safeNamePart(studentName) || "Student";
  const safeLabel = safeNamePart(label) || "Student document";
  return `${safeStudentName} - ${safeLabel} - ${date}${extension}`;
}
