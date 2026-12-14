import { fireEvent, render, screen } from "@testing-library/react-native";
import { WelcomeScreen } from "./WelcomeScreen";
test("Google is the only sign-in provider", () => {
  const login = jest.fn();
  render(<WelcomeScreen busy={false} error="" onGoogle={login} />);
  fireEvent.press(screen.getByRole("button", { name: "Continue with Google" }));
  expect(login).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole("button", { name: /Apple/ })).toBeNull();
  expect(screen.getAllByRole("button")).toHaveLength(1);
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

test("the Google sign-in action has a visible label as well as an accessible name", () => {
  render(<WelcomeScreen busy={false} error="" onGoogle={jest.fn()} />);
  expect(screen.getByText("Continue with Google")).toBeOnTheScreen();
  expect(screen.queryByText("Apple · soon")).toBeNull();
  expect(screen.queryByText("Apple")).toBeNull();
  expect(
    screen.getByRole("button", { name: "Continue with Google" }),
  ).toBeTruthy();
});
