import { fireEvent, render, screen } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { router } from "expo-router";
import { useAccount } from "@/features/auth/HostedGate";
import { GroupsScreen } from "./GroupsScreen";
import { listGroups, listGroupMembers, removeMember } from "@/api/client";

jest.mock("expo-router", () => ({ router: { back: jest.fn() } }));
jest.mock("expo-crypto", () => ({ randomUUID: () => "stable-command" }));
jest.mock("@/features/auth/HostedGate", () => ({ useAccount: jest.fn() }));
jest.mock("@/features/auth/session", () => ({ hosted: true }));
jest.mock("@/features/notifications/NotificationBell", () => ({ NotificationBell: () => null }));
jest.mock("@/features/profile/AccountMenu", () => ({ AccountMenu: () => null }));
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

test("workspace switching identifies the current and destination workspaces before confirmation", async () => {
  const selectGroup = jest.fn();
  jest.mocked(useAccount).mockReturnValue({
    user: { id: "parent", email: "parent@example.test" },
    group: { id: "workspace", name: "School planning", ownerId: "parent" },
    selectGroup,
    signOut: jest.fn(),
  });
  jest.mocked(listGroups).mockResolvedValue([
    { id: "workspace", name: "School planning", ownerId: "parent" },
    { id: "other", name: "Holiday planning", ownerId: "parent" },
  ]);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  render(<QueryClientProvider client={client}><GroupsScreen /></QueryClientProvider>);
  fireEvent.press(await screen.findByRole("button", { name: "Use Holiday planning" }));
  expect(screen.getByText(/Switch from School planning to Holiday planning/)).toBeVisible();
  expect(selectGroup).not.toHaveBeenCalled();
  fireEvent.press(screen.getByRole("button", { name: "Switch workspace" }));
  expect(selectGroup).toHaveBeenCalledWith("other");
  client.clear();
});

test("membership removal identifies the workspace and member and explains two-parent impact", async () => {
  jest.mocked(useAccount).mockReturnValue({
    user: { id: "parent", email: "parent@example.test" },
    group: { id: "workspace", name: "School planning", ownerId: "parent" },
    selectGroup: jest.fn(),
    signOut: jest.fn(),
  });
  jest.mocked(listGroupMembers).mockResolvedValue([
    { id: "parent", email: "parent@example.test" },
    { id: "other-parent", email: "other@example.test" },
  ]);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  render(<QueryClientProvider client={client}><GroupsScreen /></QueryClientProvider>);
  fireEvent.press(await screen.findByRole("button", { name: "Remove other@example.test" }));
  expect(screen.getByText(/Remove other@example.test from School planning/)).toBeVisible();
  expect(screen.getByText(/Care-swap decisions require exactly two current members/)).toBeVisible();
  expect(removeMember).not.toHaveBeenCalled();
  fireEvent.press(screen.getByRole("button", { name: "Cancel removal" }));
  expect(screen.queryByRole("button", { name: "Confirm removal" })).toBeNull();
  expect(removeMember).not.toHaveBeenCalled();
  client.clear();
});
