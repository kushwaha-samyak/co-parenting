import { strToU8, zipSync } from "fflate";
import { maxRows, readOffice } from "./officeContent";

const word =
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const excel =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const pack = (files: Record<string, string>) =>
  zipSync(
    Object.fromEntries(
      Object.entries(files).map(([name, text]) => [name, strToU8(text)]),
    ),
  );
const readWord = (body: string, extra: Record<string, string> = {}) =>
  readOffice(
    pack({
      "word/document.xml": `<?xml version="1.0"?><w:document><w:body>${body}</w:body></w:document>`,
      ...extra,
    }),
    word,
  );

test("Word text keeps headings, lists, tables and current wording only", () => {
  const content = readWord(
    `<w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t>Holiday plan</w:t></w:r></w:p>
     <w:p><w:r><w:t xml:space="preserve">Mum &amp; Dad </w:t></w:r><w:hyperlink><w:r><w:t>agree</w:t></w:r></w:hyperlink>
       <w:del><w:r><w:delText>never</w:delText><w:t>never</w:t></w:r></w:del><w:ins><w:r><w:t>!</w:t></w:r></w:ins></w:p>
     <w:p/>
     <w:p><w:pPr><w:numPr/></w:pPr><w:r><w:t>Pack</w:t><w:br/><w:t>bags</w:t></w:r></w:p>
     <w:p><w:pPr><w:pStyle w:val="ListNumber2"/></w:pPr><w:r><w:tab/><w:t>Call</w:t></w:r></w:p>
     <w:tbl><w:tr><w:tc><w:p><w:r><w:t>Day</w:t></w:r></w:p></w:tc><w:tc><w:p/></w:tc></w:tr></w:tbl>
     <w:p><w:r><w:drawing/></w:r></w:p>`,
    { "word/footnotes.xml": "<w:footnotes/>" },
  );
  expect(content).toEqual({
    kind: "word",
    blocks: [
      { kind: "text", text: "Holiday plan", heading: true },
      { kind: "text", text: "Mum & Dad agree!", heading: false },
      { kind: "text", text: "• Pack\nbags", heading: false },
      { kind: "text", text: "• Call", heading: false },
      { kind: "table", rows: [["Day", ""]] },
    ],
    notes: [
      "List and clause numbers are shown as bullets (•).",
      "Pictures and drawings are not shown.",
      "Headers, footers, footnotes and comments are not shown.",
    ],
  });
});

const book = (
  rows: string,
  { cols = "", sheets = "", extra = {} as Record<string, string> } = {},
) =>
  readOffice(
    pack({
      "xl/workbook.xml": `<workbook><sheets><sheet name="Costs" r:id="r1"/>${sheets}</sheets></workbook>`,
      "xl/_rels/workbook.xml.rels": `<Relationships><Relationship Id="r1" Target="worksheets/sheet1.xml"/><Relationship Id="r2" Target="/xl/worksheets/sheet2.xml"/></Relationships>`,
      "xl/sharedStrings.xml": `<sst><si><t>Flights</t></si><si><r><t>Ho</t></r><r><t>tel</t></r><rPh><t>x</t></rPh></si></sst>`,
      "xl/styles.xml": `<styleSheet><numFmts><numFmt numFmtId="164" formatCode="[$-C09]dd/mm/yyyy hh:mm"/><numFmt numFmtId="165" formatCode="&quot;days&quot; 0"/></numFmts>
        <cellXfs><xf numFmtId="0"/><xf numFmtId="14"/><xf numFmtId="9"/><xf numFmtId="164"/><xf numFmtId="46"/><xf numFmtId="165"/></cellXfs></styleSheet>`,
      "xl/worksheets/sheet1.xml": `<worksheet>${cols}<sheetData>${rows}</sheetData></worksheet>`,
      "xl/worksheets/sheet2.xml": `<worksheet><sheetData/></worksheet>`,
      ...extra,
    }),
    excel,
  );

test("Excel cells show text, numbers, dates and percentages as people read them", () => {
  const content = book(
    `<row r="1"><c r="A1" t="s"><v>0</v></c><c r="C1" t="s"><v>1</v></c></row>
     <row r="2"><c r="A2"><f>0.1+0.2</f><v>0.30000000000000004</v></c><c r="B2" s="1"><v>46378</v></c><c r="C2" s="2"><v>0.07</v></c></row>
     <row r="9"><c r="A9" s="3"><v>46378.5</v></c><c r="B9" s="4"><v>1.25</v></c><c r="C9" s="5"><v>3</v></c></row>
     <row r="10"><c r="A10" t="b"><v>1</v></c><c r="B10" t="inlineStr"><is><t>note</t></is></c><c r="C10" t="e"><v>#REF!</v></c></row>`,
  );
  expect(content).toEqual({
    kind: "excel",
    sheets: [
      {
        name: "Costs",
        rows: [
          ["Flights", "", "Hotel"],
          ["0.3", "22 Dec 2026", "7%"],
          ["", "", ""],
          ["22 Dec 2026 12:00", "30:00", "3"],
          ["TRUE", "note", "#REF!"],
        ],
      },
    ],
    notes: [],
  });
});

test("hidden Excel content is left out and said to be", () => {
  const content = book(
    `<row r="1"><c r="A1"><v>1</v></c><c r="B1"><v>2</v></c><c r="C1"><v>3</v></c></row><row r="2" hidden="1"><c r="A2"><v>4</v></c></row>`,
    {
      cols: `<cols><col min="2" max="2" hidden="1"/></cols>`,
      sheets: `<sheet name="Secret" state="hidden" r:id="r2"/>`,
    },
  );
  expect(content).toMatchObject({
    sheets: [{ name: "Costs", rows: [["1", "3"]] }],
    notes: ["Hidden sheets, rows or columns are not shown."],
  });
});

test("large sheets are cut short with a note", () => {
  const rows = Array.from(
    { length: maxRows + 5 },
    (_, row) => `<row r="${row + 1}"><c r="A${row + 1}"><v>1</v></c></row>`,
  ).join("");
  const content = book(rows + `<row r="1"><c r="AZ1"><v>1</v></c></row>`);
  expect(content.kind === "excel" && content.sheets[0].rows).toHaveLength(
    maxRows,
  );
  expect(content.notes).toEqual([
    `Only the first ${maxRows} rows of each sheet are shown.`,
  ]);
});

test.each([
  ["a file that is not a zip", strToU8("nope"), word],
  ["a zip without Word text", pack({ "a.txt": "x" }), word],
  ["a zip without sheets", pack({ "xl/a.xml": "<a/>" }), excel],
  [
    "a file that expands too far",
    pack({ "word/document.xml": " ".repeat(11 * 1024 * 1024) }),
    word,
  ],
  [
    "custom entities",
    pack({
      "word/document.xml": `<!DOCTYPE x [<!ENTITY a "aaaa">]><w:document><w:body/></w:document>`,
    }),
    word,
  ],
  [
    "endless nesting",
    pack({ "word/document.xml": "<a>".repeat(5000) }),
    word,
  ],
])("%s is refused", (_, data, type) => {
  expect(() => readOffice(data, type)).toThrow();
});
