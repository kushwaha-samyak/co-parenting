import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fileShares, listGroups, manageFile } from "@/api/client";
import { useAccount } from "@/features/auth/HostedGate";
import { FileActions } from "./FileActions";

jest.mock("@/api/client", () => ({
  fileShares: jest.fn(),
  listGroups: jest.fn(),
  manageFile: jest.fn(),
  APIError: class extends Error {},
}));
jest.mock("@/features/auth/HostedGate", () => ({ useAccount: jest.fn() }));
jest.mock("expo-crypto", () => ({
  randomUUID: jest.fn(() => "stable-command"),
}));
const account = {
  user: { id: "a", email: "a@example.test" },
  group: { id: "private", name: "My records", ownerId: "a" },
  selectGroup: jest.fn(),
  signOut: jest.fn(),
};
const family = {
  id: "family",
  name: "Our family",
  ownerId: "a",
  kind: "family_setup" as const,
};
const record = {
  id: "file",
  groupId: "private",
  ownerId: "a",
  name: "plan.pdf",
  contentType: "application/pdf",
  size: 4,
  checksum: "checksum",
  status: "ready" as const,
  createdAt: "2026-12-12",
  revision: 1,
  canEdit: true,
  canDelete: true,
};
let client: QueryClient;
beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(useAccount).mockReturnValue(account);
  jest.mocked(listGroups).mockResolvedValue([family]);
  jest.mocked(fileShares).mockResolvedValue([]);
  jest.mocked(manageFile).mockResolvedValue({ revision: 2 });
});
afterEach(() => client?.clear());
function view(item = record, initialAction?: "share" | "remove") {
  client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  return render(
    <QueryClientProvider client={client}>
      <FileActions record={item} initialAction={initialAction} />
    </QueryClientProvider>,
  );
}

test("choosing a family is the sharing action, without permission toggles or another approval", async () => {
  view();
  fireEvent.press(screen.getByRole("button", { name: "Share" }));
  const choice = await screen.findByRole("button", {
    name: "Share with Our family",
  });
  expect(manageFile).not.toHaveBeenCalled();
  expect(screen.queryByRole("checkbox")).toBeNull();
  fireEvent.press(choice);
  await waitFor(() =>
    expect(manageFile).toHaveBeenCalledWith(
      "private",
      "file",
      { action: "share", expectedRevision: 1, groupId: "family" },
      "stable-command",
    ),
  );
});

test("being a family parent does not transfer ownership of another parent's upload", () => {
  view({ ...record, ownerId: "b", canEdit: false, canDelete: false });
  expect(screen.getByText("Shared by the uploader")).toBeTruthy();
  for (const name of ["Share", "Rename", "Delete"])
    expect(screen.queryByRole("button", { name })).toBeNull();
});

test("retries an unknown sharing outcome with its original chosen family, body and key", async () => {
  jest.mocked(manageFile).mockRejectedValueOnce(new Error("Connection lost"));
  view();
  fireEvent.press(screen.getByRole("button", { name: "Share" }));
  fireEvent.press(
    await screen.findByRole("button", { name: "Share with Our family" }),
  );
  fireEvent.press(
    await screen.findByRole("button", { name: "Retry same file action" }),
  );
  await waitFor(() => expect(manageFile).toHaveBeenCalledTimes(2));
  expect(jest.mocked(manageFile).mock.calls[1]).toEqual(
    jest.mocked(manageFile).mock.calls[0],
  );
});

test("deletion remains explicit and explains the existing download lease", async () => {
  view();
  fireEvent.press(screen.getByRole("button", { name: "Delete" }));
  expect(manageFile).not.toHaveBeenCalled();
  expect(screen.getByText(/10 minutes/)).toBeTruthy();
  fireEvent.press(screen.getByRole("button", { name: "Confirm file removal" }));
  await waitFor(() =>
    expect(manageFile).toHaveBeenCalledWith(
      "private",
      "file",
      { action: "remove", expectedRevision: 1 },
      "stable-command",
    ),
  );
});

test("keeps the reviewed deletion revision when a background refresh changes the file", async () => {
  client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  const tree = (revision: number) => (
    <QueryClientProvider client={client}>
      <FileActions record={{ ...record, revision }} />
    </QueryClientProvider>
  );
  const rendered = render(tree(1));
  fireEvent.press(screen.getByRole("button", { name: "Delete" }));
  rendered.rerender(tree(2));
  fireEvent.press(screen.getByRole("button", { name: "Confirm file removal" }));
  await waitFor(() =>
    expect(manageFile).toHaveBeenCalledWith(
      "private",
      "file",
      { action: "remove", expectedRevision: 1 },
      "stable-command",
    ),
  );
});

test("offers actual families and no obsolete workspace choices", async () => {
  jest.mocked(listGroups).mockResolvedValue([
    { id: "old", name: "Earlier records", ownerId: "a" },
    { ...family, name: "Two homes" },
  ]);
  view();
  fireEvent.press(screen.getByRole("button", { name: "Share" }));
  await screen.findByRole("button", { name: "Share with Two homes" });
  expect(
    screen.queryByRole("button", { name: "Share with Earlier records" }),
  ).toBeNull();
  expect(manageFile).not.toHaveBeenCalled();
});

test("unavailable sharing details never claim cached empty permissions are private", async () => {
  view();
  fireEvent.press(screen.getByRole("button", { name: "Share" }));
  await waitFor(() =>
    expect(client.getQueryState(["file-shares", "a", "file"])?.status).toBe(
      "success",
    ),
  );
  jest.mocked(fileShares).mockRejectedValue(new Error("Unavailable"));
  await act(async () => {
    await client.invalidateQueries({ queryKey: ["file-shares", "a", "file"] });
  });
  await screen.findByText("Sharing options could not be loaded.");
  expect(screen.queryByText(/Not currently shared/)).toBeNull();
});

test("the sharing shortcut is focused and does not repeat file management", async () => {
  view(record, "share");
  await screen.findByRole("button", { name: "Share with Our family" });
  for (const name of ["Share", "Rename", "Delete", "Manage plan.pdf"])
    expect(screen.queryByRole("button", { name })).toBeNull();
  expect(screen.queryByText(/Sharing never transfers ownership/)).toBeNull();
});

test("an empty family list gives a truthful recovery route without offering personal storage", async () => {
  jest.mocked(listGroups).mockResolvedValue([account.group]);
  view(record, "share");
  await screen.findByText(/Create or join a family/);
  expect(
    screen.queryByRole("button", { name: "Share with My records" }),
  ).toBeNull();
});
