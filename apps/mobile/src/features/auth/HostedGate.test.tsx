import { render, screen, waitFor } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Text } from "react-native";
import { currentSession } from "@/api/client";
import { HostedGate } from "./HostedGate";

jest.mock("expo-web-browser", () => ({ maybeCompleteAuthSession: jest.fn() }));
jest.mock("./session", () => ({
  hosted: true,
  authConfigured: true,
  clientId: "pilot",
  discovery: {},
  hasSession: () => true,
  getAccountVersion: () => 0,
  getActiveGroup: () => "",
  selectGroup: jest.fn(),
  subscribe: () => () => {},
  loadSession: jest.fn().mockResolvedValue(undefined),
  saveSession: jest.fn(),
  signOut: jest.fn(),
}));
jest.mock("@/api/client", () => ({ currentSession: jest.fn() }));

function view() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  render(
    <QueryClientProvider client={client}>
      <HostedGate>
        <Text>Private family screen</Text>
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
test("renders protected content and the server-derived parent after verification", async () => {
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
  const client = view();
  await waitFor(() =>
    expect(screen.getByText("Private family screen")).toBeTruthy(),
  );
  expect(
    screen.getByText(
      "Development · signed in as jordan@example.invalid · Jordan workspace",
    ),
  ).toBeTruthy();
  client.clear();
});
