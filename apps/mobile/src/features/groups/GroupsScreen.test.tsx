import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { router } from "expo-router";
import { useAccount } from "@/features/auth/HostedGate";
import { GroupsScreen } from "./GroupsScreen";
import { APIError, createFamilySetup, createGroup, listGroups, listGroupMembers, removeMember } from "@/api/client";

jest.mock("expo-router", () => ({ router: { back: jest.fn() } }));
jest.mock("expo-crypto", () => {
  let next = 0;
  return { randomUUID: () => `command-${++next}` };
});
jest.mock("@/features/auth/HostedGate", () => ({ useAccount: jest.fn() }));
jest.mock("@/features/auth/session", () => ({ hosted: true }));
jest.mock("@/features/notifications/NotificationBell", () => ({ NotificationBell: () => null }));
jest.mock("@/features/profile/AccountMenu", () => ({ AccountMenu: () => null }));
jest.mock("@/api/client", () => ({
  APIError: jest.requireActual("@/api/client").APIError,
  acceptInvitation: jest.fn(),
  createGroup: jest.fn(),
  createFamilySetup: jest.fn(),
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

test("an unknown workspace creation keeps its reviewed name and command fixed until confirmed", async () => {
  jest.mocked(useAccount).mockReturnValue({
    user: { id: "parent", email: "parent@example.test" },
    group: { id: "workspace", name: "School planning", ownerId: "parent" },
    selectGroup: jest.fn(),
    signOut: jest.fn(),
  });
  jest.mocked(createGroup)
    .mockRejectedValueOnce(new Error("Creation could not be confirmed."))
    .mockResolvedValueOnce({ id: "created", name: "Two homes", ownerId: "parent" });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  render(<QueryClientProvider client={client}><GroupsScreen /></QueryClientProvider>);
  await screen.findByText("No pending invitations.");
  fireEvent.changeText(screen.getByLabelText("New workspace name"), "Two homes");
  fireEvent.press(screen.getByRole("button", { name: "Create workspace" }));
  await screen.findByText("Creation could not be confirmed.");
  expect(screen.getByLabelText("New workspace name")).toHaveProp("editable", false);
  expect(screen.getByText(/Retry before leaving this screen/)).toBeVisible();
  const first = jest.mocked(createGroup).mock.calls[0];
  fireEvent.press(screen.getByRole("button", { name: "Retry workspace creation" }));
  await screen.findByText("Workspace created. Select it above when you are ready to switch.");
  expect(createGroup).toHaveBeenNthCalledWith(2, first[0], first[1]);
  await waitFor(() => expect(screen.getByLabelText("New workspace name")).toHaveProp("editable", true));
  expect(screen.getByLabelText("New workspace name")).toHaveProp("value", "");
  client.clear();
});

test("a later validation rejection does not erase an earlier unknown creation outcome", async () => {
  jest.mocked(useAccount).mockReturnValue({
    user: { id: "parent", email: "parent@example.test" },
    group: { id: "workspace", name: "School planning", ownerId: "parent" },
    selectGroup: jest.fn(), signOut: jest.fn(),
  });
  jest.mocked(createGroup)
    .mockRejectedValueOnce(new Error("Creation could not be confirmed."))
    .mockRejectedValueOnce(new APIError("Request rejected.", 400, "invalid_input"));
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  render(<QueryClientProvider client={client}><GroupsScreen /></QueryClientProvider>);
  await screen.findByText("No pending invitations.");
  fireEvent.changeText(screen.getByLabelText("New workspace name"), "Two homes");
  fireEvent.press(screen.getByRole("button", { name: "Create workspace" }));
  await screen.findByText("Creation could not be confirmed.");
  fireEvent.press(screen.getByRole("button", { name: "Retry workspace creation" }));
  await screen.findByText("Request rejected.");
  expect(screen.getByLabelText("New workspace name")).toHaveProp("editable", false);
  expect(screen.getByRole("button", { name: "Retry workspace creation" })).toBeVisible();
  client.clear();
});

test("family setup creation is explicit, restricted and retries the same family command", async () => {
  jest.mocked(useAccount).mockReturnValue({
    user: { id: "parent", email: "parent@example.test" },
    group: { id: "workspace", name: "My workspace", ownerId: "parent" },
    selectGroup: jest.fn(), signOut: jest.fn(),
  });
  jest.mocked(createFamilySetup)
    .mockRejectedValueOnce(new Error("Family setup could not be confirmed."))
    .mockResolvedValueOnce({ id: "family", name: "Two homes", ownerId: "parent", kind: "family_setup" });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  render(<QueryClientProvider client={client}><GroupsScreen /></QueryClientProvider>);
  await screen.findByText("No pending invitations.");
  fireEvent.press(screen.getByRole("radio", { name: "Restricted family setup" }));
  expect(screen.getByText(/Child and care access stays unavailable/)).toBeVisible();
  fireEvent.changeText(screen.getByLabelText("New family setup name"), "Two homes");
  fireEvent.press(screen.getByRole("button", { name: "Create family setup" }));
  await screen.findByText("Family setup could not be confirmed.");
  expect(screen.getByRole("radio", { name: "Generic workspace" })).toBeDisabled();
  fireEvent.press(screen.getByRole("button", { name: "Retry family setup creation" }));
  await screen.findByText(/Family setup created. Select it above/);
  const first = jest.mocked(createFamilySetup).mock.calls[0];
  expect(createFamilySetup).toHaveBeenNthCalledWith(2, first[0], first[1]);
  expect(createGroup).not.toHaveBeenCalled();
  client.clear();
});

test("restricted family members see review status without parent removal controls", async () => {
  jest.mocked(useAccount).mockReturnValue({
    user: { id: "parent", email: "parent@example.test" },
    group: { id: "family", name: "Two homes", ownerId: "parent", kind: "family_setup" },
    selectGroup: jest.fn(), signOut: jest.fn(),
  });
  jest.mocked(listGroupMembers).mockResolvedValue([
    { id: "parent", email: "parent@example.test" },
    { id: "other", email: "other@example.test" },
  ]);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  render(<QueryClientProvider client={client}><GroupsScreen /></QueryClientProvider>);
  await screen.findByText("other@example.test");
  expect(screen.getByText(/Family setup requires authority review/)).toBeVisible();
  expect(screen.queryByRole("button", { name: "Remove other@example.test" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Review invitation" })).toBeNull();
  client.clear();
});

test("authorised directory names appear on the roster and stay attached to the reviewed removal target", async () => {
  jest.mocked(useAccount).mockReturnValue({
    user: { id: "parent", email: "parent@example.test" },
    group: { id: "workspace", name: "School planning", ownerId: "parent" },
    selectGroup: jest.fn(), signOut: jest.fn(),
  });
  jest.mocked(listGroupMembers).mockResolvedValue([
    { id: "parent", email: "parent@example.test", name: "Alex Provider" },
    { id: "opaque-parent-id", email: "other@example.test", name: "Taylor Provider" },
  ]);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  const { unmount } = render(<QueryClientProvider client={client}><GroupsScreen /></QueryClientProvider>);
  await screen.findByText("Taylor Provider");
  expect(screen.queryByText("opaque-parent-id")).toBeNull();
  fireEvent.press(screen.getByRole("button", { name: "Remove Taylor Provider" }));
  expect(screen.getByText(/Remove Taylor Provider \(other@example.test\) from School planning/)).toBeVisible();
  fireEvent.press(screen.getByRole("button", { name: "Confirm removal" }));
  await screen.findByText("Member removed.");
  expect(removeMember).toHaveBeenCalledWith("workspace", "opaque-parent-id");
  unmount();
  client.clear();
});
