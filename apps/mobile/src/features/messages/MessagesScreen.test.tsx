import {
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Text as MockText, Pressable as MockPressable } from "react-native";
import { router } from "expo-router";
import { listGroupMembers, listMessages, sendMessage } from "@/api/client";
import { useAccount, useSignedInParent } from "@/features/auth/HostedGate";
import { connection } from "@/features/auth/runtime";
import { MessagesScreen } from "./MessagesScreen";

jest.mock("expo-router", () => ({ router: { push: jest.fn() } }));
jest.mock("expo-crypto", () => ({ randomUUID: () => "original-command" }));
jest.mock("@/ui/Screen", () => ({
  Screen: ({ children }: { children: React.ReactNode }) => children,
}));
jest.mock("@/features/auth/HostedGate", () => ({
  useAccount: jest.fn(),
  useSignedInParent: jest.fn(),
}));
jest.mock("@/features/auth/session", () => ({
  getAccountVersion: () => 1,
  getActiveGroup: () => "shared-workspace",
}));
jest.mock("@/features/auth/runtime", () => ({
  connection: { baseURL: "https://api.example.test", authRequired: true },
}));
jest.mock("@/features/groups/usePersonLabel", () => ({
  usePersonLabel: () => (id: string) => id,
}));
jest.mock("@/api/client", () => ({
  checkDraft: jest.fn(),
  listMessages: jest.fn(),
  sendMessage: jest.fn(),
  listGroupMembers: jest.fn(),
}));
jest.mock("./recovery", () => ({ messageRecovery: jest.fn() }));
jest.mock("./Composer", () => ({
  Composer: ({
    send,
  }: {
    send: (draft: object, id: string) => Promise<void>;
  }) => (
    <MockPressable
      accessibilityRole="button"
      accessibilityLabel="Send test message"
      onPress={() => {
        void send(
          { subject: "School", body: "Please pack the hat.", confirmed: false },
          "original-command",
        );
      }}
    >
      <MockText>Composer</MockText>
    </MockPressable>
  ),
}));
const user = { id: "signed-in-parent", email: "parent@example.test" };
const other = { id: "other-parent", email: "coparent@example.test" };
beforeEach(() => {
  connection.authRequired = true;
  jest.mocked(useSignedInParent).mockReturnValue("jordan");
  jest.mocked(useAccount).mockReturnValue({
    user,
    group: { id: "shared-workspace", name: "Our family", ownerId: user.id },
    selectGroup: jest.fn(),
    signOut: jest.fn(),
  });
  jest.mocked(listMessages).mockResolvedValue([]);
  jest.mocked(listGroupMembers).mockResolvedValue([user, other]);
  jest
    .mocked(sendMessage)
    .mockResolvedValue({} as Awaited<ReturnType<typeof sendMessage>>);
});
function view() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  const result = render(
    <QueryClientProvider client={client}>
      <MessagesScreen />
    </QueryClientProvider>,
  );
  return () => {
    result.unmount();
    client.clear();
  };
}
test("keeps the local prototype on one identity without an impersonation switch", async () => {
  connection.authRequired = false;
  jest.mocked(useSignedInParent).mockReturnValue(null);
  jest.mocked(useAccount).mockReturnValue(null);
  const dispose = view();
  await screen.findByText("Composer");
  expect(screen.queryByText(/Testing as/)).toBeNull();
  expect(screen.queryByRole("button", { name: /Switch to/ })).toBeNull();
  expect(listMessages).toHaveBeenCalledWith("alex", expect.anything());
  dispose();
});
test("binds messages to the signed-in parent and shows the connected recipient", async () => {
  const dispose = view();
  await screen.findByText("coparent@example.test");
  fireEvent.press(screen.getByRole("button", { name: "Send test message" }));
  await waitFor(() =>
    expect(sendMessage).toHaveBeenCalledWith(
      "jordan",
      { subject: "School", body: "Please pack the hat.", confirmed: false },
      "original-command",
    ),
  );
  expect(screen.queryByRole("button", { name: /Switch to/ })).toBeNull();
  dispose();
});
test("offers connection through invitations when the workspace has no other member", async () => {
  jest.mocked(listGroupMembers).mockResolvedValue([user]);
  const dispose = view();
  fireEvent.press(
    await screen.findByRole("button", { name: "Connect your co-parent" }),
  );
  expect(router.push).toHaveBeenCalledWith("/groups");
  expect(screen.queryByText("Composer")).toBeNull();
  dispose();
});
test("does not fall back to a test parent when hosted identity is unavailable", async () => {
  jest.mocked(useSignedInParent).mockReturnValue(null);
  jest.mocked(useAccount).mockReturnValue(null);
  const dispose = view();
  await screen.findByText(
    "Your sign-in could not be verified. Sign in again to open messages.",
  );
  expect(screen.queryByText("Composer")).toBeNull();
  expect(listMessages).not.toHaveBeenCalled();
  expect(listGroupMembers).not.toHaveBeenCalled();
  dispose();
});
test("failed participant verification offers retry instead of an empty recipient or composer", async () => {
  jest.mocked(listGroupMembers).mockRejectedValueOnce(new Error("offline"));
  const dispose = view();
  const retry = await screen.findByRole("button", { name: "Retry connection" });
  expect(screen.queryByText("Composer")).toBeNull();
  expect(
    screen.queryByRole("button", { name: "Connect your co-parent" }),
  ).toBeNull();
  fireEvent.press(retry);
  await screen.findByText("coparent@example.test");
  expect(screen.getByText("Composer")).toBeTruthy();
  dispose();
});

test("shows all other workspace members rather than implying a private one-to-one conversation", async () => {
  jest
    .mocked(listGroupMembers)
    .mockResolvedValue([
      user,
      other,
      { id: "third-member", email: "member@example.test" },
    ]);
  const dispose = view();
  await screen.findByText("coparent@example.test");
  expect(screen.getByText("member@example.test")).toBeTruthy();
  expect(screen.getByText("Shared with")).toBeTruthy();
  dispose();
});
