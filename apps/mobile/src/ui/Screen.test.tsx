import { render, screen } from "@testing-library/react-native";
import { Screen } from "./Screen";
jest.mock("expo-symbols", () => ({ SymbolView: "SymbolView" }));
jest.mock("@/features/auth/session", () => ({ hosted: true }));
jest.mock("@/features/notifications/NotificationBell", () => ({
  NotificationBell: () => null,
}));
jest.mock("@/features/profile/AccountMenu", () => ({
  AccountMenu: () => null,
}));
test("signed-in headers keep the title clear with safety tools in the account menu", () => {
  render(<Screen title="Calendar">{null}</Screen>);
  expect(screen.getByRole("header", { name: "Calendar" })).toBeVisible();
  expect(screen.queryByRole("button", { name: "Need help now" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Quick exit" })).toBeNull();
});

test("local preview headers leave safety tools to the account menu too", () => {
  const session = jest.requireMock("@/features/auth/session");
  session.hosted = false;
  try {
    render(<Screen title="Today">{null}</Screen>);
    expect(screen.getByRole("header", { name: "Today" })).toBeVisible();
    expect(screen.queryByRole("button", { name: "Need help now" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Quick exit" })).toBeNull();
  } finally {
    session.hosted = true;
  }
});
