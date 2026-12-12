import { fireEvent, render, screen } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { router } from "expo-router";
import { useAccount } from "@/features/auth/HostedGate";
import { GroupsScreen } from "./GroupsScreen";

jest.mock("expo-router", () => ({ router: { back: jest.fn() } }));
jest.mock("expo-crypto", () => ({ randomUUID: () => "stable-command" }));
jest.mock("@/features/auth/HostedGate", () => ({ useAccount: jest.fn() }));
jest.mock("@/features/auth/session", () => ({ hosted: true }));
jest.mock("@/features/notifications/NotificationBell", () => ({ NotificationBell: () => null }));
jest.mock("@/features/profile/AccountMenu", () => ({ AccountMenu: () => null }));
jest.mock("./Files", () => ({ Files: () => null }));
jest.mock("@/api/client", () => ({
  acceptInvitation: jest.fn(),
  createGroup: jest.fn(),
  inviteMember: jest.fn(),
  listGroupMembers: jest.fn().mockResolvedValue([]),
  listGroups: jest.fn().mockResolvedValue([]),
  listInvitations: jest.fn().mockResolvedValue([]),
  listSentInvitations: jest.fn().mockResolvedValue([]),
  removeMember: jest.fn(),
  revokeInvitation: jest.fn(),
}));

test.each([true, false])("workspace details offer compact back navigation when signed in=%s", async (signedIn) => {
  jest.mocked(useAccount).mockReturnValue(signedIn ? {
    user: { id: "parent", email: "parent@example.test" },
    group: { id: "workspace", name: "Our workspace", ownerId: "parent" },
    selectGroup: jest.fn(),
    signOut: jest.fn(),
  } : null);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  render(<QueryClientProvider client={client}><GroupsScreen /></QueryClientProvider>);
  if (signedIn) await screen.findByText("No pending invitations.");
  expect(screen.queryByText("Back")).toBeNull();
  fireEvent.press(screen.getByRole("button", { name: "Go back" }));
  expect(router.back).toHaveBeenCalledTimes(1);
  client.clear();
});
