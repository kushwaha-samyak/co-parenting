import { act, render, screen } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { CalendarConnectionsScreen } from "./CalendarConnectionsScreen";
import { getCalendarConnection, getCalendarExports } from "@/api/client";
jest.mock("expo-router", () => ({ router: { back: jest.fn() } }));
jest.mock("expo-web-browser", () => ({ openAuthSessionAsync: jest.fn() }));
jest.mock("@/features/auth/session", () => ({ hosted: true }));
jest.mock("@/features/auth/HostedGate", () => ({
  useAccount: () => ({
    user: { id: "synthetic-user" },
    group: { id: "synthetic-group", name: "Test group" },
  }),
}));
jest.mock("@/features/notifications/phoneRegistration", () => ({
  registerPhoneReminders: jest.fn(),
}));
jest.mock("@/ui/Screen", () => ({
  Screen: ({ children }: { children: React.ReactNode }) => children,
}));
jest.mock("@/api/client", () => ({
  getCalendarConnection: jest.fn(),
  getCalendarExports: jest.fn(),
}));

test("pending Google export updates to acknowledged without manual refresh", async () => {
  jest.useFakeTimers();
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  jest.mocked(getCalendarConnection).mockResolvedValue({
    available: true,
    state: "connected",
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
  jest
    .mocked(getCalendarExports)
    .mockResolvedValueOnce({
      items: [{ eventId: "synthetic-event", state: "pending" }],
    })
    .mockResolvedValue({
      items: [{ eventId: "synthetic-event", state: "done" }],
    });
  const view = render(
    <QueryClientProvider client={client}>
      <CalendarConnectionsScreen />
    </QueryClientProvider>,
  );
  try {
    await screen.findByText("1 event syncing to Google Calendar");
    await act(async () => {
      await jest.advanceTimersByTimeAsync(5000);
    });
    expect(
      await screen.findByText("1 event synced to Google Calendar"),
    ).toBeOnTheScreen();
    expect(screen.queryByText("1 event syncing to Google Calendar")).toBeNull();
    expect(getCalendarExports).toHaveBeenCalledTimes(2);
    await act(async () => {
      await jest.advanceTimersByTimeAsync(15000);
    });
    expect(getCalendarExports).toHaveBeenCalledTimes(2);
  } finally {
    view.unmount();
    client.clear();
    jest.useRealTimers();
  }
});
