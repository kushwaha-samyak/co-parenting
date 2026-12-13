import {
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Text } from "react-native";
import {
  currentSession,
  getOnboarding,
  getPolicyAcceptance,
  getLocationOptions,
} from "@/api/client";
import { HostedGate } from "./HostedGate";
import { Screen } from "@/ui/Screen";
import { router } from "expo-router";
import { clearSession, hasSession, signOut } from "./session";

jest.mock("expo-router", () => ({ router: { push: jest.fn() } }));
jest.mock("expo-symbols", () => ({ SymbolView: "SymbolView" }));

jest.mock("expo-web-browser", () => ({ maybeCompleteAuthSession: jest.fn() }));
jest.mock("./session", () => ({
  hosted: true,
  authConfigured: true,
  clientId: "pilot",
  discovery: {},
  hasSession: jest.fn(() => true),
  getAccountVersion: () => 0,
  getActiveGroup: () => "",
  selectGroup: jest.fn(),
  subscribe: () => () => {},
  loadSession: jest.fn().mockResolvedValue(undefined),
  saveSession: jest.fn(),
  signOut: jest.fn().mockResolvedValue(undefined),
  clearSession: jest.fn().mockResolvedValue(undefined),
}));
jest.mock("@/api/client", () => ({
  currentSession: jest.fn(),
  getOnboarding: jest.fn(),
  getPolicyAcceptance: jest.fn(),
  getLocationOptions: jest.fn(),
}));

beforeEach(() => {
  jest.mocked(hasSession).mockReturnValue(true);
  jest
    .mocked(getOnboarding)
    .mockResolvedValue({
      setupRequired: false,
      residence: {
        location: { countryCode: "AU", subdivision: "AU-VIC" },
        revision: 1,
      },
      ownCareDeclaration: {
        location: { countryCode: "AU", subdivision: "AU-VIC" },
        revision: 1,
      },
      careContext: {
        membershipId: "instance",
        status: "review_required",
        authorityVerified: false,
        guidanceAvailable: false,
        reviewRequired: true,
      },
    });
  jest
    .mocked(getPolicyAcceptance)
    .mockResolvedValue({
      acceptedAt: "2026-12-13T00:00:00Z",
      policy: {
        version: "test",
        contentHash: "a".repeat(64),
        privacy: { title: "Privacy", sections: [] },
        terms: { title: "Terms", sections: [] },
      },
    });
  jest
    .mocked(getLocationOptions)
    .mockResolvedValue({
      version: "2026-12-13.1",
      countries: [],
      australianSubdivisions: [],
      foreignSubdivisionMode: "self_declared",
    });
});

function view() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  render(
    <QueryClientProvider client={client}>
      <HostedGate>
        <Screen title="Today">
          <Text>Private family screen</Text>
        </Screen>
      </HostedGate>
    </QueryClientProvider>,
  );
  return client;
}

test("does not render family content until the server verifies the session", async () => {
  jest.mocked(currentSession).mockRejectedValue(new Error("unauthorized"));
  const client = view();
  expect(screen.queryByText("Private family screen")).toBeNull();
  await screen.findByText(
    "Your session could not be verified. Check your connection and retry.",
  );
  expect(screen.queryByText("Private family screen")).toBeNull();
  client.clear();
});
test("keeps verified account details behind the menu and preserves account actions", async () => {
  jest.mocked(currentSession).mockResolvedValue({
    parent: "jordan",
    user: { id: "user-jordan", email: "jordan@example.invalid" },
    group: {
      id: "private-jordan",
      name: "Jordan workspace",
      ownerId: "user-jordan",
    },
  });
  const client = view();
  await waitFor(() =>
    expect(screen.getByText("Private family screen")).toBeTruthy(),
  );
  expect(screen.queryByText("jordan@example.invalid")).toBeNull();
  expect(screen.queryByRole("button", { name: "Sign out" })).toBeNull();
  fireEvent.press(screen.getByRole("button", { name: "Open account menu" }));
  expect(screen.getByText("jordan@example.invalid")).toBeTruthy();
  expect(screen.getByText("Jordan workspace")).toBeTruthy();
  fireEvent.press(screen.getByRole("button", { name: "Your profile" }));
  expect(router.push).toHaveBeenCalledWith("/profile");
  expect(screen.queryByText("jordan@example.invalid")).toBeNull();
  fireEvent.press(screen.getByRole("button", { name: "Open account menu" }));
  fireEvent.press(screen.getByRole("button", { name: "Family & workspaces" }));
  expect(router.push).toHaveBeenCalledWith("/groups");
  fireEvent.press(screen.getByRole("button", { name: "Open account menu" }));
  fireEvent.press(screen.getByRole("button", { name: "Dismiss account menu" }));
  expect(screen.queryByText("jordan@example.invalid")).toBeNull();
  fireEvent.press(screen.getByRole("button", { name: "Open account menu" }));
  fireEvent.press(screen.getByRole("button", { name: "Close account menu" }));
  expect(screen.queryByText("jordan@example.invalid")).toBeNull();
  fireEvent.press(screen.getByRole("button", { name: "Open account menu" }));
  fireEvent.press(screen.getByRole("button", { name: "Sign out" }));
  await waitFor(() => expect(signOut).toHaveBeenCalledTimes(1));
  client.clear();
});

test("failed sign-out offers saved-credential removal without claiming remote revocation", async () => {
  jest.mocked(currentSession).mockResolvedValue({
    parent: "jordan",
    user: { id: "user-jordan", email: "jordan@example.invalid" },
    group: {
      id: "private-jordan",
      name: "Jordan workspace",
      ownerId: "user-jordan",
    },
  });
  jest.mocked(signOut).mockImplementationOnce(async () => {
    jest.mocked(hasSession).mockReturnValue(false);
    throw new Error("Secure storage unavailable");
  });
  const client = view();
  await screen.findByText("Private family screen");
  fireEvent.press(screen.getByRole("button", { name: "Open account menu" }));
  fireEvent.press(screen.getByRole("button", { name: "Sign out" }));
  await screen.findByText(
    "Sign-out could not be fully confirmed. Remove saved sign-in to finish on this device.",
  );
  expect(screen.queryByText("Private family screen")).toBeNull();
  jest
    .mocked(clearSession)
    .mockRejectedValueOnce(new Error("Storage still unavailable"));
  fireEvent.press(screen.getByRole("button", { name: "Remove saved sign-in" }));
  await screen.findByText(
    "Saved sign-in could not be removed. Retry before closing the app.",
  );
  expect(screen.queryByText("Private family screen")).toBeNull();
  fireEvent.press(screen.getByRole("button", { name: "Remove saved sign-in" }));
  await screen.findByText(
    "Saved sign-in removed from this device. Remote session revocation was not confirmed.",
  );
  expect(clearSession).toHaveBeenCalledTimes(2);
  expect(
    screen.queryByRole("button", { name: "Remove saved sign-in" }),
  ).toBeNull();
  expect(screen.queryByText("Private family screen")).toBeNull();
  client.clear();
});

test("verified sign-in cannot bypass required policy setup", async () => {
  jest
    .mocked(currentSession)
    .mockResolvedValue({
      parent: "jordan",
      user: { id: "user-jordan", email: "jordan@example.invalid" },
      group: {
        id: "private-jordan",
        name: "Jordan workspace",
        ownerId: "user-jordan",
      },
    });
  jest
    .mocked(getPolicyAcceptance)
    .mockResolvedValue({
      acceptedAt: null,
      policy: {
        version: "test",
        contentHash: "a".repeat(64),
        privacy: { title: "Privacy", sections: [] },
        terms: { title: "Terms", sections: [] },
      },
    });
  const client = view();
  await screen.findByText("Privacy and your agreement");
  expect(screen.queryByText("Private family screen")).toBeNull();
  client.clear();
});
