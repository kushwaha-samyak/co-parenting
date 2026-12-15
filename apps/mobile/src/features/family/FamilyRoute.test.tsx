import { fireEvent, render, screen } from "@testing-library/react-native";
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
test("Family offers clear destinations with the current records context", () => {
  jest.mocked(useAccount).mockReturnValue({
    user: { id: "parent", email: "parent@example.test" },
    group: {
      id: "records",
      name: "Saved records",
      kind: "workspace",
      ownerId: "parent",
    },
    selectGroup: jest.fn(),
    signOut: jest.fn(),
  });
  render(<Family />);
  expect(screen.getByRole("header", { name: "Co-parenting" })).toBeVisible();
  expect(screen.getByText("Saved records")).toBeVisible();
  expect(
    screen.getByText(
      "Your personal files stay private until you choose to share them.",
    ),
  ).toBeVisible();
  for (const [name, path] of [
    ["Family & invitations", "/groups"],
    ["My photos & files", "/gallery"],
    ["Account settings", "/settings"],
  ]) {
    fireEvent.press(screen.getByRole("button", { name }));
    expect(router.push).toHaveBeenLastCalledWith(path);
  }
  expect(
    screen.queryByRole("button", { name: "Shared family files" }),
  ).toBeNull();
  expect(screen.queryByText("School")).toBeNull();
});

test("a family connection offers its shared files separately from personal files", () => {
  jest.mocked(useAccount).mockReturnValue({
    user: { id: "parent", email: "parent@example.test" },
    group: {
      id: "family",
      name: "Our family",
      kind: "family_setup",
      ownerId: "parent",
    },
    selectGroup: jest.fn(),
    signOut: jest.fn(),
  });
  render(<Family />);
  fireEvent.press(screen.getByRole("button", { name: "Shared family files" }));
  expect(router.push).toHaveBeenLastCalledWith("/family-docket");
});

test("local review reaches account settings without an authenticated file entry", () => {
  jest.mocked(useAccount).mockReturnValue(null);
  render(<Family />);
  expect(
    screen.queryByRole("button", { name: "My photos & files" }),
  ).toBeNull();
  fireEvent.press(screen.getByRole("button", { name: "Account settings" }));
  expect(router.push).toHaveBeenLastCalledWith("/settings");
});
