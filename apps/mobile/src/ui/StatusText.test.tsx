import { render, screen } from "@testing-library/react-native";
import { AccessibilityInfo, Platform } from "react-native";
import { StatusText } from "./StatusText";

const original = Platform.OS;
let announce: jest.SpyInstance;
beforeEach(() => {
  announce = jest
    .spyOn(AccessibilityInfo, "announceForAccessibility")
    .mockImplementation(() => {});
});
afterEach(() => {
  Platform.OS = original;
  jest.restoreAllMocks();
});

test("iPhone announces each new status once, like an Android live region", () => {
  Platform.OS = "ios";
  const count = 2;
  const view = render(<StatusText>{count} events synced</StatusText>);
  expect(announce.mock.calls).toEqual([["2 events synced"]]);
  view.rerender(<StatusText>{count} events synced</StatusText>);
  expect(announce).toHaveBeenCalledTimes(1);
  view.rerender(<StatusText>Message sent</StatusText>);
  expect(announce).toHaveBeenLastCalledWith("Message sent");
});

test("Android keeps its built-in live region without a second announcement", () => {
  Platform.OS = "android";
  render(<StatusText>Message sent</StatusText>);
  expect(screen.getByText("Message sent").props.accessibilityLiveRegion).toBe(
    "polite",
  );
  expect(announce).not.toHaveBeenCalled();
});
