import { Linking } from "react-native";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { SafetyContext } from "@/ui/SafetyContext";
import Contact from "../../app/contact";
import About from "../../app/about";

jest.mock("expo-symbols", () => ({ SymbolView: "SymbolView" }));
jest.mock("expo-router", () => ({
  router: { back: jest.fn(), replace: jest.fn(), canGoBack: () => true },
}));
jest.mock("expo-constants", () => ({
  __esModule: true,
  default: { expoConfig: { version: "9.8.7" } },
}));
jest.mock("@/features/auth/session", () => ({ hosted: true }));
jest.mock("@/features/auth/runtime", () => ({
  connection: { baseURL: "https://api.example.test", authRequired: true },
}));
jest.mock("@/features/notifications/NotificationBell", () => ({
  NotificationBell: () => null,
}));
jest.mock("@/features/profile/AccountMenu", () => ({
  AccountMenu: () => null,
}));
const session = jest.requireMock("@/features/auth/session");
const email = "samyak.rout@gmail.com";

let openURL: jest.SpyInstance;
beforeEach(() => {
  session.hosted = true;
  openURL = jest.spyOn(Linking, "openURL").mockResolvedValue(true);
});
afterEach(() => openURL.mockRestore());

test("Contact us starts an email only when asked and sends nothing else", () => {
  render(<Contact />);
  expect(screen.getByText(email)).toBeVisible();
  expect(openURL).not.toHaveBeenCalled();
  fireEvent.press(screen.getByRole("button", { name: "Email us" }));
  expect(openURL).toHaveBeenCalledWith(`mailto:${email}`);
});

test("Contact us keeps the address usable when no email app opens", async () => {
  openURL.mockRejectedValue(new Error("no handler"));
  render(<Contact />);
  fireEvent.press(screen.getByRole("button", { name: "Email us" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(
    /No email app opened/,
  );
  expect(screen.getByText(email)).toBeVisible();
});

test("Contact us sends urgent needs to safety support", () => {
  const help = jest.fn();
  render(
    <SafetyContext.Provider value={{ help, exit: jest.fn() }}>
      <Contact />
    </SafetyContext.Provider>,
  );
  fireEvent.press(screen.getByRole("button", { name: "Open safety support" }));
  expect(help).toHaveBeenCalledTimes(1);
});

test("About shows the installed version and opens the published notices", () => {
  render(<About />);
  expect(screen.getByText("Version 9.8.7")).toBeVisible();
  fireEvent.press(screen.getByRole("button", { name: "Read Privacy Notice" }));
  expect(openURL).toHaveBeenLastCalledWith("https://api.example.test/privacy");
  fireEvent.press(screen.getByRole("button", { name: "Read Terms of Use" }));
  expect(openURL).toHaveBeenLastCalledWith("https://api.example.test/terms");
});

test("About leaves out notices the local preview does not serve", () => {
  session.hosted = false;
  render(<About />);
  expect(screen.getByText("Version 9.8.7")).toBeVisible();
  expect(
    screen.queryByRole("button", { name: "Read Privacy Notice" }),
  ).toBeNull();
});
