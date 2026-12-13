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
  group: { id: "family", name: "Our family", ownerId: "a" },
  selectGroup: jest.fn(),
  signOut: jest.fn(),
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
beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(useAccount).mockReturnValue(account);
  jest.mocked(listGroups).mockResolvedValue([account.group]);
  jest.mocked(fileShares).mockResolvedValue([]);
  jest.mocked(manageFile).mockResolvedValue({ revision: 2 });
});
function view(item = record) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  return render(
    <QueryClientProvider client={client}>
      <FileActions record={item} />
    </QueryClientProvider>,
  );
}

test("shares only after review, with edit and delete disabled by default", async () => {
  view();
  fireEvent.press(screen.getByRole("button", { name: "Manage plan.pdf" }));
  fireEvent.press(
    await screen.findByRole("button", { name: "Share with Our family" }),
  );
  expect(screen.getByRole("checkbox", { name: "Allow renaming" })).toHaveProp(
    "accessibilityState",
    { checked: false, disabled: false },
  );
  expect(screen.getByRole("checkbox", { name: "Allow removal" })).toHaveProp(
    "accessibilityState",
    { checked: false, disabled: false },
  );
  expect(manageFile).not.toHaveBeenCalled();
  fireEvent.press(screen.getByRole("button", { name: "Confirm sharing" }));
  await waitFor(() =>
    expect(manageFile).toHaveBeenCalledWith(
      "family",
      "file",
      {
        action: "share",
        expectedRevision: 1,
        groupId: "family",
        canEdit: false,
        canDelete: false,
      },
      "stable-command",
    ),
  );
});

test("read-only recipients have no management controls even when they created the workspace", () => {
  view({ ...record, ownerId: "b", canEdit: false, canDelete: false });
  expect(screen.getByText("View only · shared by the file owner")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Manage plan.pdf" })).toBeNull();
});

test("retries an unknown sharing outcome with its original approved body and key", async () => {
  jest.mocked(manageFile).mockRejectedValueOnce(new Error("Connection lost"));
  view();
  fireEvent.press(screen.getByRole("button", { name: "Manage plan.pdf" }));
  fireEvent.press(
    await screen.findByRole("button", { name: "Share with Our family" }),
  );
  fireEvent.press(screen.getByRole("button", { name: "Confirm sharing" }));
  fireEvent.press(
    await screen.findByRole("button", { name: "Retry same file action" }),
  );
  await waitFor(() => expect(manageFile).toHaveBeenCalledTimes(2));
  expect(jest.mocked(manageFile).mock.calls[1]).toEqual(
    jest.mocked(manageFile).mock.calls[0],
  );
});

test("asks before removing a file and explains existing download links", async () => {
  view();
  fireEvent.press(screen.getByRole("button", { name: "Manage plan.pdf" }));
  fireEvent.press(screen.getByRole("button", { name: "Remove file" }));
  expect(manageFile).not.toHaveBeenCalled();
  expect(screen.getByText(/10 minutes/)).toBeTruthy();
  fireEvent.press(screen.getByRole("button", { name: "Confirm file removal" }));
  await waitFor(() =>
    expect(manageFile).toHaveBeenCalledWith(
      "family",
      "file",
      { action: "remove", expectedRevision: 1 },
      "stable-command",
    ),
  );
});

test("keeps the reviewed revision when a background refresh changes the file", async () => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  const tree = (revision: number) => (
    <QueryClientProvider client={client}>
      <FileActions record={{ ...record, revision }} />
    </QueryClientProvider>
  );
  const view = render(tree(1));
  fireEvent.press(screen.getByRole("button", { name: "Manage plan.pdf" }));
  fireEvent.press(
    await screen.findByRole("button", { name: "Share with Our family" }),
  );
  view.rerender(tree(2));
  fireEvent.press(screen.getByRole("button", { name: "Confirm sharing" }));
  await waitFor(() =>
    expect(manageFile).toHaveBeenCalledWith(
      "family",
      "file",
      {
        action: "share",
        expectedRevision: 1,
        groupId: "family",
        canEdit: false,
        canDelete: false,
      },
      "stable-command",
    ),
  );
});

test("sharing offers existing record areas and never implies family file authority", async () => {
  jest.mocked(listGroups).mockResolvedValue([
    { id: "records", name: "Earlier records", ownerId: "a" },
    {
      id: "reviewed-family",
      name: "Two homes",
      ownerId: "a",
      kind: "family_setup",
    },
  ]);
  view();
  fireEvent.press(screen.getByRole("button", { name: "Manage plan.pdf" }));
  await screen.findByRole("button", { name: "Share with Earlier records" });
  expect(
    screen.queryByRole("button", { name: "Share with Two homes" }),
  ).toBeNull();
  expect(
    screen.getByText(/Family file sharing needs its own reviewed access/),
  ).toBeVisible();
});

test("unavailable sharing details never present cached empty permissions as private", async () => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  render(
    <QueryClientProvider client={client}>
      <FileActions record={record} />
    </QueryClientProvider>,
  );
  fireEvent.press(screen.getByRole("button", { name: "Manage plan.pdf" }));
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
  expect(screen.queryByText(/Private ·|Not currently shared/)).toBeNull();
  client.clear();
});
