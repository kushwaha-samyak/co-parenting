import { fireEvent, render, screen } from "@testing-library/react-native";
import { Text } from "react-native";
import { HostedGate } from "./HostedGate";
import { Screen } from "@/ui/Screen";
import { loadSession } from "./session";
import { currentSession } from "@/api/client";

jest.mock("@/features/notifications/phoneRegistration", () => ({
  unregisterPhoneReminders: async () => {},
}));
jest.mock("expo-symbols", () => ({ SymbolView: "SymbolView" }));
jest.mock("expo-web-browser", () => ({ maybeCompleteAuthSession: jest.fn() }));
jest.mock("./session", () => ({ hosted: false, loadSession: jest.fn() }));
jest.mock("@/api/client", () => ({ currentSession: jest.fn() }));

test("auth off opens the local prototype without loading a stored account or calling hosted identity", () => {
  render(
    <HostedGate>
      <Screen title="Today">
        <Text>Local prototype</Text>
      </Screen>
    </HostedGate>,
  );
  fireEvent.press(screen.getByRole("button", { name: "Open account menu" }));
  expect(screen.getByText("No account is signed in.")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Sign out" })).toBeNull();
  expect(screen.getByText("Local prototype")).toBeTruthy();
  expect(loadSession).not.toHaveBeenCalled();
  expect(currentSession).not.toHaveBeenCalled();
});
