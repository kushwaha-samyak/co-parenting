import { fireEvent, render, screen } from "@testing-library/react-native";
import { router } from "expo-router";
import { useAccount } from "@/features/auth/HostedGate";
import Settings from "../../app/settings";

jest.mock("expo-symbols", () => ({ SymbolView: "SymbolView" }));
jest.mock("expo-router", () => ({
  router: { push: jest.fn(), back: jest.fn(), canGoBack: () => true },
}));
jest.mock("@/features/auth/HostedGate", () => ({ useAccount: jest.fn() }));
jest.mock("@/features/notifications/NotificationBell", () => ({
  NotificationBell: () => null,
}));
jest.mock("./AccountMenu", () => ({ AccountMenu: () => null }));
jest.mock("./parentingApproach", () => ({
  approaches: {},
  useParentingApproach: () => ({ approach: null }),
}));

test("signed-in adults reach location and policies from Account settings", () => {
  jest.mocked(useAccount).mockReturnValue({
    user: { id: "parent", email: "parent@example.test" },
    group: { id: "records", name: "Records", ownerId: "parent" },
    selectGroup: jest.fn(),
    signOut: jest.fn(),
  });
  render(<Settings />);
  expect(screen.getByRole("header", { name: "Account settings" })).toBeTruthy();
  fireEvent.press(screen.getByRole("button", { name: "Location and policies" }));
  expect(router.push).toHaveBeenLastCalledWith("/setup");
});

test("the local preview leaves out settings that need an account", () => {
  jest.mocked(useAccount).mockReturnValue(null);
  render(<Settings />);
  expect(screen.getByRole("button", { name: "App theme" })).toBeTruthy();
  for (const name of ["Your details", "Location and policies"])
    expect(screen.queryByRole("button", { name })).toBeNull();
});
