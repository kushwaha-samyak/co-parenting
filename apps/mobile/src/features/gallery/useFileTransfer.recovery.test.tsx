import { act, renderHook } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import * as WebBrowser from "expo-web-browser";
import type { components } from "@/api/openapi.gen";
import {
  APIError,
  completeUpload,
  fileDownload,
  prepareUpload,
  retryUpload,
} from "@/api/client";
import { pickGalleryFile, removePickerCopy } from "./pickGalleryFile";
import { useFileTransfer } from "./useFileTransfer";

const mockFile = { exists: true, size: 3 };
const mockUpload = jest.fn();
jest.mock("./pickGalleryFile", () => ({
  pickGalleryFile: jest.fn(),
  removePickerCopy: jest.fn(),
  supportedFileTypes: ["image/jpeg"],
  FileSelectionError: class extends Error {},
  CameraPermissionError: class extends Error {},
}));
jest.mock("expo-crypto", () => ({
  randomUUID: () => "stable-command",
  CryptoDigestAlgorithm: { SHA256: "SHA256" },
  digest: async () => new Uint8Array([1]).buffer,
}));
jest.mock("expo-web-browser", () => ({ openBrowserAsync: jest.fn() }));
jest.mock("expo-file-system", () => ({
  File: class {
    exists = mockFile.exists;
    size = mockFile.size;
    type = "image/jpeg";
    uri: string;
    constructor(uri: string) {
      this.uri = uri;
    }
    async arrayBuffer() {
      return new Uint8Array([1, 2, 3]).buffer;
    }
  },
}));
jest.mock("expo/fetch", () => ({
  fetch: (...args: unknown[]) => mockUpload(...args),
}));
jest.mock("@/features/auth/HostedGate", () => ({
  useAccount: () => ({ user: { id: "parent" }, group: { id: "home" } }),
}));
jest.mock("@/api/client", () => ({
  APIError: jest.requireActual("@/api/client").APIError,
  completeUpload: jest.fn(),
  fileDownload: jest.fn(),
  prepareUpload: jest.fn(),
  retryUpload: jest.fn(),
}));

const asset = {
  uri: "file:///cache/photo.jpg",
  name: "photo.jpg",
  mimeType: "image/jpeg",
};
const ticket = {
  file: { id: "upload", status: "pending" },
  uploadUrl: "https://example.test/upload",
  headers: { "x-checksum": "AQ==" },
} as never;
const record = {
  id: "upload",
  size: 3,
  contentType: "image/jpeg",
  checksum: "AQ==",
} as components["schemas"]["FileRecord"];
let client: QueryClient;
function mount() {
  client = new QueryClient();
  return renderHook(useFileTransfer, {
    wrapper: ({ children }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  }).result;
}
beforeEach(() => {
  Object.assign(mockFile, { exists: true, size: 3 });
  mockUpload.mockReset().mockResolvedValue({ ok: true });
  jest.mocked(pickGalleryFile).mockResolvedValue(asset);
  jest.mocked(prepareUpload).mockResolvedValue(ticket);
  jest.mocked(retryUpload).mockResolvedValue(ticket);
  jest.mocked(completeUpload).mockReset().mockResolvedValue({} as never);
});
afterEach(() => client.clear());

test.each([
  ["empty", { size: 0 }, asset, /non-empty file/],
  ["over 10 MiB", { size: 10 * 1024 * 1024 + 1 }, asset, /non-empty file/],
  ["missing", { exists: false }, asset, /non-empty file/],
  [
    "unsupported",
    {},
    { ...asset, mimeType: "video/mp4" },
    /PDF, Word, Excel, PNG, JPEG or plain text/,
  ],
])("a file that is %s is refused and its copy removed", async (_, file, picked, message) => {
  Object.assign(mockFile, file);
  jest.mocked(pickGalleryFile).mockResolvedValue(picked);
  const transfer = mount();
  await act(() => transfer.current.upload("files"));
  expect(transfer.current.message).toMatch(message);
  expect(prepareUpload).not.toHaveBeenCalled();
  expect(removePickerCopy).toHaveBeenCalledWith(asset.uri);
});

test.each([
  ["is interrupted", () => Promise.reject(new Error("socket")), /interrupted/],
  ["is rejected", () => Promise.resolve({ ok: false }), /could not be confirmed/],
])("an upload that %s resumes the same saved record", async (_, respond, message) => {
  mockUpload.mockImplementationOnce(respond);
  const transfer = mount();
  await act(() => transfer.current.upload("files"));
  expect(transfer.current.message).toMatch(message);
  expect(transfer.current.canRetry).toBe(true);
  jest
    .mocked(completeUpload)
    .mockRejectedValueOnce(new APIError("Not yet", 409, "upload_incomplete"));
  await act(() => transfer.current.retry());
  expect(prepareUpload).toHaveBeenCalledTimes(1);
  expect(retryUpload).toHaveBeenCalledWith("home", "upload");
  expect(transfer.current.canRetry).toBe(false);
});

test("an upload that arrived despite a lost response is verified, not sent twice", async () => {
  mockUpload.mockRejectedValueOnce(new Error("socket"));
  const transfer = mount();
  await act(() => transfer.current.upload("files"));
  await act(() => transfer.current.retry());
  expect(transfer.current.message).toBe("Saved upload verified.");
  expect(mockUpload).toHaveBeenCalledTimes(1);
});

test("resuming with a different file is refused", async () => {
  const transfer = mount();
  await act(() => transfer.current.resume({ ...record, checksum: "other" }));
  expect(transfer.current.message).toMatch(/same file bytes/);
  expect(mockUpload).not.toHaveBeenCalled();
});

test("checking a saved upload asks the server to verify it", async () => {
  const transfer = mount();
  await act(() => transfer.current.checkSaved(record));
  expect(completeUpload).toHaveBeenCalledWith("home", "upload");
  expect(transfer.current.message).toBe("Saved upload verified.");
});

test.each([
  ["https://files.example.test/a", 1],
  ["http://files.example.test/a", 0],
])("private file link %s is opened %s time(s)", async (url, times) => {
  jest.mocked(fileDownload).mockResolvedValue({ url } as never);
  const transfer = mount();
  await act(() => transfer.current.open(record, "attachment"));
  expect(fileDownload).toHaveBeenCalledWith("home", "upload", "attachment");
  expect(WebBrowser.openBrowserAsync).toHaveBeenCalledTimes(times);
  expect(transfer.current.message).toBe(
    times ? "" : "File access is unavailable.",
  );
});
