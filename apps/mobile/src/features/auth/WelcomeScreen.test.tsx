import { fireEvent, render, screen } from "@testing-library/react-native";
import { WelcomeScreen } from "./WelcomeScreen";
jest.mock("expo-symbols", () => ({ SymbolView: "SymbolView" }));
test("Google icon starts sign-in and Apple is visibly unavailable", () => {
  const login = jest.fn();
  render(<WelcomeScreen busy={false} error="" onGoogle={login} />);
  fireEvent.press(screen.getByRole("button", { name: "Continue with Google" }));
  expect(login).toHaveBeenCalledTimes(1);
  expect(
    screen.getByRole("button", { name: "Continue with Apple, coming soon" }),
  ).toBeDisabled();
  expect(screen.getByText("Sign in or create an account")).toBeTruthy();
});
test("pending sign-in prevents duplicate requests and exposes errors", () => {
  const login = jest.fn();
  render(<WelcomeScreen busy error="Try again" onGoogle={login} />);
  expect(
    screen.getByRole("button", { name: "Continue with Google" }),
  ).toBeDisabled();
  expect(screen.getByText("Try again")).toBeTruthy();
  expect(screen.getByLabelText("Signing in with Google")).toBeTruthy();
});
