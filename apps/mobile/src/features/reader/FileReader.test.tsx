import { fireEvent, render, screen } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { strToU8, zipSync } from "fflate";
import { fileDownload } from "@/api/client";
import { FileReader } from "./FileReader";

const mockFetch = jest.fn();
jest.mock("react-native-safe-area-context", () =>
  jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
jest.mock("expo/fetch", () => ({
  fetch: (...args: unknown[]) => mockFetch(...args),
}));
jest.mock("@/api/client", () => ({ fileDownload: jest.fn() }));
jest.mock("@/features/auth/HostedGate", () => ({
  useAccount: () => ({ user: { id: "parent" }, group: { id: "home" } }),
}));

const excel =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const word =
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const sheet = (value: string) =>
  `<worksheet><sheetData><row><c t="str"><v>${value}</v></c></row></sheetData></worksheet>`;
const files = {
  [excel]: {
    "xl/workbook.xml": `<workbook><sheets><sheet name="Costs" r:id="a"/><sheet name="Dates" r:id="b"/></sheets></workbook>`,
    "xl/_rels/workbook.xml.rels": `<Relationships><Relationship Id="a" Target="worksheets/1.xml"/><Relationship Id="b" Target="worksheets/2.xml"/></Relationships>`,
    "xl/worksheets/1.xml": sheet("Flights"),
    "xl/worksheets/2.xml": sheet("January"),
  },
  [word]: {
    "word/document.xml": `<w:document><w:body><w:p><w:r><w:t>Pick up at 3</w:t></w:r></w:p></w:body></w:document>`,
  },
};
const respond = (content: Record<string, string>) => {
  const zip = zipSync(
    Object.fromEntries(
      Object.entries(content).map(([name, text]) => [name, strToU8(text)]),
    ),
  );
  mockFetch.mockResolvedValue({
    ok: true,
    arrayBuffer: async () => Uint8Array.from(zip).buffer,
  });
};
let client: QueryClient;
const transfer = { closeReader: jest.fn(), openElsewhere: jest.fn() };
function mount(contentType: string, message = "") {
  client = new QueryClient();
  const reading = { id: "file", name: "Plan", contentType };
  const view = (open: boolean) => (
    <QueryClientProvider client={client}>
      <FileReader
        transfer={
          { ...transfer, message, reading: open ? reading : undefined } as never
        }
      />
    </QueryClientProvider>
  );
  const rendered = render(view(true));
  return { close: () => rendered.rerender(view(false)), reading };
}
beforeEach(() => {
  jest.clearAllMocks();
  jest
    .mocked(fileDownload)
    .mockResolvedValue({ url: "https://files.example.test/a", expiresIn: 600 });
});
afterEach(() => client.clear());

test("a Word file is read in the app and dropped when closed", async () => {
  respond(files[word]);
  const { close, reading } = mount(word);
  expect(await screen.findByText("Pick up at 3")).toBeTruthy();
  fireEvent.press(screen.getByRole("button", { name: "Open in another app" }));
  expect(transfer.openElsewhere).toHaveBeenCalledWith(reading);
  fireEvent.press(screen.getByRole("button", { name: "Done" }));
  expect(transfer.closeReader).toHaveBeenCalled();
  close();
  await new Promise((done) => setTimeout(done, 10));
  expect(client.getQueryCache().getAll()).toHaveLength(0);
});

test("an Excel file shows one sheet at a time", async () => {
  respond(files[excel]);
  mount(excel);
  expect(await screen.findByText("Flights")).toBeTruthy();
  fireEvent.press(screen.getByRole("button", { name: "Sheet" }));
  fireEvent.press(screen.getByRole("radio", { name: "2. Dates" }));
  expect(screen.getByText("January")).toBeTruthy();
  expect(screen.queryByText("Flights")).toBeNull();
});

test("an unreadable file points to another app", async () => {
  respond({ "a.txt": "x" });
  mount(word);
  expect(await screen.findByText(/can’t be shown here/)).toBeTruthy();
});

test("lost access shows nothing from the file and can be retried", async () => {
  jest.mocked(fileDownload).mockRejectedValueOnce(new Error("private detail"));
  respond(files[word]);
  mount(word);
  expect(await screen.findByText(/could not be loaded/)).toBeTruthy();
  expect(screen.queryByText(/private detail/)).toBeNull();
  fireEvent.press(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByText("Pick up at 3")).toBeTruthy();
});
