import { Alert, Platform } from "react-native";
import { renderHook, act } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createElement } from "react";
import * as WebBrowser from "expo-web-browser";
import { completeUpload, fileDownload, prepareUpload } from "@/api/client";
import { pickGalleryFile } from "./pickGalleryFile";
import { useFileTransfer } from "./useFileTransfer";

const mockLaunch = jest.fn();
const mockDownload = jest.fn();
const mockDelete = jest.fn();
jest.mock("expo-intent-launcher", () => ({
  startActivityAsync: (...args: unknown[]) => mockLaunch(...args),
}));
jest.mock("expo-web-browser", () => ({ openBrowserAsync: jest.fn() }));
jest.mock("expo-file-system", () => {
  class Entry {
    uri: string;
    exists = true;
    size = 3;
    constructor(...parts: (string | { uri: string })[]) {
      this.uri = parts
        .map((part) => (typeof part === "string" ? part : part.uri))
        .join("/");
    }
    get contentUri() {
      return `content://${this.uri}`;
    }
    create() {}
    delete() {
      mockDelete(this.uri);
    }
    async arrayBuffer() {
      return new Uint8Array([1, 2, 3]).buffer;
    }
    static async downloadFileAsync(url: string, to: Entry) {
      await mockDownload(url);
      return to;
    }
  }
  return { File: Entry, Directory: Entry, Paths: { cache: { uri: "cache" } } };
});
jest.mock("expo-crypto", () => ({
  randomUUID: () => "command",
  CryptoDigestAlgorithm: { SHA256: "SHA256" },
  digest: async () => new Uint8Array([1]).buffer,
}));
jest.mock("expo/fetch", () => ({ fetch: async () => ({ ok: true }) }));
jest.mock("./pickGalleryFile", () => ({
  ...jest.requireActual("./pickGalleryFile"),
  pickGalleryFile: jest.fn(),
}));
jest.mock("@/features/auth/HostedGate", () => ({
  useAccount: () => ({ user: { id: "parent" }, group: { id: "home" } }),
}));
jest.mock("@/api/client", () => ({
  fileDownload: jest.fn(),
  prepareUpload: jest.fn(),
  completeUpload: jest.fn(),
  retryUpload: jest.fn(),
  APIError: class extends Error {
    code = "upload_mismatch";
  },
}));

const word =
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const excel =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const link = "https://files.example.test/signed";
const record = (contentType: string) =>
  ({ id: "file", name: "Private plan", contentType, status: "ready" }) as never;
const originalOS = Platform.OS;

function mount() {
  const client = new QueryClient({
    defaultOptions: { queries: { gcTime: 0 } },
  });
  return renderHook(useFileTransfer, {
    wrapper: ({ children }) =>
      createElement(QueryClientProvider, { client }, children),
  });
}
beforeEach(() => {
  jest.clearAllMocks();
  mockLaunch.mockReset().mockResolvedValue({ resultCode: 0 });
  jest.mocked(fileDownload).mockResolvedValue({ url: link, expiresIn: 600 });
});
afterEach(() => {
  Platform.OS = originalOS;
});

test.each([
  [word, "docx"],
  ["application/msword", "doc"],
  [excel, "xlsx"],
  ["application/vnd.ms-excel", "xls"],
])("Android opens %s in the phone's own app", async (type, extension) => {
  Platform.OS = "android";
  const hook = mount();
  await act(() => hook.result.current.openElsewhere(record(type)));
  expect(mockDownload).toHaveBeenCalledWith(link);
  expect(mockLaunch).toHaveBeenCalledWith("android.intent.action.VIEW", {
    data: `content://cache/opened-files/attachment.${extension}`,
    type,
    flags: 1,
  });
  expect(WebBrowser.openBrowserAsync).not.toHaveBeenCalled();
  mockDelete.mockClear();
  hook.unmount();
  expect(mockDelete).toHaveBeenCalledWith("cache/opened-files");
});

test("Android explains when no app can open the file and removes the copy", async () => {
  Platform.OS = "android";
  mockLaunch.mockRejectedValue(new Error("private native detail"));
  const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  const hook = mount();
  await act(() => hook.result.current.openElsewhere(record(word)));
  expect(alert).toHaveBeenCalledWith(
    "No app could open this file",
    expect.not.stringContaining("private native detail"),
  );
  expect(mockDelete).toHaveBeenCalledTimes(2);
});

test.each([
  ["ios", "application/msword", "inline"],
  ["android", "application/pdf", "inline"],
  ["android", "image/jpeg", "inline"],
  ["android", word, "attachment"],
] as const)("%s shows %s (%s) in the in-app browser", async (os, type, how) => {
  Platform.OS = os;
  const hook = mount();
  await act(() => hook.result.current.open(record(type), how));
  expect(WebBrowser.openBrowserAsync).toHaveBeenCalledWith(link);
  expect(mockDownload).not.toHaveBeenCalled();
});

test("a Word file refused by the server explains macros and passwords", async () => {
  const { APIError } = jest.requireMock("@/api/client");
  jest
    .mocked(pickGalleryFile)
    .mockResolvedValue({ uri: "cache/a.docx", name: "a.docx", mimeType: word });
  jest.mocked(prepareUpload).mockResolvedValue({
    file: { id: "file", status: "pending" },
    uploadUrl: "https://files.example.test/up",
    headers: {},
  } as never);
  jest.mocked(completeUpload).mockRejectedValue(new APIError("mismatch"));
  const hook = mount();
  await act(() => hook.result.current.upload("files"));
  expect(hook.result.current.message).toContain("macros or a password");
  expect(hook.result.current.canRetry).toBe(false);
});

test.each([
  ["ios", word],
  ["ios", excel],
  ["android", word],
  ["android", excel],
] as const)("%s reads %s inside the app", async (os, type) => {
  Platform.OS = os;
  const hook = mount();
  await act(() => hook.result.current.open(record(type), "inline"));
  expect(hook.result.current.reading).toEqual(record(type));
  expect(WebBrowser.openBrowserAsync).not.toHaveBeenCalled();
  expect(mockDownload).not.toHaveBeenCalled();
  act(() => hook.result.current.closeReader());
  expect(hook.result.current.reading).toBeUndefined();
});
