import { fireEvent, render, screen } from "@testing-library/react-native";
import { router } from "expo-router";
import { SetupReview } from "./SetupReview";

jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
jest.mock("expo-router", () => ({ router: { back: jest.fn() } }));
jest.mock("@/features/auth/session", () => ({ hosted: false }));
jest.mock("@/features/auth/HostedGate", () => ({ useAccount: () => null }));
jest.mock("@/features/notifications/NotificationBell", () => ({
  NotificationBell: () => null,
}));
jest.mock("@/features/profile/AccountMenu", () => ({
  AccountMenu: () => null,
}));
jest.mock("./SetupGate", () => ({ SetupGate: () => null }));

it("gives a signed-out adult a titled page with a way back", () => {
  render(<SetupReview />);
  expect(
    screen.getByRole("header", { name: "Location and policies" }),
  ).toBeTruthy();
  expect(
    screen.getByText("Sign in to view location and policies."),
  ).toBeTruthy();
  fireEvent.press(screen.getByRole("button", { name: "Go back" }));
  expect(router.back).toHaveBeenCalled();
});
