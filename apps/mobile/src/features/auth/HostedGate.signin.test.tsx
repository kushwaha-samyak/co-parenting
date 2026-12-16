import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Text } from "react-native";
import * as AuthSession from "expo-auth-session";
import { currentSession } from "@/api/client";
import { HostedGate } from "./HostedGate";
import { hasSession, loadSession, saveSession, selectGroup } from "./session";

let mockPrompt = jest.fn();
let mockVerifier: string | undefined = "verifier";
let mockListeners: (() => void)[] = [];
jest.mock("expo-web-browser", () => ({ maybeCompleteAuthSession: jest.fn() }));
jest.mock("expo-auth-session", () => ({
  ResponseType: { Code: "code" },
  makeRedirectUri: () => "commonground://auth",
  exchangeCodeAsync: jest.fn(),
  AuthRequest: class {
    codeVerifier = mockVerifier;
    promptAsync = mockPrompt;
  },
}));
jest.mock("@/features/notifications/phoneRegistration", () => ({
  unregisterPhoneReminders: async () => {},
}));
jest.mock("@/features/onboarding/SetupGate", () => ({
  SetupGate: ({ children }: { children: React.ReactNode }) => children,
}));
jest.mock("@/features/onboarding/PolicyText", () => ({
  PolicyLinks: () => null,
}));
jest.mock("./session", () => ({
  hosted: true,
  authConfigured: true,
  clientId: "pilot",
  discovery: {},
  hasSession: jest.fn(),
  getAccountVersion: () => 0,
  getActiveGroup: () => "",
  getAccessToken: jest.fn().mockResolvedValue("token"),
  selectGroup: jest.fn(),
  subscribe: (listener: () => void) => {
    mockListeners.push(listener);
    return () => {};
  },
  loadSession: jest.fn(),
  saveSession: jest.fn(),
  signOut: jest.fn(),
  clearSession: jest.fn(),
  waitForTokens: (value: unknown) => value,
}));
jest.mock("@/api/client", () => ({ currentSession: jest.fn() }));

let client: QueryClient;
function view() {
  client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  render(
    <QueryClientProvider client={client}>
      <HostedGate>
        <Text>Private family screen</Text>
      </HostedGate>
    </QueryClientProvider>,
  );
}
const tokens = {
  accessToken: "access",
  refreshToken: "refresh",
  issuedAt: 1000,
  expiresIn: 600,
};
const google = async () =>
  fireEvent.press(
    await screen.findByRole("button", { name: "Continue with Google" }),
  );
beforeEach(() => {
  mockPrompt = jest
    .fn()
    .mockResolvedValue({ type: "success", params: { code: "one-time" } });
  mockVerifier = "verifier";
  mockListeners = [];
  jest.mocked(hasSession).mockReturnValue(false);
  jest.mocked(loadSession).mockResolvedValue(undefined);
  jest.mocked(AuthSession.exchangeCodeAsync).mockResolvedValue(tokens as never);
  jest.mocked(saveSession).mockImplementation(async () => {
    jest.mocked(hasSession).mockReturnValue(true);
    act(() => mockListeners.forEach((listener) => listener()));
  });
  jest.mocked(currentSession).mockResolvedValue({
    parent: "alex",
    user: { id: "me", email: "me@example.test" },
    group: { id: "home", name: "Home", ownerId: "me" },
  });
});
afterEach(() => client.clear());

test("a completed Google sign-in stores its tokens and opens the family after verification", async () => {
  view();
  await google();
  await screen.findByText("Private family screen");
  expect(AuthSession.exchangeCodeAsync).toHaveBeenCalledWith(
    expect.objectContaining({
      code: "one-time",
      extraParams: { code_verifier: "verifier" },
    }),
    expect.anything(),
  );
  expect(saveSession).toHaveBeenCalledWith(
    { accessToken: "access", refreshToken: "refresh", expiresAt: 1600000 },
    true,
  );
});

test.each(["cancel", "dismiss"])(
  "closing Google's page (%s) is not an error",
  async (type) => {
    mockPrompt.mockResolvedValue({ type });
    view();
    await google();
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Continue with Google" }),
      ).toBeEnabled(),
    );
    expect(screen.queryByText(/did not complete|failed/)).toBeNull();
    expect(saveSession).not.toHaveBeenCalled();
  },
);

test("a provider error asks the parent to try again", async () => {
  mockPrompt.mockResolvedValue({ type: "error" });
  view();
  await google();
  await screen.findByText("Sign-in did not complete. Try again.");
  expect(saveSession).not.toHaveBeenCalled();
});

test.each([
  ["no verifier", () => (mockVerifier = undefined)],
  [
    "no refresh token",
    () =>
      jest
        .mocked(AuthSession.exchangeCodeAsync)
        .mockResolvedValue({ ...tokens, refreshToken: undefined } as never),
  ],
  [
    "a failed exchange",
    () =>
      jest
        .mocked(AuthSession.exchangeCodeAsync)
        .mockRejectedValue(new Error("provider detail")),
  ],
])("%s never signs in or shows provider details", async (_, arrange) => {
  arrange();
  view();
  await google();
  await screen.findByText(
    "Google sign-in failed. Check your connection and try again.",
  );
  expect(screen.queryByText(/provider detail/)).toBeNull();
  expect(saveSession).not.toHaveBeenCalled();
  expect(screen.queryByText("Private family screen")).toBeNull();
});

test("unreadable stored sign-in falls back to signing in again", async () => {
  jest.mocked(loadSession).mockRejectedValue(new Error("keychain"));
  view();
  await screen.findByText(
    "Stored sign-in could not be read. Try signing in again.",
  );
  expect(currentSession).not.toHaveBeenCalled();
});

test("a session check that fails can be retried without signing in again", async () => {
  jest.mocked(hasSession).mockReturnValue(true);
  jest.mocked(currentSession).mockRejectedValueOnce(new Error("offline"));
  view();
  fireEvent.press(
    await screen.findByRole("button", { name: "Retry session check" }),
  );
  await screen.findByText("Private family screen");
  expect(mockPrompt).not.toHaveBeenCalled();
});

test("a parent locked out of a family can return to their own records area", async () => {
  jest.mocked(hasSession).mockReturnValue(true);
  jest.mocked(currentSession).mockRejectedValue(new Error("revoked"));
  view();
  fireEvent.press(
    await screen.findByRole("button", { name: "Return to my records area" }),
  );
  expect(selectGroup).toHaveBeenCalledWith("");
});
