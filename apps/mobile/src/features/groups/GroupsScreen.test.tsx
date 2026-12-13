import {
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { router } from "expo-router";
import { useAccount } from "@/features/auth/HostedGate";
import { GroupsScreen } from "./GroupsScreen";
import {
  APIError,
  acceptInvitation,
  listInvitations,
  listSentInvitations,
  createFamilySetup,
  createGroup,
  listGroups,
  listGroupMembers,
  removeMember,
} from "@/api/client";

jest.mock("expo-router", () => ({ router: { back: jest.fn() } }));
jest.mock("expo-crypto", () => {
  let next = 0;
  return { randomUUID: () => `command-${++next}` };
});
jest.mock("@/features/auth/HostedGate", () => ({ useAccount: jest.fn() }));
jest.mock("@/features/auth/session", () => ({ hosted: true }));
jest.mock("@/features/notifications/NotificationBell", () => ({
  NotificationBell: () => null,
}));
jest.mock("@/features/profile/AccountMenu", () => ({
  AccountMenu: () => null,
}));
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

beforeEach(() => {
  jest.mocked(listInvitations).mockReset().mockResolvedValue([]);
  jest.mocked(listGroups).mockReset().mockResolvedValue([]);
  jest.mocked(listGroupMembers).mockReset().mockResolvedValue([]);
  jest.mocked(listSentInvitations).mockReset().mockResolvedValue([]);
  jest.mocked(createFamilySetup).mockReset();
  jest.mocked(createGroup).mockReset();
  jest.mocked(acceptInvitation).mockReset();
  jest.mocked(removeMember).mockReset();
});
test.each([true, false])(
  "family details offer compact back navigation when signed in=%s",
  async (signedIn) => {
    jest.mocked(useAccount).mockReturnValue(
      signedIn
        ? {
            user: { id: "parent", email: "parent@example.test" },
            group: {
              id: "workspace",
              name: "Our workspace",
              ownerId: "parent",
            },
            selectGroup: jest.fn(),
            signOut: jest.fn(),
          }
        : null,
    );
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: 0 } },
    });
    render(
      <QueryClientProvider client={client}>
        <GroupsScreen />
      </QueryClientProvider>,
    );
    if (signedIn) await screen.findByText("No pending invitations.");
    expect(screen.queryByText("Back")).toBeNull();
    fireEvent.press(screen.getByRole("button", { name: "Go back" }));
    expect(router.back).toHaveBeenCalledTimes(1);
    client.clear();
  },
);

test("legacy records switching identifies the current and destination areas before confirmation", async () => {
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
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  render(
    <QueryClientProvider client={client}>
      <GroupsScreen />
    </QueryClientProvider>,
  );
  fireEvent.press(
    await screen.findByRole("button", { name: "Existing record areas" }),
  );
  fireEvent.press(
    await screen.findByRole("button", {
      name: "Open records Holiday planning",
    }),
  );
  expect(
    screen.getByText(/Switch from School planning to Holiday planning/),
  ).toBeVisible();
  expect(selectGroup).not.toHaveBeenCalled();
  fireEvent.press(
    screen.getByRole("button", { name: "Open selected records" }),
  );
  await waitFor(() => expect(selectGroup).toHaveBeenCalledWith("other"));
  await waitFor(() =>
    expect(
      screen.getByRole("button", { name: "Hide existing record areas" }),
    ).toBeEnabled(),
  );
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
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  render(
    <QueryClientProvider client={client}>
      <GroupsScreen />
    </QueryClientProvider>,
  );
  fireEvent.press(
    await screen.findByRole("button", { name: "Existing record areas" }),
  );
  fireEvent.press(screen.getByRole("button", { name: "View existing access" }));
  fireEvent.press(
    await screen.findByRole("button", { name: "Remove other@example.test" }),
  );
  expect(
    screen.getByText(/Remove other@example.test from School planning/),
  ).toBeVisible();
  expect(
    screen.getByText(/Care-swap decisions require exactly two current members/),
  ).toBeVisible();
  expect(removeMember).not.toHaveBeenCalled();
  fireEvent.press(screen.getByRole("button", { name: "Cancel removal" }));
  expect(screen.queryByRole("button", { name: "Confirm removal" })).toBeNull();
  expect(removeMember).not.toHaveBeenCalled();
  client.clear();
});

test("an unknown family creation keeps its reviewed name and command fixed until confirmed", async () => {
  jest.mocked(useAccount).mockReturnValue({
    user: { id: "parent", email: "parent@example.test" },
    group: { id: "workspace", name: "School planning", ownerId: "parent" },
    selectGroup: jest.fn(),
    signOut: jest.fn(),
  });
  jest
    .mocked(createFamilySetup)
    .mockRejectedValueOnce(new Error("Creation could not be confirmed."))
    .mockResolvedValueOnce({
      id: "created",
      name: "Two homes",
      ownerId: "parent",
      kind: "family_setup",
    });
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  render(
    <QueryClientProvider client={client}>
      <GroupsScreen />
    </QueryClientProvider>,
  );
  await screen.findByText("No pending invitations.");
  fireEvent.press(screen.getByRole("button", { name: "Create a family" }));
  fireEvent.changeText(
    screen.getByLabelText("New family setup name"),
    "Two homes",
  );
  fireEvent.press(screen.getByRole("button", { name: "Create family setup" }));
  await screen.findByText("Creation could not be confirmed.");
  expect(screen.getByLabelText("New family setup name")).toHaveProp(
    "editable",
    false,
  );
  expect(screen.getByText(/Retry before leaving this screen/)).toBeVisible();
  const first = jest.mocked(createFamilySetup).mock.calls[0];
  fireEvent.press(
    screen.getByRole("button", { name: "Retry family setup creation" }),
  );
  await screen.findByText("Family setup created. Continue when you are ready.");
  expect(createFamilySetup).toHaveBeenNthCalledWith(2, first[0], first[1]);
  expect(screen.queryByLabelText("New family setup name")).toBeNull();
  expect(
    screen.getByRole("button", { name: "Continue to Two homes" }),
  ).toBeVisible();
  client.clear();
});

test("a later validation rejection does not erase an earlier unknown creation outcome", async () => {
  jest.mocked(useAccount).mockReturnValue({
    user: { id: "parent", email: "parent@example.test" },
    group: { id: "workspace", name: "School planning", ownerId: "parent" },
    selectGroup: jest.fn(),
    signOut: jest.fn(),
  });
  jest
    .mocked(createFamilySetup)
    .mockRejectedValueOnce(new Error("Creation could not be confirmed."))
    .mockRejectedValueOnce(
      new APIError("Request rejected.", 400, "invalid_input"),
    );
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  render(
    <QueryClientProvider client={client}>
      <GroupsScreen />
    </QueryClientProvider>,
  );
  await screen.findByText("No pending invitations.");
  fireEvent.press(screen.getByRole("button", { name: "Create a family" }));
  fireEvent.changeText(
    screen.getByLabelText("New family setup name"),
    "Two homes",
  );
  fireEvent.press(screen.getByRole("button", { name: "Create family setup" }));
  await screen.findByText("Creation could not be confirmed.");
  fireEvent.press(
    screen.getByRole("button", { name: "Retry family setup creation" }),
  );
  await screen.findByText("Request rejected.");
  expect(screen.getByLabelText("New family setup name")).toHaveProp(
    "editable",
    false,
  );
  expect(
    screen.getByRole("button", { name: "Retry family setup creation" }),
  ).toBeVisible();
  client.clear();
});

test("family setup creation is explicit, restricted and retries the same family command", async () => {
  jest.mocked(useAccount).mockReturnValue({
    user: { id: "parent", email: "parent@example.test" },
    group: { id: "workspace", name: "My workspace", ownerId: "parent" },
    selectGroup: jest.fn(),
    signOut: jest.fn(),
  });
  jest
    .mocked(createFamilySetup)
    .mockRejectedValueOnce(new Error("Family setup could not be confirmed."))
    .mockResolvedValueOnce({
      id: "family",
      name: "Two homes",
      ownerId: "parent",
      kind: "family_setup",
    });
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  render(
    <QueryClientProvider client={client}>
      <GroupsScreen />
    </QueryClientProvider>,
  );
  await screen.findByText("No pending invitations.");
  fireEvent.press(screen.getByRole("button", { name: "Create a family" }));
  expect(
    screen.getByText(/Child profiles need a separate review/),
  ).toBeVisible();
  fireEvent.changeText(
    screen.getByLabelText("New family setup name"),
    "Two homes",
  );
  fireEvent.press(screen.getByRole("button", { name: "Create family setup" }));
  await screen.findByText("Family setup could not be confirmed.");
  expect(screen.queryByRole("radio", { name: "Workspace" })).toBeNull();
  fireEvent.press(
    screen.getByRole("button", { name: "Retry family setup creation" }),
  );
  await screen.findByText(/Family setup created. Continue when you are ready/);
  const first = jest.mocked(createFamilySetup).mock.calls[0];
  expect(createFamilySetup).toHaveBeenNthCalledWith(2, first[0], first[1]);
  expect(createGroup).not.toHaveBeenCalled();
  client.clear();
});

test("restricted family members see review status without parent removal controls", async () => {
  jest.mocked(useAccount).mockReturnValue({
    user: { id: "parent", email: "parent@example.test" },
    group: {
      id: "family",
      name: "Two homes",
      ownerId: "parent",
      kind: "family_setup",
    },
    selectGroup: jest.fn(),
    signOut: jest.fn(),
  });
  jest.mocked(listGroupMembers).mockResolvedValue([
    { id: "parent", email: "parent@example.test" },
    { id: "other", email: "other@example.test" },
  ]);
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  render(
    <QueryClientProvider client={client}>
      <GroupsScreen />
    </QueryClientProvider>,
  );
  await screen.findByText("other@example.test");
  expect(
    screen.getAllByText(/Child profiles need a separate review/)[0],
  ).toBeVisible();
  expect(
    screen.queryByRole("button", { name: "Remove other@example.test" }),
  ).toBeNull();
  expect(
    screen.queryByRole("button", { name: "Review invitation" }),
  ).toBeNull();
  fireEvent.press(
    screen.getByRole("button", { name: "Existing record areas" }),
  );
  expect(
    screen.queryByRole("button", {
      name: "Reviewed documents in the current area",
    }),
  ).toBeNull();
  client.clear();
});

test("authorised directory names appear on the roster and stay attached to the reviewed removal target", async () => {
  jest.mocked(useAccount).mockReturnValue({
    user: { id: "parent", email: "parent@example.test" },
    group: { id: "workspace", name: "School planning", ownerId: "parent" },
    selectGroup: jest.fn(),
    signOut: jest.fn(),
  });
  jest.mocked(listGroupMembers).mockResolvedValue([
    { id: "parent", email: "parent@example.test", name: "Alex Provider" },
    {
      id: "opaque-parent-id",
      email: "other@example.test",
      name: "Taylor Provider",
    },
  ]);
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  const { unmount } = render(
    <QueryClientProvider client={client}>
      <GroupsScreen />
    </QueryClientProvider>,
  );
  fireEvent.press(
    await screen.findByRole("button", { name: "Existing record areas" }),
  );
  fireEvent.press(screen.getByRole("button", { name: "View existing access" }));
  await screen.findByText("Taylor Provider");
  expect(screen.queryByText("opaque-parent-id")).toBeNull();
  fireEvent.press(
    screen.getByRole("button", { name: "Remove Taylor Provider" }),
  );
  expect(
    screen.getByText(
      /Remove Taylor Provider \(other@example.test\) from School planning/,
    ),
  ).toBeVisible();
  fireEvent.press(screen.getByRole("button", { name: "Confirm removal" }));
  await screen.findByText("Member removed.");
  expect(removeMember).toHaveBeenCalledWith("workspace", "opaque-parent-id");
  await waitFor(() =>
    expect(
      screen.getByRole("button", { name: "Back to my family" }),
    ).toBeEnabled(),
  );
  unmount();
  client.clear();
});

test("family setup opens a focused form while workspace and staff options stay out of the main path", async () => {
  jest.mocked(useAccount).mockReturnValue({
    user: { id: "parent", email: "parent@example.test" },
    group: { id: "workspace", name: "My workspace", ownerId: "parent" },
    selectGroup: jest.fn(),
    signOut: jest.fn(),
  });
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  render(
    <QueryClientProvider client={client}>
      <GroupsScreen />
    </QueryClientProvider>,
  );
  await screen.findByText("No pending invitations.");
  expect(screen.queryByLabelText("New family setup name")).toBeNull();
  expect(
    screen.queryByRole("button", { name: "Invite to this workspace" }),
  ).toBeNull();
  expect(
    screen.queryByRole("button", { name: "Staff review workspace" }),
  ).toBeNull();
  fireEvent.press(screen.getByRole("button", { name: "Create a family" }));
  expect(screen.getByLabelText("New family setup name")).toBeVisible();
  expect(screen.queryByRole("button", { name: "Go back" })).toBeNull();
  expect(screen.getByRole("button", { name: "Quick exit" })).toBeVisible();
  expect(
    screen.queryByRole("button", { name: "Existing record areas" }),
  ).toBeNull();
  fireEvent.press(screen.getByRole("button", { name: "Cancel creation" }));
  expect(screen.queryByLabelText("New family setup name")).toBeNull();
  client.clear();
});

test("inviting the other parent has a focused form instead of an always-open home form", async () => {
  jest.mocked(useAccount).mockReturnValue({
    user: { id: "parent", email: "parent@example.test" },
    group: {
      id: "family",
      name: "Two homes",
      kind: "family_setup",
      ownerId: "parent",
    },
    selectGroup: jest.fn(),
    signOut: jest.fn(),
  });
  jest
    .mocked(listGroupMembers)
    .mockResolvedValue([{ id: "parent", email: "parent@example.test" }]);
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  render(
    <QueryClientProvider client={client}>
      <GroupsScreen />
    </QueryClientProvider>,
  );
  await screen.findByText("No pending invitations.");
  expect(screen.queryByLabelText("Co-parent’s name or email")).toBeNull();
  fireEvent.press(
    await screen.findByRole("button", { name: "Invite the other parent" }),
  );
  expect(screen.getByLabelText("Co-parent’s name or email")).toBeVisible();
  expect(screen.queryByRole("button", { name: "Create a family" })).toBeNull();
  client.clear();
});

test("invitation recovery retains the reviewed family and only changes context after confirmation", async () => {
  const selectGroup = jest.fn();
  jest.mocked(useAccount).mockReturnValue({
    user: { id: "recipient", email: "recipient@example.test" },
    group: { id: "private", name: "My workspace", ownerId: "recipient" },
    selectGroup,
    signOut: jest.fn(),
  });
  jest.mocked(listInvitations).mockResolvedValue([
    {
      id: "invite",
      groupId: "family",
      groupName: "Two homes",
      email: "recipient@example.test",
      expiresAt: "2026-12-20T00:00:00Z",
      status: "pending",
    },
  ]);
  jest
    .mocked(acceptInvitation)
    .mockRejectedValueOnce(
      new Error("Acceptance is uncertain. Retry the same invitation."),
    )
    .mockResolvedValueOnce({
      id: "family",
      name: "Two homes",
      ownerId: "other",
      kind: "family_setup",
    });
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  render(
    <QueryClientProvider client={client}>
      <GroupsScreen />
    </QueryClientProvider>,
  );
  fireEvent.press(
    await screen.findByRole("button", {
      name: "Review invitation to Two homes",
    }),
  );
  expect(screen.getByRole("header", { name: "Join Two homes" })).toBeVisible();
  expect(selectGroup).not.toHaveBeenCalled();
  fireEvent.press(
    screen.getByRole("button", { name: "Accept invitation and join" }),
  );
  await screen.findByText(
    "Acceptance is uncertain. Retry the same invitation.",
  );
  await waitFor(() =>
    expect(
      screen.getByRole("button", { name: "Accept invitation and join" }),
    ).toBeEnabled(),
  );
  fireEvent.press(
    screen.getByRole("button", { name: "Accept invitation and join" }),
  );
  const next = await screen.findByRole("button", {
    name: "Continue to Two homes",
  });
  await waitFor(() => expect(next).toBeEnabled());
  expect(acceptInvitation).toHaveBeenNthCalledWith(1, "invite");
  expect(acceptInvitation).toHaveBeenNthCalledWith(2, "invite");
  expect(selectGroup).not.toHaveBeenCalled();
  fireEvent.press(next);
  expect(
    screen.getByText(/Switch from My workspace to Two homes/),
  ).toBeVisible();
  fireEvent.press(screen.getByRole("button", { name: "Open selected family" }));
  await waitFor(() =>
    expect(screen.getByRole("button", { name: "Families" })).toBeEnabled(),
  );
  expect(selectGroup).toHaveBeenCalledWith("family");
  client.clear();
});

test("an unavailable invitation keeps the recipient in the current context", async () => {
  const selectGroup = jest.fn();
  jest.mocked(useAccount).mockReturnValue({
    user: { id: "recipient", email: "recipient@example.test" },
    group: { id: "private", name: "My workspace", ownerId: "recipient" },
    selectGroup,
    signOut: jest.fn(),
  });
  jest.mocked(listInvitations).mockResolvedValue([
    {
      id: "expired",
      groupId: "family",
      groupName: "Two homes",
      email: "recipient@example.test",
      expiresAt: "2026-12-12T00:00:00Z",
      status: "pending",
    },
  ]);
  jest
    .mocked(acceptInvitation)
    .mockRejectedValue(
      new APIError("Invitation is no longer available.", 404, "not_found"),
    );
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  render(
    <QueryClientProvider client={client}>
      <GroupsScreen />
    </QueryClientProvider>,
  );
  fireEvent.press(
    await screen.findByRole("button", {
      name: "Review invitation to Two homes",
    }),
  );
  fireEvent.press(
    screen.getByRole("button", { name: "Accept invitation and join" }),
  );
  await screen.findByText("Invitation is no longer available.");
  await waitFor(() =>
    expect(
      screen.getByRole("button", { name: "Cancel joining" }),
    ).toBeEnabled(),
  );
  expect(selectGroup).not.toHaveBeenCalled();
  expect(
    screen.queryByRole("button", { name: "Continue to Two homes" }),
  ).toBeNull();
  client.clear();
});

test("a parent can discover a newly received invitation without leaving the screen", async () => {
  jest.mocked(useAccount).mockReturnValue({
    user: { id: "recipient", email: "recipient@example.test" },
    group: { id: "private", name: "My workspace", ownerId: "recipient" },
    selectGroup: jest.fn(),
    signOut: jest.fn(),
  });
  jest
    .mocked(listInvitations)
    .mockReset()
    .mockResolvedValueOnce([])
    .mockResolvedValue([
      {
        id: "new-invite",
        groupId: "family",
        groupName: "Two homes",
        email: "recipient@example.test",
        expiresAt: "2026-12-20T00:00:00Z",
        status: "pending",
      },
    ]);
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  render(
    <QueryClientProvider client={client}>
      <GroupsScreen />
    </QueryClientProvider>,
  );
  await screen.findByText("No pending invitations.");
  fireEvent.press(
    screen.getByRole("button", { name: "Check for invitations" }),
  );
  expect(
    await screen.findByRole("button", {
      name: "Review invitation to Two homes",
    }),
  ).toBeVisible();
  client.clear();
});

test("failed invitation refresh does not present a cached empty inbox as current", async () => {
  jest.mocked(useAccount).mockReturnValue({
    user: { id: "recipient", email: "recipient@example.test" },
    group: { id: "private", name: "My workspace", ownerId: "recipient" },
    selectGroup: jest.fn(),
    signOut: jest.fn(),
  });
  jest
    .mocked(listInvitations)
    .mockReset()
    .mockResolvedValueOnce([])
    .mockRejectedValue(new Error("Unavailable"));
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  render(
    <QueryClientProvider client={client}>
      <GroupsScreen />
    </QueryClientProvider>,
  );
  await screen.findByText("No pending invitations.");
  fireEvent.press(
    screen.getByRole("button", { name: "Check for invitations" }),
  );
  await screen.findByText(
    "Invitations could not be loaded. Check again when your connection is available.",
  );
  expect(screen.queryByText("No pending invitations.")).toBeNull();
  expect(
    screen.getByRole("button", { name: "Retry invitations" }),
  ).toBeEnabled();
  client.clear();
});

test("parent navigation creates families only and keeps existing record areas distinct", async () => {
  jest.mocked(useAccount).mockReturnValue({
    user: { id: "parent", email: "parent@example.test" },
    group: { id: "records", name: "Saved records", ownerId: "parent" },
    selectGroup: jest.fn(),
    signOut: jest.fn(),
  });
  jest
    .mocked(listGroupMembers)
    .mockResolvedValue([{ id: "parent", email: "parent@example.test" }]);
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  render(
    <QueryClientProvider client={client}>
      <GroupsScreen />
    </QueryClientProvider>,
  );
  await screen.findByText("No pending invitations.");
  expect(screen.getByRole("header", { name: "My family" })).toBeVisible();
  expect(screen.getByRole("button", { name: "My records" })).toBeVisible();
  expect(
    screen.queryByRole("button", { name: "Create a workspace" }),
  ).toBeNull();
  fireEvent.press(screen.getByRole("button", { name: "Create a family" }));
  expect(screen.queryByRole("radio", { name: "Workspace" })).toBeNull();
  expect(screen.getByLabelText("New family setup name")).toBeVisible();
  client.clear();
});

test("Families never classifies an existing record area as a family based on name or members", async () => {
  jest.mocked(useAccount).mockReturnValue({
    user: { id: "parent", email: "parent@example.test" },
    group: { id: "current", name: "Saved records", ownerId: "parent" },
    selectGroup: jest.fn(),
    signOut: jest.fn(),
  });
  jest.mocked(listGroups).mockResolvedValue([
    { id: "legacy", name: "Our family", ownerId: "parent" },
    { id: "real", name: "Two homes", ownerId: "parent", kind: "family_setup" },
  ]);
  jest.mocked(listGroupMembers).mockResolvedValue([
    { id: "parent", email: "parent@example.test" },
    { id: "other", email: "other@example.test" },
  ]);
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  render(
    <QueryClientProvider client={client}>
      <GroupsScreen />
    </QueryClientProvider>,
  );
  await screen.findByText("No pending invitations.");
  expect(listGroupMembers).not.toHaveBeenCalled();
  fireEvent.press(screen.getByRole("button", { name: "Families" }));
  expect(
    await screen.findByRole("button", { name: "Open family Two homes" }),
  ).toBeVisible();
  expect(
    screen.queryByRole("button", { name: "Open family Our family" }),
  ).toBeNull();
  fireEvent.press(
    screen.getByRole("button", { name: "Existing record areas" }),
  );
  expect(
    screen.getByRole("button", { name: "Open records Our family" }),
  ).toBeVisible();
  expect(
    screen.queryByRole("button", { name: "Remove other@example.test" }),
  ).toBeNull();
  client.clear();
});
