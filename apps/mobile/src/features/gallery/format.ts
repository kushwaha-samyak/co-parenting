const officeExtensions: Record<string, string> = {
  "application/msword": "doc",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
    "docx",
  "application/vnd.ms-excel": "xls",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "xlsx",
};

export const officeFileTypes = Object.keys(officeExtensions);
export const fileTypesHint =
  "PDF, Word, Excel, PNG, JPEG or text, up to 10 MiB. Word and Excel files can't have macros or a password.";

export function officeExtension(contentType: string): string | undefined {
  return officeExtensions[contentType];
}

export function fileKind(contentType: string) {
  const office = officeExtension(contentType);
  if (office) return office.startsWith("doc") ? "Word" : "Excel";
  if (contentType.startsWith("image/")) return "Photo";
  if (contentType === "application/pdf") return "PDF";
  return "Text";
}

export function fileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export function fileDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-AU", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}
