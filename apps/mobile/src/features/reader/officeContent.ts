import { strFromU8, unzipSync } from "fflate";
import { all, child, parseXml, type XmlNode } from "./xml";

export type WordBlock =
  | { kind: "text"; text: string; heading: boolean }
  | { kind: "table"; rows: string[][] };
export type Sheet = { name: string; rows: string[][] };
export type OfficeContent = { notes: string[] } & (
  | { kind: "word"; blocks: WordBlock[] }
  | { kind: "excel"; sheets: Sheet[] }
);

const wordType =
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const excelType =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const maxUnpackedBytes = 10 * 1024 * 1024;
const maxBlocks = 3000;
export const maxRows = 1000;
export const maxColumns = 30;

export const canReadInApp = (contentType: string) =>
  contentType === wordType || contentType === excelType;

/** Reads text and tables from a current-format Word or Excel file, in memory. */
export function readOffice(
  data: Uint8Array,
  contentType: string,
): OfficeContent {
  let budget = maxUnpackedBytes;
  // Sizes are checked before unpacking, so a small file cannot expand without limit.
  const files = unzipSync(data, {
    filter: ({ name, originalSize }) => {
      const wanted = /^(word|xl)\/.*\.(xml|rels)$/i.test(name);
      if (wanted && (budget -= originalSize) < 0)
        throw new Error("The file is too large to read here");
      return wanted;
    },
  });
  const read = (path: string) => {
    const file = files[path];
    return file ? parseXml(strFromU8(file)) : undefined;
  };
  return contentType === wordType
    ? readWord(files, read)
    : readExcel(files, read);
}

type Files = Record<string, Uint8Array>;
type Read = (path: string) => XmlNode | undefined;

function readWord(files: Files, read: Read): OfficeContent {
  // Some editors number the main part, such as word/document2.xml.
  const path = Object.keys(files).find((name) =>
    /^word\/document\d*\.xml$/.test(name),
  );
  const body = child(child(path ? read(path) : undefined, "document"), "body");
  if (!body) throw new Error("No Word text found");
  const blocks: WordBlock[] = [];
  const found: Found = { pictures: false, lists: false };
  collectBlocks(body, blocks, found);
  const notes: string[] = [];
  if (found.lists)
    notes.push("List and clause numbers are shown as bullets (•).");
  if (found.pictures) notes.push("Pictures and drawings are not shown.");
  if (Object.keys(files).some((name) => /^word\/(header|footer|footnotes|endnotes|comments)\d*\.xml$/.test(name)))
    notes.push("Headers, footers, footnotes and comments are not shown.");
  if (blocks.length > maxBlocks)
    notes.push("This is a long document. Only the first part is shown.");
  return { kind: "word", blocks: blocks.slice(0, maxBlocks), notes };
}

type Found = { pictures: boolean; lists: boolean };

function collectBlocks(
  parent: XmlNode,
  blocks: WordBlock[],
  found: Found,
) {
  for (const node of parent.children) {
    if (blocks.length > maxBlocks) return;
    if (node.name === "p") {
      const text = paragraph(node, found).trim();
      const properties = child(node, "pPr");
      const style = child(properties, "pStyle")?.attributes.val ?? "";
      const listed =
        !!child(properties, "numPr") || /^list(bullet|number)/i.test(style);
      if (listed && text) found.lists = true;
      if (text)
        blocks.push({
          kind: "text",
          text: listed ? `• ${text}` : text,
          heading: /^(heading|title)/i.test(style),
        });
    } else if (node.name === "tbl") {
      blocks.push({
        kind: "table",
        rows: all(node, "tr").map((row) =>
          all(row, "tc").map((cell) => cellText(cell, found)),
        ),
      });
    } else if (["sdt", "sdtContent", "ins", "customXml"].includes(node.name)) {
      collectBlocks(node, blocks, found);
    }
  }
}

function cellText(cell: XmlNode, found: Found): string {
  const inner: WordBlock[] = [];
  collectBlocks(cell, inner, found);
  return inner
    .map((block) =>
      block.kind === "text"
        ? block.text
        : block.rows.map((row) => row.join(" | ")).join("\n"),
    )
    .join("\n");
}

function paragraph(node: XmlNode, found: Found): string {
  let out = "";
  for (const item of node.children) {
    if (item.name === "t") out += item.text;
    else if (item.name === "tab") out += "\t";
    else if (item.name === "br" || item.name === "cr") out += "\n";
    else if (item.name === "noBreakHyphen") out += "-";
    else if (["drawing", "pict", "object"].includes(item.name))
      found.pictures = true;
    // Deleted text, and the older copy of a drawing, are not part of the document.
    else if (!["pPr", "rPr", "del", "moveFrom", "Fallback"].includes(item.name))
      out += paragraph(item, found);
  }
  return out;
}

function readExcel(files: Files, read: Read): OfficeContent {
  const workbook = child(read("xl/workbook.xml"), "workbook");
  const targets = new Map(
    all(child(read("xl/_rels/workbook.xml.rels"), "Relationships"), "Relationship").map(
      ({ attributes }) => [attributes.Id, attributes.Target ?? ""],
    ),
  );
  const shared = all(child(read("xl/sharedStrings.xml"), "sst"), "si").map(
    richText,
  );
  const formats = numberFormats(child(read("xl/styles.xml"), "styleSheet"));
  const date1904 = ["1", "true"].includes(
    child(workbook, "workbookPr")?.attributes.date1904 ?? "",
  );
  const notes = new Set<string>();
  const sheets: Sheet[] = [];
  for (const { attributes } of all(child(workbook, "sheets"), "sheet")) {
    if (attributes.state && attributes.state !== "visible") {
      notes.add("Hidden sheets, rows or columns are not shown.");
      continue;
    }
    const target = targets.get(attributes.id) ?? "";
    const path = target.startsWith("/") ? target.slice(1) : `xl/${target}`;
    const worksheet = child(read(path), "worksheet");
    if (!worksheet) {
      notes.add("Chart sheets are not shown.");
      continue;
    }
    sheets.push({
      name: attributes.name ?? "Sheet",
      rows: sheetRows(worksheet, shared, formats, date1904, notes),
    });
  }
  if (!sheets.length) throw new Error("No Excel sheets found");
  if (Object.keys(files).some((name) => name.startsWith("xl/drawings/")))
    notes.add("Charts and pictures are not shown.");
  return { kind: "excel", sheets, notes: [...notes] };
}

const richText = (node: XmlNode): string =>
  node.children
    .map((item) =>
      item.name === "t" ? item.text : item.name === "r" ? richText(item) : "",
    )
    .join("");

function sheetRows(
  worksheet: XmlNode,
  shared: string[],
  formats: Format[],
  date1904: boolean,
  notes: Set<string>,
) {
  const hidden = new Set<number>();
  for (const { attributes } of all(child(worksheet, "cols"), "col"))
    if (isOn(attributes.hidden))
      for (
        let column = Number(attributes.min);
        column <= Math.min(Number(attributes.max), maxColumns * 4);
        column++
      )
        hidden.add(column - 1);
  const rows: string[][] = [];
  let width = 0;
  let expected = 1;
  for (const row of all(child(worksheet, "sheetData"), "row")) {
    const number = Number(row.attributes.r) || expected;
    const gap = Math.min(number - expected, maxRows);
    expected = number + 1;
    if (isOn(row.attributes.hidden)) {
      notes.add("Hidden sheets, rows or columns are not shown.");
      continue;
    }
    // Keep up to one blank row, which usually separates sections.
    if (gap > 0 && rows.length) rows.push([]);
    const cells: string[] = [];
    let next = 0;
    for (const cell of all(row, "c")) {
      const column = columnOf(cell.attributes.r) ?? next;
      next = column + 1;
      const value = cellValue(cell, shared, formats, date1904);
      if (!value) continue;
      if (hidden.has(column)) {
        notes.add("Hidden sheets, rows or columns are not shown.");
        continue;
      }
      let shown = column;
      for (const index of hidden) if (index < column) shown--;
      if (shown >= maxColumns) {
        notes.add(`Only the first ${maxColumns} columns are shown.`);
        continue;
      }
      while (cells.length < shown) cells.push("");
      cells[shown] = value;
    }
    if (rows.length >= maxRows) {
      notes.add(`Only the first ${maxRows} rows of each sheet are shown.`);
      break;
    }
    width = Math.max(width, cells.length);
    rows.push(cells);
  }
  while (rows.length && !rows[rows.length - 1].length) rows.pop();
  return rows.map((row) => [
    ...row,
    ...Array<string>(width - row.length).fill(""),
  ]);
}

const isOn = (value?: string) => value === "1" || value === "true";

function columnOf(reference?: string) {
  const letters = /^[A-Z]{1,3}/.exec(reference ?? "")?.[0];
  if (!letters) return undefined;
  return (
    [...letters].reduce(
      (total, letter) => total * 26 + letter.charCodeAt(0) - 64,
      0,
    ) - 1
  );
}

type Format = "general" | "percent" | "date" | "time" | "dateTime";

function numberFormats(styles?: XmlNode): Format[] {
  const custom = new Map(
    all(child(styles, "numFmts"), "numFmt").map(({ attributes }) => [
      Number(attributes.numFmtId),
      attributes.formatCode ?? "",
    ]),
  );
  return all(child(styles, "cellXfs"), "xf").map(({ attributes }) => {
    const id = Number(attributes.numFmtId);
    if (id === 9 || id === 10) return "percent";
    if (id >= 14 && id <= 17) return "date";
    if ((id >= 18 && id <= 21) || (id >= 45 && id <= 47)) return "time";
    if (id === 22) return "dateTime";
    const code = (custom.get(id) ?? "")
      .split(";")[0]
      .replace(/"[^"]*"|\\.|_.|\*.|\[(?!h|m|s)[^\]]*\]/gi, "");
    if (code.includes("%")) return "percent";
    const hasDate = /[yd]/i.test(code);
    const hasTime = /[hs]/i.test(code);
    if (hasDate) return hasTime ? "dateTime" : "date";
    if (hasTime) return "time";
    return /^m+$/i.test(code.trim()) ? "date" : "general";
  });
}

function cellValue(
  cell: XmlNode,
  shared: string[],
  formats: Format[],
  date1904: boolean,
) {
  const raw = child(cell, "v")?.text ?? "";
  const type = cell.attributes.t;
  if (type === "inlineStr") {
    const inline = child(cell, "is");
    return inline ? richText(inline) : "";
  }
  if (type === "s") return shared[Number(raw)] ?? "";
  if (type === "b") return raw === "1" ? "TRUE" : "FALSE";
  if (raw === "" || (type && type !== "n")) return raw;
  const value = Number(raw);
  if (!Number.isFinite(value)) return raw;
  const format = formats[Number(cell.attributes.s ?? 0)] ?? "general";
  // Binary rounding leaves noise in the last digits, such as 0.30000000000000004.
  if (format === "percent")
    return `${Number((value * 100).toPrecision(12))}%`;
  if (format === "general") return String(Number(value.toPrecision(15)));
  return dateText(value, format, date1904);
}

const months = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");

function dateText(serial: number, format: Format, date1904: boolean) {
  const day = Math.floor(serial);
  // Excel counts a 29 February 1900 that never happened.
  const epoch = date1904
    ? Date.UTC(1904, 0, 1)
    : Date.UTC(1899, 11, day < 60 ? 31 : 30);
  const date = new Date(epoch + Math.round(serial * 86400) * 1000);
  if (serial < 0 || Number.isNaN(date.getTime())) return String(serial);
  const two = (value: number) => String(value).padStart(2, "0");
  if (format === "time") {
    // Durations can pass 24 hours.
    const minutes = Math.floor(Math.round(serial * 86400) / 60);
    return `${two(Math.floor(minutes / 60))}:${two(minutes % 60)}`;
  }
  const time = `${two(date.getUTCHours())}:${two(date.getUTCMinutes())}`;
  const text = `${date.getUTCDate()} ${months[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
  return format === "dateTime" ? `${text} ${time}` : text;
}
