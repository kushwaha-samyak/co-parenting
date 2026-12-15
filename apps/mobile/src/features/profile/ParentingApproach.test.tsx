import { fireEvent, render, screen } from "@testing-library/react-native";
import { router } from "expo-router";
import * as SecureStore from "expo-secure-store";
import { useAccount } from "@/features/auth/HostedGate";
import { ParentingApproachScreen } from "./ParentingApproachScreen";
import { ParentTitlesScreen } from "./ParentTitlesScreen";
import { ProfileSettingsScreen } from "./ProfileSettingsScreen";

jest.mock("expo-secure-store", () => ({
  getItem: jest.fn(),
  setItem: jest.fn(),
}));
jest.mock("expo-router", () => ({
  router: {
    push: jest.fn(),
    back: jest.fn(),
    replace: jest.fn(),
    canGoBack: () => true,
  },
}));
jest.mock("@/features/auth/HostedGate", () => ({ useAccount: jest.fn() }));
jest.mock("@/features/notifications/NotificationBell", () => ({
  NotificationBell: () => null,
}));
jest.mock("./AccountMenu", () => ({ AccountMenu: () => null }));

const account = (id: string) => ({ user: { id }, group: { id: "g" } }) as never;
const stored = new Map<string, string>();
const isChecked = (name: string) =>
  screen.getByRole("radio", { name }).props.accessibilityState.checked;

beforeEach(() => {
  jest.clearAllMocks();
  stored.clear();
  jest.mocked(useAccount).mockReturnValue(null);
  jest
    .mocked(SecureStore.getItem)
    .mockImplementation((key) => stored.get(key) ?? null);
  jest
    .mocked(SecureStore.setItem)
    .mockImplementation((key, value) => void stored.set(key, value));
});

test("settings lead to approach and theme, with account details only when signed in", () => {
  const { rerender } = render(<ProfileSettingsScreen />);
  expect(screen.queryByRole("button", { name: "Your details" })).toBeNull();
  for (const [name, path] of [
    ["Parenting approach", "/parenting-approach"],
    ["Mum and Dad", "/parent-titles"],
    ["App theme", "/appearance"],
  ]) {
    fireEvent.press(screen.getByRole("button", { name }));
    expect(router.push).toHaveBeenLastCalledWith(path);
  }
  jest.mocked(useAccount).mockReturnValue(account("one"));
  rerender(<ProfileSettingsScreen />);
  fireEvent.press(screen.getByRole("button", { name: "Your details" }));
  expect(router.push).toHaveBeenLastCalledWith("/profile");
});

test("choosing an approach reveals the three document types and is remembered", () => {
  const first = render(<ParentingApproachScreen />);
  expect(isChecked("Co-parenting")).toBe(false);
  expect(isChecked("Parallel parenting")).toBe(false);
  expect(screen.queryByRole("button", { name: "Parenting plan" })).toBeNull();
  fireEvent.press(screen.getByRole("radio", { name: "Parallel parenting" }));
  for (const [name, kind] of [
    ["Parenting plan", "plan"],
    ["Parenting orders", "orders"],
    ["Mediation result", "mediation"],
  ]) {
    fireEvent.press(screen.getByRole("button", { name }));
    expect(router.push).toHaveBeenLastCalledWith({
      pathname: "/documents",
      params: { kind },
    });
  }
  first.unmount();
  render(<ParentingApproachScreen />);
  expect(isChecked("Parallel parenting")).toBe(true);
});

test("another account on the same device never sees the choice", () => {
  jest.mocked(useAccount).mockReturnValue(account("one"));
  const { rerender } = render(<ParentingApproachScreen />);
  fireEvent.press(screen.getByRole("radio", { name: "Co-parenting" }));
  jest.mocked(useAccount).mockReturnValue(account("two"));
  rerender(<ParentingApproachScreen />);
  expect(isChecked("Co-parenting")).toBe(false);
});

test("says so when the choice cannot be saved", () => {
  jest.mocked(SecureStore.setItem).mockImplementation(() => {
    throw new Error("unavailable");
  });
  render(<ParentingApproachScreen />);
  fireEvent.press(screen.getByRole("radio", { name: "Co-parenting" }));
  expect(isChecked("Co-parenting")).toBe(true);
  expect(screen.getByText(/couldn’t save your choice/)).toBeTruthy();
});

test("Mum and Dad are never preselected, and the choice is remembered", () => {
  const first = render(<ParentTitlesScreen />);
  for (const radio of screen.getAllByRole("radio"))
    expect(radio.props.accessibilityState.checked).toBe(false);
  fireEvent.press(screen.getAllByRole("radio", { name: "Dad" })[0]);
  fireEvent.press(screen.getAllByRole("radio", { name: "Mum" })[1]);
  first.unmount();
  render(<ParentTitlesScreen />);
  const checked = (name: string) =>
    screen
      .getAllByRole("radio", { name })
      .map((radio) => radio.props.accessibilityState.checked);
  expect(checked("Dad")).toEqual([true, false]);
  expect(checked("Mum")).toEqual([false, true]);
});
