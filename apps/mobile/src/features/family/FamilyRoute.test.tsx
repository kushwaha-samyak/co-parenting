import { fireEvent, render, screen } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { router } from "expo-router";
import { useAccount } from "@/features/auth/HostedGate";
import Family from "../../app/(tabs)/family";
jest.mock("expo-router", () => ({
  router: { push: jest.fn(), back: jest.fn() },
}));
jest.mock("@/features/auth/HostedGate", () => ({ useAccount: jest.fn() }));
jest.mock("@/features/auth/session", () => ({ hosted: true }));
jest.mock("@/features/notifications/NotificationBell", () => ({
  NotificationBell: () => null,
}));
jest.mock("@/features/profile/AccountMenu", () => ({
  AccountMenu: () => null,
}));
jest.mock("@/api/client", () => ({
  listGroups: jest.fn().mockResolvedValue([]),
  listInvitations: jest.fn().mockResolvedValue([]),
  listGroupMembers: jest.fn().mockResolvedValue([]),
  listSentInvitations: jest.fn().mockResolvedValue([]),
}));
test("signed-in parents get the actual family connection flow and records entry instead of the prototype hub", async () => {
  jest
    .mocked(useAccount)
    .mockReturnValue({
      user: { id: "parent", email: "parent@example.test" },
      group: { id: "records", name: "Saved records", ownerId: "parent" },
      selectGroup: jest.fn(),
      signOut: jest.fn(),
    });
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  render(
    <QueryClientProvider client={client}>
      <Family />
    </QueryClientProvider>,
  );
  await screen.findByText("No pending invitations.");
  expect(screen.getByRole("header", { name: "My family" })).toBeVisible();
  expect(screen.getByRole("button", { name: "Create a family" })).toBeVisible();
  expect(screen.queryByRole("button", { name: "Open gallery" })).toBeNull();
  fireEvent.press(screen.getByRole("button", { name: "My records" }));
  expect(router.push).toHaveBeenCalledWith("/gallery");
  client.clear();
});
test("the signed-out prototype hub is retained without an authenticated records entry", () => {
  jest.mocked(useAccount).mockReturnValue(null);
  render(<Family />);
  expect(screen.queryByRole("button", { name: "Open gallery" })).toBeNull();
  expect(screen.getByRole("button", { name: "Open documents" })).toBeVisible();
});
