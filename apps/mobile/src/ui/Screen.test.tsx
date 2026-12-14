import { fireEvent, render, screen } from "@testing-library/react-native";
import { Screen, SafetyContext } from "./Screen";
jest.mock("expo-symbols", () => ({ SymbolView: "SymbolView" }));
jest.mock("@/features/auth/session", () => ({ hosted: true }));
jest.mock("@/features/notifications/NotificationBell", () => ({
  NotificationBell: () => null,
}));
jest.mock("@/features/profile/AccountMenu", () => ({
  AccountMenu: () => null,
}));
test("signed-in headers keep the title clear with safety tools in the profile menu", () => {
  render(<Screen title="Calendar">{null}</Screen>);
  expect(screen.getByRole("header", { name: "Calendar" })).toBeVisible();
  expect(screen.queryByRole("button", { name: "Need help now" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Quick exit" })).toBeNull();
});

test("local preview retains working safety controls without an account menu", () => {
  const session = jest.requireMock("@/features/auth/session");
  session.hosted = false;
  const exit = jest.fn(), help = jest.fn();
  try {
    render(
      <SafetyContext.Provider value={{ exit, help }}>
        <Screen title="Calendar">{null}</Screen>
      </SafetyContext.Provider>,
    );
    fireEvent.press(screen.getByRole("button", { name: "Need help now" }));
    fireEvent.press(screen.getByRole("button", { name: "Quick exit" }));
    expect(help).toHaveBeenCalledTimes(1);
    expect(exit).toHaveBeenCalledTimes(1);
  } finally { session.hosted = true; }
});
