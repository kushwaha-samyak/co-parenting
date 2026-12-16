import { Linking } from "react-native";
import { act, renderHook } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { completeUpload, prepareUpload } from "@/api/client";
import {
  CameraPermissionError,
  pickGalleryFile,
  removePickerCopy,
} from "./pickGalleryFile";
import { useFileTransfer } from "./useFileTransfer";

jest.mock("./pickGalleryFile", () => {
  class FileSelectionError extends Error {}
  return {
    pickGalleryFile: jest.fn(),
    removePickerCopy: jest.fn(),
    supportedFileTypes: ["image/jpeg"],
    FileSelectionError,
    CameraPermissionError: class extends FileSelectionError {},
  };
});
jest.mock("expo-crypto", () => ({
  randomUUID: () => "stable-command",
  CryptoDigestAlgorithm: { SHA256: "SHA256" },
  digest: async () => new Uint8Array([1]).buffer,
}));
jest.mock("expo-web-browser", () => ({ openBrowserAsync: jest.fn() }));
jest.mock("expo-file-system", () => ({
  File: class {
    uri: string;
    exists = true;
    size = 3;
    type = "image/jpeg";
    constructor(uri: string) {
      this.uri = uri;
    }
    async arrayBuffer() {
      return new Uint8Array([1, 2, 3]).buffer;
    }
  },
}));
jest.mock("expo/fetch", () => ({ fetch: async () => ({ ok: true }) }));
let mockGroup = "home";
jest.mock("@/features/auth/HostedGate", () => ({
  useAccount: () => ({ user: { id: "parent" }, group: { id: mockGroup } }),
}));
jest.mock("@/api/client", () => ({
  prepareUpload: jest.fn(),
  completeUpload: jest.fn(),
  retryUpload: jest.fn(),
  APIError: class extends Error {},
}));

const asset = {
  uri: "file:///cache/photo.jpg",
  name: "photo.jpg",
  mimeType: "image/jpeg",
};
let client: QueryClient;
function mount() {
  client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  return renderHook(useFileTransfer, {
    wrapper: ({ children }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  });
}
beforeEach(() => {
  jest.clearAllMocks();
  mockGroup = "home";
  jest.mocked(pickGalleryFile).mockResolvedValue(asset);
  jest.mocked(prepareUpload).mockResolvedValue({
    file: { id: "upload", status: "pending" },
    uploadUrl: "https://example.test/upload",
    headers: {},
  } as never);
  jest.mocked(completeUpload).mockResolvedValue({} as never);
});
afterEach(() => client?.clear());

test("a photo picker result arriving after a workspace switch is discarded", async () => {
  let resolve!: (value: typeof asset) => void;
  jest.mocked(pickGalleryFile).mockReturnValue(
    new Promise((done) => {
      resolve = done;
    }),
  );
  const hook = mount();
  let upload!: Promise<void>;
  act(() => {
    upload = hook.result.current.upload("photos");
  });
  mockGroup = "other-home";
  hook.rerender({});
  await act(async () => {
    resolve(asset);
    await upload;
  });
  expect(prepareUpload).not.toHaveBeenCalled();
  expect(removePickerCopy).toHaveBeenCalledWith(asset.uri);
  expect(hook.result.current.canRetry).toBe(false);
});

test.each(["camera", "photos", "files"] as const)(
  "%s selection is uploaded privately and its cache copy is released",
  async (source) => {
    const hook = mount();
    await act(async () => {
      await hook.result.current.upload(source);
    });
    expect(pickGalleryFile).toHaveBeenCalledWith(source);
    expect(prepareUpload).toHaveBeenCalledWith(
      "home",
      {
        name: "photo.jpg",
        contentType: "image/jpeg",
        size: 3,
        checksum: "AQ==",
      },
      "stable-command",
    );
    expect(completeUpload).toHaveBeenCalledWith("home", "upload");
    expect(removePickerCopy).toHaveBeenCalledWith(asset.uri);
    expect(hook.result.current.message).toBe(
      "Saved privately. Open the file to share it.",
    );
    expect(hook.result.current.canRetry).toBe(false);
  },
);

test("an unknown reservation outcome retries the exact payload and command", async () => {
  jest.mocked(prepareUpload).mockRejectedValueOnce(new Error("offline"));
  const hook = mount();
  await act(async () => {
    await hook.result.current.upload("photos");
  });
  expect(hook.result.current.canRetry).toBe(true);
  expect(removePickerCopy).not.toHaveBeenCalled();
  await act(async () => {
    await hook.result.current.retry();
  });
  expect(jest.mocked(prepareUpload).mock.calls[1]).toEqual(
    jest.mocked(prepareUpload).mock.calls[0],
  );
  expect(pickGalleryFile).toHaveBeenCalledTimes(1);
  expect(hook.result.current.canRetry).toBe(false);
});

test("leaving the gallery releases a failed upload's owned cache copy", async () => {
  jest.mocked(prepareUpload).mockRejectedValueOnce(new Error("offline"));
  const hook = mount();
  await act(async () => {
    await hook.result.current.upload("camera");
  });
  hook.unmount();
  expect(removePickerCopy).toHaveBeenCalledWith(asset.uri);
});

test("cancelling a picker leaves the library and retry state unchanged", async () => {
  jest.mocked(pickGalleryFile).mockResolvedValue(null);
  const hook = mount();
  await act(async () => {
    await hook.result.current.upload("files");
  });
  expect(prepareUpload).not.toHaveBeenCalled();
  expect(hook.result.current).toMatchObject({
    busy: false,
    canRetry: false,
    message: "",
  });
});

test("camera denial offers Settings recovery without starting an upload", async () => {
  jest
    .mocked(pickGalleryFile)
    .mockRejectedValueOnce(new CameraPermissionError());
  const settings = jest.spyOn(Linking, "openSettings").mockResolvedValue();
  const hook = mount();
  await act(async () => {
    await hook.result.current.upload("camera");
  });
  expect(hook.result.current.cameraDenied).toBe(true);
  expect(prepareUpload).not.toHaveBeenCalled();
  await act(async () => {
    await hook.result.current.openSettings();
  });
  expect(settings).toHaveBeenCalledTimes(1);
  settings.mockRestore();
});

test("rapid source presses cannot open competing pickers", async () => {
  let resolve!: (value: typeof asset) => void;
  jest.mocked(pickGalleryFile).mockReturnValueOnce(
    new Promise((done) => {
      resolve = done;
    }),
  );
  const hook = mount();
  let first!: Promise<void>;
  act(() => {
    first = hook.result.current.upload("photos");
  });
  await act(async () => {
    await hook.result.current.upload("camera");
  });
  expect(pickGalleryFile).toHaveBeenCalledTimes(1);
  await act(async () => {
    resolve(asset);
    await first;
  });
});

test("a stale source action cannot request permissions after a workspace switch", async () => {
  const hook = mount();
  const previousUpload = hook.result.current.upload;
  mockGroup = "other-home";
  hook.rerender({});
  await act(async () => {
    await previousUpload("camera");
  });
  expect(pickGalleryFile).not.toHaveBeenCalled();
  expect(hook.result.current.busy).toBe(false);
});

test("a direct family upload binds its destination through unknown-outcome retry", async () => {
  jest.mocked(prepareUpload).mockRejectedValueOnce(new Error("offline"));
  const hook = mount();
  await act(async () => {
    await hook.result.current.upload("files", "family");
  });
  expect(prepareUpload).toHaveBeenCalledWith(
    "home",
    expect.objectContaining({ familyId: "family" }),
    "stable-command",
  );
  await act(async () => {
    await hook.result.current.retry();
  });
  expect(jest.mocked(prepareUpload).mock.calls[1]).toEqual(
    jest.mocked(prepareUpload).mock.calls[0],
  );
  expect(hook.result.current.message).toBe("Saved to the family docket.");
});

test("a filed upload keeps its type prefix and extension within the name limit", async () => {
  jest
    .mocked(pickGalleryFile)
    .mockResolvedValue({ ...asset, name: `${"x".repeat(250)}.jpg` });
  const hook = mount();
  await act(() =>
    hook.result.current.upload("files", undefined, "Parenting plan - "),
  );
  const { name } = jest.mocked(prepareUpload).mock.calls[0][1];
  expect(name).toHaveLength(200);
  expect(name).toMatch(/^Parenting plan - x+\.jpg$/);
  hook.unmount();
});

test("a caller that receives the file gets the verified record, also after a retry", async () => {
  const ready = { id: "upload", status: "ready" } as never;
  jest
    .mocked(completeUpload)
    .mockRejectedValueOnce(new Error("offline"))
    .mockResolvedValue(ready);
  const onReady = jest.fn();
  const hook = mount();
  await act(() => hook.result.current.upload("files", undefined, "", onReady));
  expect(onReady).not.toHaveBeenCalled();
  expect(hook.result.current.canRetry).toBe(true);
  await act(() => hook.result.current.retry());
  expect(onReady).toHaveBeenCalledTimes(1);
  expect(onReady).toHaveBeenCalledWith(ready);
  expect(hook.result.current.message).toBe("");
});
