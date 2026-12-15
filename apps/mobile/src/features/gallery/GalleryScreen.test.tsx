import { Alert } from "react-native";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { router } from "expo-router";
import {
  fileDownload,
  fileShares,
  listFiles,
  listGroups,
  manageFile,
} from "@/api/client";
import type { components } from "@/api/openapi.gen";
import { useAccount } from "@/features/auth/HostedGate";
import { GalleryScreen } from "./GalleryScreen";
import { pickGalleryFile } from "./pickGalleryFile";
import { nextSort } from "./GalleryControls";

jest.mock("./pickGalleryFile", () => ({
  pickGalleryFile: jest.fn(),
  removePickerCopy: jest.fn(),
  supportedFileTypes: [],
  FileSelectionError: class extends Error {},
  CameraPermissionError: class extends Error {},
}));
jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
jest.mock("expo-router", () => ({
  router: { back: jest.fn(), push: jest.fn() },
}));
jest.mock("expo-crypto", () => ({ randomUUID: () => "command" }));
jest.mock("expo-document-picker", () => ({ getDocumentAsync: jest.fn() }));
jest.mock("expo-web-browser", () => ({ openBrowserAsync: jest.fn() }));
jest.mock("expo-file-system", () => ({ File: class {} }));
jest.mock("expo/fetch", () => ({ fetch: jest.fn() }));
jest.mock("expo-image", () => ({ Image: () => null }));
jest.mock("@/features/auth/session", () => ({ hosted: true }));
jest.mock("@/features/notifications/NotificationBell", () => ({
  NotificationBell: () => null,
}));
jest.mock("@/features/profile/AccountMenu", () => ({
  AccountMenu: () => null,
}));
jest.mock("@/features/groups/usePersonLabel", () => ({
  usePersonLabel: () => () => "Parent One",
}));
jest.mock("@/features/auth/HostedGate", () => ({
  useAccount: jest.fn(() => ({
    user: { id: "parent", email: "p@example.test" },
    group: { id: "workspace", name: "Home", ownerId: "parent" },
    selectGroup: jest.fn(),
    signOut: jest.fn(),
  })),
}));
jest.mock("@/api/client", () => ({
  listFiles: jest.fn(),
  fileShares: jest.fn(),
  listGroups: jest.fn(),
  manageFile: jest.fn(),
  fileDownload: jest.fn(),
  completeUpload: jest.fn(),
  prepareUpload: jest.fn(),
  retryUpload: jest.fn(),
  APIError: class extends Error {},
}));

type FileRecord = components["schemas"]["FileRecord"];
const record = (
  id: string,
  name: string,
  contentType = "application/pdf",
): FileRecord => ({
  id,
  groupId: "workspace",
  ownerId: "parent",
  name,
  contentType,
  size: 2048,
  checksum: "sum",
  status: "ready" as const,
  createdAt: "2026-12-11T01:00:00Z",
  revision: 1,
  canEdit: true,
  canDelete: true,
});

let client: QueryClient;
function mount(destination: "personal" | "family" = "personal") {
  client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  return render(
    <QueryClientProvider client={client}>
      <GalleryScreen destination={destination} />
    </QueryClientProvider>,
  );
}
afterEach(() => client?.clear());
const lastQuery = () => jest.mocked(listFiles).mock.calls.at(-1)![1];

beforeEach(() => {
  jest.mocked(useAccount).mockReturnValue({
    user: { id: "parent", email: "p@example.test" },
    group: { id: "workspace", name: "Home", ownerId: "parent" },
    selectGroup: jest.fn(),
    signOut: jest.fn(),
  });
  jest.mocked(listFiles).mockResolvedValue({
    files: [record("1", "plan.pdf"), record("2", "beach.png", "image/png")],
    nextCursor: "",
  });
  jest
    .mocked(fileDownload)
    .mockResolvedValue({ url: "https://files.example.test/x", expiresIn: 600 });
  jest.mocked(fileShares).mockResolvedValue([]);
  jest.mocked(listGroups).mockResolvedValue([
    {
      id: "family",
      name: "Our family",
      ownerId: "parent",
      kind: "family_setup",
    },
  ]);
  jest.mocked(listFiles).mockResolvedValue({
    files: [record("1", "plan.pdf"), record("2", "beach.png", "image/png")],
    nextCursor: "",
  });
  jest
    .mocked(fileDownload)
    .mockResolvedValue({ url: "https://files.example.test/x", expiresIn: 600 });
});

test("shows every file with its name and details, newest first", async () => {
  mount();
  expect(
    await screen.findByRole("button", { name: /^plan\.pdf, PDF, 2 KB/ }),
  ).toBeTruthy();
  expect(
    screen.getByRole("button", { name: /^beach\.png, Photo/ }),
  ).toBeTruthy();
  expect(lastQuery()).toMatchObject({
    sort: "date",
    order: "desc",
    kind: "all",
    q: "",
  });
});

test("choosing a sort asks the server, and choosing it again reverses the order", async () => {
  mount();
  await screen.findByText("plan.pdf");
  fireEvent.press(screen.getByRole("button", { name: "Sort · Newest first" }));
  fireEvent.press(screen.getByRole("radio", { name: "Size" }));
  await screen.findByRole("radio", { name: "Largest first" });
  expect(lastQuery()).toMatchObject({ sort: "size", order: "desc" });
  fireEvent.press(screen.getByRole("radio", { name: "Largest first" }));
  await screen.findByRole("radio", { name: "Smallest first" });
  expect(lastQuery()).toMatchObject({ sort: "size", order: "asc" });
});

test("filtering to photos asks the server for images only", async () => {
  mount();
  await screen.findByText("plan.pdf");
  fireEvent.press(screen.getByRole("radio", { name: "Photos" }));
  await screen.findByRole("radio", { name: /Photos/ });
  expect(lastQuery()).toMatchObject({ kind: "image" });
});

test("search waits for a pause in typing and then searches by name", async () => {
  jest.useFakeTimers();
  mount();
  await act(async () => {
    await jest.advanceTimersByTimeAsync(0);
  });
  const calls = jest.mocked(listFiles).mock.calls.length;
  fireEvent.changeText(screen.getByLabelText("Search files"), " beach ");
  await act(async () => {
    await jest.advanceTimersByTimeAsync(100);
  });
  expect(jest.mocked(listFiles).mock.calls.length).toBe(calls);
  await act(async () => {
    await jest.advanceTimersByTimeAsync(400);
  });
  expect(lastQuery()).toMatchObject({ q: "beach" });
  jest.useRealTimers();
});

test("an empty gallery explains the next step", async () => {
  jest.mocked(listFiles).mockResolvedValue({ files: [], nextCursor: "" });
  mount();
  expect(await screen.findByText(/No records yet/)).toBeTruthy();
});

test("no matches offers a way back to everything", async () => {
  jest
    .mocked(listFiles)
    .mockResolvedValueOnce({ files: [record("1", "plan.pdf")], nextCursor: "" })
    .mockResolvedValue({ files: [], nextCursor: "" });
  mount();
  await screen.findByText("plan.pdf");
  fireEvent.press(screen.getByRole("radio", { name: "Photos" }));
  fireEvent.press(
    await screen.findByRole("button", { name: "Clear search and filters" }),
  );
  await screen.findByText(/No records yet/);
});

test("a failed load is an error with retry, not an empty gallery", async () => {
  jest.mocked(listFiles).mockRejectedValueOnce(new Error("offline"));
  mount();
  expect(
    await screen.findByText("Your records could not be loaded."),
  ).toBeTruthy();
  expect(screen.queryByText(/No records yet/)).toBeNull();
  fireEvent.press(
    screen.getByRole("button", { name: "Retry loading gallery" }),
  );
  expect(await screen.findByText("plan.pdf")).toBeTruthy();
});

test("opening a file shows who added it and offers Open and Download", async () => {
  mount();
  fireEvent.press(await screen.findByRole("button", { name: /^plan\.pdf/ }));
  expect(await screen.findByText("Added by you")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Open" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Download" })).toBeTruthy();
});

test("a pending upload offers to resume instead of opening", async () => {
  jest.mocked(listFiles).mockResolvedValue({
    files: [{ ...record("3", "later.pdf"), status: "pending" as const }],
    nextCursor: "",
  });
  mount();
  fireEvent.press(
    await screen.findByRole("button", { name: /^later\.pdf.*upload pending/ }),
  );
  expect(
    await screen.findByRole("button", { name: "Resume upload" }),
  ).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Open" })).toBeNull();
});

test("back leaves the gallery", async () => {
  mount();
  await screen.findByText("plan.pdf");
  fireEvent.press(screen.getByRole("button", { name: "Go back" }));
  expect(router.back).toHaveBeenCalled();
});

test.each([
  [{ sort: "date", order: "desc" }, "date", { sort: "date", order: "asc" }],
  [{ sort: "date", order: "desc" }, "name", { sort: "name", order: "asc" }],
  [{ sort: "name", order: "asc" }, "size", { sort: "size", order: "desc" }],
] as const)("sort %j then %s gives %j", (current, pressed, expected) => {
  expect(nextSort({ ...current }, pressed)).toEqual(expected);
});

test("personal records do not require leaving or approving the active family", async () => {
  const selectGroup = jest.fn();
  jest.mocked(useAccount).mockReturnValue({
    user: { id: "parent", email: "p@example.test" },
    group: {
      id: "family",
      name: "Two homes",
      ownerId: "parent",
      kind: "family_setup",
    },
    selectGroup,
    signOut: jest.fn(),
  });
  mount();
  await screen.findByText("plan.pdf");
  expect(lastQuery()).toMatchObject({ scope: "personal" });
  expect(selectGroup).not.toHaveBeenCalled();
  expect(screen.queryByRole("button", { name: "Open my records" })).toBeNull();
});

test("offers camera, photo albums and files separately", async () => {
  mount();
  await screen.findByText("plan.pdf");
  fireEvent.press(screen.getByRole("button", { name: "Add photo or file" }));
  expect(screen.getByRole("button", { name: "Take a photo" })).toBeTruthy();
  expect(
    screen.getByRole("button", { name: "Choose from photos" }),
  ).toBeTruthy();
  expect(screen.getByRole("button", { name: "Choose a file" })).toBeTruthy();
});

test.each([
  ["Take a photo", "camera"],
  ["Choose from photos", "photos"],
  ["Choose a file", "files"],
] as const)("%s opens its own source", async (label, source) => {
  mount();
  await screen.findByText("plan.pdf");
  fireEvent.press(screen.getByRole("button", { name: "Add photo or file" }));
  await act(async () => {
    fireEvent.press(screen.getByRole("button", { name: label }));
  });
  expect(pickGalleryFile).toHaveBeenLastCalledWith(source);
});

test("long-press offers Share and Delete, and Share opens group review", async () => {
  const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  mount();
  fireEvent(
    await screen.findByRole("button", { name: /^plan\.pdf, PDF/ }),
    "longPress",
  );
  const buttons = alert.mock.calls.at(-1)?.[2];
  expect(buttons?.map((button) => button.text)).toEqual([
    "Share",
    "Delete",
    "Cancel",
  ]);
  await act(async () => {
    buttons?.find((button) => button.text === "Share")?.onPress?.();
  });
  expect(
    await screen.findByRole("button", { name: "Share with Our family" }),
  ).toBeTruthy();
  expect(manageFile).not.toHaveBeenCalled();
  alert.mockRestore();
});

test("the Delete shortcut opens confirmation without deleting immediately", async () => {
  const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  mount();
  fireEvent(
    await screen.findByRole("button", { name: /^plan\.pdf, PDF/ }),
    "longPress",
  );
  const buttons = alert.mock.calls.at(-1)?.[2];
  await act(async () => {
    buttons?.find((button) => button.text === "Delete")?.onPress?.();
  });
  expect(
    await screen.findByRole("button", { name: "Confirm file removal" }),
  ).toBeTruthy();
  expect(manageFile).not.toHaveBeenCalled();
  alert.mockRestore();
});

test.each([
  {
    ownerId: "other",
    canEdit: false,
    canDelete: false,
    status: "ready" as const,
  },
  {
    ownerId: "parent",
    canEdit: true,
    canDelete: true,
    status: "pending" as const,
  },
])(
  "does not offer shortcuts without current file permissions or a finished upload: %j",
  async (access) => {
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    jest.mocked(listFiles).mockResolvedValue({
      files: [{ ...record("1", "plan.pdf"), ...access }],
      nextCursor: "",
    });
    mount();
    fireEvent(
      await screen.findByRole("button", { name: /^plan\.pdf, PDF/ }),
      "longPress",
    );
    expect(alert).not.toHaveBeenCalled();
    alert.mockRestore();
  },
);

test("a recipient with removal permission can delete but cannot share", async () => {
  const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  jest.mocked(listFiles).mockResolvedValue({
    files: [
      {
        ...record("1", "plan.pdf"),
        ownerId: "other",
        canEdit: false,
        canDelete: true,
      },
    ],
    nextCursor: "",
  });
  mount();
  fireEvent(
    await screen.findByRole("button", { name: /^plan\.pdf, PDF/ }),
    "longPress",
  );
  expect(alert.mock.calls.at(-1)?.[2]?.map((button) => button.text)).toEqual([
    "Delete",
    "Cancel",
  ]);
  alert.mockRestore();
});

test("screen-reader actions open the same sharing review without a long press", async () => {
  mount();
  fireEvent(
    await screen.findByRole("button", { name: /^plan\.pdf, PDF/ }),
    "accessibilityAction",
    { nativeEvent: { actionName: "share" } },
  );
  expect(
    await screen.findByRole("button", { name: "Share with Our family" }),
  ).toBeTruthy();
  expect(manageFile).not.toHaveBeenCalled();
});

test("upload choices stay collapsed until Add is opened", async () => {
  mount();
  await screen.findByText("plan.pdf");
  expect(screen.queryByRole("button", { name: "Take a photo" })).toBeNull();
  fireEvent.press(screen.getByRole("button", { name: "Add photo or file" }));
  expect(screen.getByRole("button", { name: "Take a photo" })).toBeTruthy();
});

test("family docket queries only the selected family and explains automatic sharing", async () => {
  jest.mocked(useAccount).mockReturnValue({
    user: { id: "parent", email: "p@example.test" },
    group: {
      id: "family",
      name: "Two homes",
      ownerId: "parent",
      kind: "family_setup",
    },
    selectGroup: jest.fn(),
    signOut: jest.fn(),
  });
  mount("family");
  await screen.findByText("plan.pdf");
  expect(lastQuery()).toMatchObject({ familyId: "family" });
  expect(lastQuery()).not.toHaveProperty("scope");
  expect(screen.getByText(/automatically shared/i)).toBeTruthy();
});

test("secondary sorting stays collapsed until requested", async () => {
  mount();
  await screen.findByText("plan.pdf");
  expect(screen.queryByRole("radio", { name: "Size" })).toBeNull();
  fireEvent.press(screen.getByRole("button", { name: "Sort · Newest first" }));
  expect(screen.getByRole("radio", { name: "Size" })).toBeVisible();
});

test("a new empty library shows Add without search and sorting clutter", async () => {
  jest.mocked(listFiles).mockResolvedValue({ files: [], nextCursor: "" });
  mount();
  await screen.findByText(/No records yet/);
  expect(
    screen.getByRole("button", { name: "Add photo or file" }),
  ).toBeEnabled();
  expect(screen.queryByLabelText("Search files")).toBeNull();
  expect(
    screen.queryByRole("button", { name: "Sort · Newest first" }),
  ).toBeNull();
});

test("previous gallery results never remain visible after switching accounts", async () => {
  jest
    .mocked(listFiles)
    .mockResolvedValueOnce({
      files: [record("private-a", "private-a.pdf")],
      nextCursor: "",
    })
    .mockImplementation(() => new Promise(() => {}));
  const view = mount();
  await screen.findByText("private-a.pdf");
  jest.mocked(useAccount).mockReturnValue({
    user: { id: "other-parent", email: "other@example.test" },
    group: { id: "workspace", name: "Home", ownerId: "other-parent" },
    selectGroup: jest.fn(),
    signOut: jest.fn(),
  });
  view.rerender(
    <QueryClientProvider client={client}>
      <GalleryScreen />
    </QueryClientProvider>,
  );
  expect(await screen.findByLabelText("Loading gallery")).toBeVisible();
  expect(screen.queryByText("private-a.pdf")).toBeNull();
});

it("asks a signed-out adult to sign in without loading files", () => {
  jest.mocked(useAccount).mockReturnValue(null);
  jest.mocked(listFiles).mockClear();
  mount();
  expect(
    screen.getByText("Sign in to view and add your photos and files."),
  ).toBeTruthy();
  expect(listFiles).not.toHaveBeenCalled();
  fireEvent.press(screen.getByRole("button", { name: "Go back" }));
  expect(router.back).toHaveBeenCalled();
});
