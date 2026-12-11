import { render, screen } from "@testing-library/react-native";
import { Text } from "react-native";
import { HostedGate } from "./HostedGate";
import { loadSession } from "./session";
import { currentSession } from "@/api/client";

jest.mock("expo-web-browser", () => ({ maybeCompleteAuthSession: jest.fn() }));
jest.mock("./session", () => ({ hosted: false, loadSession: jest.fn() }));
jest.mock("@/api/client", () => ({ currentSession: jest.fn() }));

test("auth off opens the local prototype without loading a stored account or calling hosted identity", () => {
 render(<HostedGate><Text>Local prototype</Text></HostedGate>);
 expect(screen.getByText("Local prototype")).toBeTruthy();
 expect(loadSession).not.toHaveBeenCalled();
 expect(currentSession).not.toHaveBeenCalled();
});
