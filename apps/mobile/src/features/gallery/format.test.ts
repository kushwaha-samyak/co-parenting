import { fileDate, fileKind, fileSize } from "./format";

test.each([
  ["image/png", "Photo"],
  ["image/jpeg", "Photo"],
  ["application/pdf", "PDF"],
  ["text/plain", "Text"],
  ["application/msword", "Word"],
  [
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "Word",
  ],
  ["application/vnd.ms-excel", "Excel"],
  ["application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "Excel"],
])("%s is labelled %s", (type, label) => expect(fileKind(type)).toBe(label));

test.each([
  [0, "0 B"],
  [1023, "1023 B"],
  [1024, "1 KB"],
  [1536 * 1024, "1.5 MB"],
  [10485760, "10.0 MB"],
])("%d bytes reads as %s", (bytes, label) => expect(fileSize(bytes)).toBe(label));

test("dates are shown in a stable day-month-year form", () => {
  expect(fileDate("2026-12-11T23:30:00Z")).toBe("11 Dec 2026");
});
