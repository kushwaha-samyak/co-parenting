import {
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { listActivity, listInvitations } from "@/api/client";
import { useAccount } from "@/features/auth/HostedGate";
import * as SecureStore from "expo-secure-store";
import { NotificationBell } from "./NotificationBell";
jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
jest.mock("expo-symbols", () => ({ SymbolView: () => null }));
jest.mock("expo-router", () => ({ router: { push: jest.fn() } }));
jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
}));
jest.mock("expo-crypto", () => ({
  CryptoDigestAlgorithm: { SHA256: "SHA256" },
  digestStringAsync: jest.fn(async (_algorithm: string, input: string) =>
    input.replace(/[^a-z0-9]/gi, ""),
  ),
}));
jest.mock("@/features/auth/HostedGate", () => ({ useAccount: jest.fn() }));
jest.mock("@/api/client", () => ({
  listActivity: jest.fn(),
  listInvitations: jest.fn(),
}));
const account = {
  user: { id: "one", email: "p@example.test" },
  group: { id: "family", name: "Our family", ownerId: "one" },
  selectGroup: jest.fn(),
  signOut: jest.fn(),
};
const event = {
  id: "9007199254740993",
  eventType: "calendar.event.created",
  entityType: "calendar_event",
  entityId: "event",
  actorId: "other",
  occurredAt: "2026-12-12T00:00:00Z",
};
beforeEach(() => {
  jest.mocked(useAccount).mockReturnValue(account);
  jest.mocked(listInvitations).mockResolvedValue([]);
  jest
    .mocked(SecureStore.getItemAsync)
    .mockResolvedValue(JSON.stringify(["9007199254740992"]));
  jest.mocked(SecureStore.setItemAsync).mockResolvedValue();
  jest.mocked(listActivity).mockResolvedValue({ items: [event] });
});
function view() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  const result = render(
    <QueryClientProvider client={client}>
      <NotificationBell />
    </QueryClientProvider>,
  );
  return {
    rerender: () =>
      result.rerender(
        <QueryClientProvider client={client}>
          <NotificationBell />
        </QueryClientProvider>,
      ),
    dispose: () => {
      result.unmount();
      client.clear();
    },
  };
}
test("opens delivered activity and marks only the fetched records as seen", async () => {
  const { dispose } = view();
  fireEvent.press(
    await screen.findByRole("button", { name: "Notifications, new activity" }),
  );
  await screen.findByText("Calendar event added");
  expect(screen.getByText("Our family")).toBeTruthy();
  fireEvent.press(screen.getByRole("button", { name: "Mark these as seen" }));
  await waitFor(() =>
    expect(SecureStore.setItemAsync).toHaveBeenCalledWith(
      expect.any(String),
      JSON.stringify(["9007199254740993", "9007199254740992"]),
    ),
  );
  expect(screen.getByRole("button", { name: "Notifications" })).toBeTruthy();
  dispose();
});
test("does not disguise a failed feed as an empty inbox and supports retry", async () => {
  jest.mocked(listActivity).mockRejectedValue(new Error("offline"));
  const { dispose } = view();
  fireEvent.press(screen.getByRole("button", { name: "Notifications" }));
  await screen.findByText(
    "Notifications could not be loaded. Your activity has not been confirmed empty.",
  );
  expect(screen.queryByText("You’re up to date")).toBeNull();
  jest.mocked(listActivity).mockResolvedValue({ items: [] });
  fireEvent.press(screen.getByRole("button", { name: "Retry notifications" }));
  await screen.findByText("You’re up to date");
  dispose();
});
test("failed seen-state persistence leaves the activity new", async () => {
  jest
    .mocked(SecureStore.setItemAsync)
    .mockRejectedValue(new Error("storage unavailable"));
  const { dispose } = view();
  fireEvent.press(
    await screen.findByRole("button", { name: "Notifications, new activity" }),
  );
  fireEvent.press(
    await screen.findByRole("button", { name: "Mark these as seen" }),
  );
  await screen.findByText(
    "Seen status could not be saved. Try marking these again.",
  );
  expect(
    screen.getByRole("button", { name: "Notifications, new activity" }),
  ).toBeTruthy();
  dispose();
});
test("a late lower-ID delivery is still new after a higher-ID event was seen", async () => {
  jest
    .mocked(SecureStore.getItemAsync)
    .mockResolvedValue(JSON.stringify(["9007199254740999"]));
  const { dispose } = view();
  expect(
    await screen.findByRole("button", { name: "Notifications, new activity" }),
  ).toBeTruthy();
  dispose();
});
test("changing workspace removes the old feed and seen state", async () => {
  const { rerender, dispose } = view();
  fireEvent.press(
    await screen.findByRole("button", { name: "Notifications, new activity" }),
  );
  await screen.findByText("Calendar event added");
  jest.mocked(listActivity).mockImplementation(() => new Promise(() => {}));
  jest.mocked(useAccount).mockReturnValue({
    ...account,
    group: { ...account.group, id: "another", name: "Another workspace" },
  });
  rerender();
  fireEvent.press(screen.getByRole("button", { name: "Notifications" }));
  expect(screen.queryByText("Calendar event added")).toBeNull();
  expect(screen.getByText("Another workspace")).toBeTruthy();
  dispose();
});

test("shows an invitation sent to this parent before they join the workspace", async () => {
  jest.mocked(listActivity).mockResolvedValue({ items: [] });
  jest
    .mocked(listInvitations)
    .mockResolvedValue([
      {
        id: "invite",
        groupId: "not-joined",
        groupName: "Shared workspace",
        email: account.user.email,
        status: "pending",
        expiresAt: "2026-12-19T00:00:00Z",
      },
    ]);
  const { dispose } = view();
  fireEvent.press(
    await screen.findByRole("button", { name: "Notifications, new activity" }),
  );
  expect(
    await screen.findByText("1 pending workspace invitation"),
  ).toBeTruthy();
  expect(
    screen.getByRole("button", { name: "Review workspace invitations" }),
  ).toBeTruthy();
  dispose();
});
