import { fireEvent, render, screen } from "@testing-library/react-native";
import * as SecureStore from "expo-secure-store";
import { themeIds, themes, ThemeProvider } from "@/ui/theme";
import { AppearanceScreen } from "./AppearanceScreen";

jest.mock("expo-secure-store", () => ({
  getItem: jest.fn(),
  setItem: jest.fn(),
}));
jest.mock("expo-router", () => ({
  router: { canGoBack: () => true, back: jest.fn(), replace: jest.fn() },
}));
const getItem = jest.mocked(SecureStore.getItem);
const setItem = jest.mocked(SecureStore.setItem);
const view = () =>
  render(
    <ThemeProvider>
      <AppearanceScreen />
    </ThemeProvider>,
  );
const checked = (name: string) =>
  screen.getByRole("radio", { name }).props.accessibilityState.checked;

beforeEach(() => {
  getItem.mockReset().mockReturnValue(null);
  setItem.mockReset();
});

test("a chosen theme applies and is restored on the next launch", () => {
  const first = view();
  expect(checked("Clear blue")).toBe(true);
  fireEvent.press(screen.getByRole("radio", { name: "Warm plum" }));
  expect(checked("Warm plum")).toBe(true);
  expect(checked("Clear blue")).toBe(false);
  const [key, value] = setItem.mock.calls[0];
  first.unmount();
  getItem.mockImplementation((name) => (name === key ? value : null));
  view();
  expect(checked("Warm plum")).toBe(true);
});

test("an unknown or unreadable saved theme falls back to the default", () => {
  getItem.mockReturnValue("retired-theme");
  view().unmount();
  getItem.mockImplementation(() => {
    throw new Error("unavailable");
  });
  view();
  expect(checked("Clear blue")).toBe(true);
});

test("says so when the choice cannot be remembered", () => {
  setItem.mockImplementation(() => {
    throw new Error("unavailable");
  });
  view();
  fireEvent.press(screen.getByRole("radio", { name: "Calm green" }));
  expect(checked("Calm green")).toBe(true);
  expect(screen.getByText(/couldn’t save it/)).toBeTruthy();
});

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5]
    .map((at) => parseInt(hex.slice(at, at + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a: string, b: string) {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
}
test.each(themeIds)("%s keeps text readable", (id) => {
  const c = themes[id].colors;
  for (const [text, surface] of [
    ["#FFFFFF", c.forest],
    [c.forest, "#FFFFFF"],
    [c.forest, c.paper],
    [c.forest, c["forest-soft"]],
    [c.ink, c.paper],
    [c.muted, c.paper],
    [c.muted, c["forest-soft"]],
    [c["care-ink"], c.care],
  ])
    expect(contrast(text, surface)).toBeGreaterThanOrEqual(4.5);
});
