import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { router } from "expo-router";
import { fileDownload, listFiles } from "@/api/client";
import type { components } from "@/api/openapi.gen";
import { useAccount } from "@/features/auth/HostedGate";
import { GalleryScreen } from "./GalleryScreen";
import { nextSort } from "./GalleryControls";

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
jest.mock("@/features/groups/FileActions", () => ({ FileActions: () => null }));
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
function mount() {
  client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  render(
    <QueryClientProvider client={client}>
      <GalleryScreen />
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
  jest.mocked(listFiles).mockResolvedValue({ files: [], nextCursor: "" });
  mount();
  await screen.findByText(/No records yet/);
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
  expect(await screen.findByText("Added by Parent One")).toBeTruthy();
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

test("My records waits for an explicit records-context change before loading files from a family", async () => {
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
  const open = await screen.findByRole("button", { name: "Open my records" });
  expect(screen.getByText(/Leave Two homes/)).toBeVisible();
  expect(listFiles).not.toHaveBeenCalled();
  fireEvent.press(open);
  expect(selectGroup).toHaveBeenCalledWith("");
  expect(listFiles).not.toHaveBeenCalled();
});
