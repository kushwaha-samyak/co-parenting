import { fireEvent, render, screen } from "@testing-library/react-native";
import Support from "../../app/(tabs)/support";
import { SafetyContext } from "@/ui/SafetyContext";
jest.mock("@/features/notifications/NotificationBell", () => ({
  NotificationBell: () => null,
}));
jest.mock("@/features/profile/AccountMenu", () => ({
  AccountMenu: () => null,
}));

test("Support opens the existing safety help without initiating a call", () => {
  const help = jest.fn();
  render(
    <SafetyContext.Provider value={{ help, exit: jest.fn() }}>
      <Support />
    </SafetyContext.Provider>,
  );
  fireEvent.press(screen.getByRole("button", { name: "Open safety support" }));
  expect(help).toHaveBeenCalledTimes(1);
});
test("Support keeps message-check details optional instead of presenting a wall of text", () => {
  render(<Support />);
  expect(
    screen.queryByText(/The same checks apply to both parents/),
  ).toBeNull();
  fireEvent.press(
    screen.getByRole("button", { name: "How message checks work" }),
  );
  expect(
    screen.getByText(/The same checks apply to both parents/),
  ).toBeVisible();
  fireEvent.press(
    screen.getByRole("button", { name: "How message checks work" }),
  );
  expect(
    screen.queryByText(/The same checks apply to both parents/),
  ).toBeNull();
});
