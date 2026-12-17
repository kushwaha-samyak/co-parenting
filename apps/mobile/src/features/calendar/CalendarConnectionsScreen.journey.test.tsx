import {
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import * as WebBrowser from "expo-web-browser";
import type { components } from "@/api/openapi.gen";
import {
  completeCalendarAuthorization,
  disconnectCalendar,
  getCalendarConnection,
  getCalendarExports,
  saveCalendarPreferences,
  startCalendarAuthorization,
} from "@/api/client";
import { registerPhoneReminders } from "@/features/notifications/phoneRegistration";
import { CalendarConnectionsScreen } from "./CalendarConnectionsScreen";

jest.mock("expo-router", () => ({ router: { back: jest.fn() } }));
jest.mock("expo-web-browser", () => ({ openAuthSessionAsync: jest.fn() }));
jest.mock("@/features/auth/session", () => ({ hosted: true }));
jest.mock("@/features/auth/HostedGate", () => ({
  useAccount: () => ({
    user: { id: "user" },
    group: { id: "group", name: "Test group" },
  }),
}));
jest.mock("@/features/notifications/phoneRegistration", () => ({
  registerPhoneReminders: jest.fn(),
}));
jest.mock("@/ui/Screen", () => ({
  Screen: ({ children }: { children: React.ReactNode }) => children,
}));
jest.mock("@/api/client", () => ({
  completeCalendarAuthorization: jest.fn(),
  disconnectCalendar: jest.fn(),
  getCalendarConnection: jest.fn(),
  getCalendarExports: jest.fn(),
  saveCalendarPreferences: jest.fn(),
  startCalendarAuthorization: jest.fn(),
}));

const connection = (
  state: components["schemas"]["CalendarConnection"]["state"],
): components["schemas"]["CalendarConnection"] => ({
  available: true,
  state,
  reminderAttention: 0,
  calendar: "Google primary calendar",
  scope: "calendar.events.owned",
  preferences: {
    includeTitle: false,
    reminderMinutes: -1,
    allDayTime: "09:00",
    quietStart: "",
    quietEnd: "",
  },
});
let client: QueryClient;
function view() {
  client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  render(
    <QueryClientProvider client={client}>
      <CalendarConnectionsScreen />
    </QueryClientProvider>,
  );
}
const press = async (name: string) =>
  fireEvent.press(await screen.findByRole("button", { name }));
async function connect(result: { type: string; url?: string }) {
  jest
    .mocked(WebBrowser.openAuthSessionAsync)
    .mockResolvedValue(result as never);
  view();
  fireEvent.press(
    await screen.findByRole("checkbox", {
      name: "I understand that new group events will be copied to my Google calendar",
    }),
  );
  await press("Connect Google Calendar");
}
beforeEach(() => {
  jest
    .mocked(getCalendarConnection)
    .mockResolvedValue(connection("disconnected"));
  jest.mocked(getCalendarExports).mockResolvedValue({ items: [] });
  jest.mocked(startCalendarAuthorization).mockResolvedValue({
    url: "https://accounts.example.test/consent",
    state: "expected",
  } as never);
  jest
    .mocked(completeCalendarAuthorization)
    .mockResolvedValue(connection("connected"));
});
afterEach(() => client.clear());

test("a verified Google return completes the connection once", async () => {
  await connect({
    type: "success",
    url: "commonground://calendar-connect?state=expected&code=one-time",
  });
  await screen.findByText(/Google Calendar connected for new events/);
  expect(screen.getByText("Google Calendar is connected")).toBeTruthy();
  expect(completeCalendarAuthorization).toHaveBeenCalledTimes(1);
  expect(completeCalendarAuthorization).toHaveBeenCalledWith({
    code: "one-time",
    state: "expected",
  });
});

test.each([
  ["a different state", "commonground://calendar-connect?state=other&code=x"],
  ["another app's link", "https://evil.example/calendar-connect?state=expected&code=x"],
  ["another destination", "commonground://auth?state=expected&code=x"],
])("rejects %s without sending the code", async (_, url) => {
  await connect({ type: "success", url });
  await screen.findByText(
    "The Google connection could not be verified. Start a new connection.",
  );
  expect(completeCalendarAuthorization).not.toHaveBeenCalled();
});

test.each([
  ["denied", "commonground://calendar-connect?state=expected&error=access_denied"],
  ["missing code", "commonground://calendar-connect?state=expected"],
])("Google permission %s is reported as not granted", async (_, url) => {
  await connect({ type: "success", url });
  await screen.findByText(
    "Google permission was not granted. You can connect again when ready.",
  );
  expect(completeCalendarAuthorization).not.toHaveBeenCalled();
});

test("closing Google's page says shared events are safe", async () => {
  await connect({ type: "cancel" });
  await screen.findByText(
    "Google permission was not completed. Your shared events remain in the app.",
  );
  expect(completeCalendarAuthorization).not.toHaveBeenCalled();
});

test("a load failure is retried", async () => {
  jest
    .mocked(getCalendarConnection)
    .mockRejectedValueOnce(new Error("offline"));
  view();
  await press("Retry calendar connection");
  await screen.findByText("Google Calendar is not connected");
});

test("disconnecting explains that existing copies remain", async () => {
  jest
    .mocked(getCalendarConnection)
    .mockResolvedValueOnce(connection("connected"));
  jest
    .mocked(disconnectCalendar)
    .mockResolvedValue(connection("disconnected"));
  view();
  await press("Manage connection");
  await press("Disconnect Google Calendar");
  await screen.findByText(
    "Google Calendar disconnected. Existing calendar copies and invitations remain.",
  );
  expect(screen.getByText("Google Calendar is not connected")).toBeTruthy();
});

test("saves the chosen reminder, quiet hours and privacy together", async () => {
  jest
    .mocked(saveCalendarPreferences)
    .mockImplementation(async (preferences) => ({
      ...connection("connected"),
      preferences,
    }));
  view();
  await press("Reminders and privacy");
  fireEvent.press(screen.getByRole("radio", { name: "1 hour before" }));
  fireEvent.press(
    screen.getByRole("checkbox", {
      name: "Include event titles in new Google calendar exports",
    }),
  );
  fireEvent.changeText(
    screen.getByLabelText("Quiet hours start (optional)"),
    "21:00",
  );
  fireEvent.changeText(
    screen.getByLabelText("Quiet hours end (optional)"),
    "07:00",
  );
  await press("Save reminder and privacy choices");
  await screen.findByText(/Choices saved for new events/);
  expect(saveCalendarPreferences).toHaveBeenCalledWith({
    includeTitle: true,
    reminderMinutes: 60,
    allDayTime: "09:00",
    quietStart: "21:00",
    quietEnd: "07:00",
  });
});

test.each([
  [undefined, /This phone is registered for discreet/],
  ["Allow Common Ground notifications in your phone settings.", /Allow Common Ground notifications/],
])("enabling phone reminders reports the real outcome (%s)", async (failure, text) => {
  if (failure)
    jest.mocked(registerPhoneReminders).mockRejectedValue(new Error(failure));
  else jest.mocked(registerPhoneReminders).mockResolvedValue(undefined);
  view();
  await press("Reminders and privacy");
  await press("Enable reminders on this phone");
  expect(await screen.findByText(text)).toBeTruthy();
  await waitFor(() => expect(registerPhoneReminders).toHaveBeenCalledWith(true));
});
