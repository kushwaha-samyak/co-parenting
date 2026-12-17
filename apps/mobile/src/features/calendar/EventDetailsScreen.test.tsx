import {
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import type { components } from "@/api/openapi.gen";
import {
  decideEventInvitation,
  getCalendarExports,
  listEventInvitations,
  listEvents,
  listGroupMembers,
} from "@/api/client";
import { EventDetailsScreen } from "./EventDetailsScreen";

type Event = components["schemas"]["CalendarEvent"];
jest.mock("expo-crypto", () => ({ randomUUID: () => "decision" }));
jest.mock("expo-router", () => ({
  router: {
    back: jest.fn(),
    push: jest.fn(),
    replace: jest.fn(),
    canGoBack: jest.fn(),
  },
  useLocalSearchParams: jest.fn(),
}));
jest.mock("@/features/auth/session", () => ({ hosted: true }));
jest.mock("@/features/auth/HostedGate", () => ({
  useAccount: () => ({
    user: { id: "me", email: "me@example.test" },
    group: { id: "family", name: "Home", ownerId: "me" },
  }),
}));
jest.mock("@/features/notifications/NotificationBell", () => ({
  NotificationBell: () => null,
}));
jest.mock("@/features/profile/AccountMenu", () => ({
  AccountMenu: () => null,
}));
jest.mock("./EventAttachments", () => ({ EventAttachments: () => null }));
jest.mock("@/api/client", () => ({
  decideEventInvitation: jest.fn(),
  getCalendarExports: jest.fn(),
  listEventInvitations: jest.fn(),
  listEvents: jest.fn(),
  listGroupMembers: jest.fn(),
}));

const details: Event["details"] = {
  kind: "Activities",
  title: "Swimming lesson",
  date: "2026-12-18",
  endDate: "2026-12-18",
  time: "16:00",
  durationMinutes: 45,
  timezone: "Australia/Melbourne",
  participant: "jordan",
  notes: "Bring goggles.",
  destination: "",
  travelScope: "",
  itineraryShared: false,
  confirmed: false,
  checkedDocumentId: "",
};
const event: Event = {
  id: "swim",
  createdBy: "other",
  createdAt: "2026-12-10T02:30:00Z",
  review: { documentId: "", concerns: [], confirmationRequired: false },
  details,
};
let client: QueryClient;
function view() {
  client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  render(
    <QueryClientProvider client={client}>
      <EventDetailsScreen />
    </QueryClientProvider>,
  );
}
beforeEach(() => {
  jest
    .mocked(useLocalSearchParams)
    .mockReturnValue({ id: "swim", date: "2026-12-18" });
  jest.mocked(router.canGoBack).mockReturnValue(true);
  jest.mocked(listEvents).mockResolvedValue([event]);
  jest.mocked(listEventInvitations).mockResolvedValue([]);
  jest.mocked(getCalendarExports).mockResolvedValue({ items: [] });
  jest.mocked(listGroupMembers).mockResolvedValue([
    { id: "me", email: "me@example.test", name: "Pat" },
    { id: "other", email: "sam@example.test", name: "Sam" },
  ]);
});
afterEach(() => client.clear());

test("shows when, who, notes and who added the event", async () => {
  view();
  await screen.findByRole("header", { name: "Swimming lesson" });
  expect(listEvents).toHaveBeenCalledWith("alex", "2026-12", expect.anything());
  for (const text of [
    "Activities",
    "Friday 18 December 2026",
    "16:00 · 45 minutes",
    "Australia/Melbourne",
    "Bring goggles.",
  ])
    expect(screen.getByText(text)).toBeTruthy();
  expect(await screen.findByText("Sam")).toBeTruthy();
  expect(await screen.findByText(/^Sam · 10 Dec 2026/)).toBeTruthy();
  expect(
    screen.getByText(/does not change care or give travel consent/),
  ).toBeTruthy();
  expect(screen.queryByText("Destination")).toBeNull();
});

test("travel shows the whole trip, its evidence and the recorded concerns", async () => {
  jest.mocked(listEvents).mockResolvedValue([
    {
      ...event,
      createdBy: "me",
      review: {
        documentId: "plan",
        concerns: ["Your applied document requires 21 days of notice."],
        confirmationRequired: true,
      },
      details: {
        ...details,
        kind: "Travel",
        time: "",
        durationMinutes: undefined,
        endDate: "2026-12-20",
        destination: "Adelaide",
        travelScope: "interstate",
        travelChecklist: ["transport_booked"],
        notes: "",
      },
    },
  ]);
  view();
  await screen.findByText("Friday 18 December 2026 to Sunday 20 December 2026");
  for (const text of [
    "All day",
    "Adelaide",
    "Interstate",
    "☐ Stay details and itinerary shared",
    "☑ Flights or transport booked",
    "Your applied document requires 21 days of notice.",
  ])
    expect(screen.getByText(text)).toBeTruthy();
  expect(screen.getByText(/^You · 10 Dec 2026/)).toBeTruthy();
  expect(screen.queryByText("Notes")).toBeNull();
});

test("the invited parent can respond here and sees the calendar result", async () => {
  const invited: Event = {
    ...event,
    details: {
      ...details,
      inviteParents: true,
      invitationMode: "app",
      invitedParentId: "me",
    },
    invitation: {
      state: "pending",
      version: 1,
      expiresAt: "2026-12-18T05:45:00Z",
    },
  };
  const accepted: Event = {
    ...invited,
    invitation: { ...invited.invitation!, state: "accepted", version: 2 },
  };
  jest
    .mocked(listEvents)
    .mockResolvedValueOnce([invited])
    .mockResolvedValue([accepted]);
  jest.mocked(decideEventInvitation).mockResolvedValue(accepted);
  jest.mocked(getCalendarExports).mockResolvedValue({
    items: [{ eventId: "swim", state: "done" } as never],
  });
  view();
  await screen.findByText("Awaiting invitation response");
  fireEvent.press(screen.getByRole("button", { name: "Accept event" }));
  await screen.findByText("Invitation accepted");
  expect(decideEventInvitation).toHaveBeenCalledWith(
    "alex",
    "swim",
    { decision: "accept", version: 1 },
    "decision",
  );
  expect(screen.getByText("Google Calendar accepted this event")).toBeTruthy();
});

test("the parent who sent an invitation sees its state but cannot answer it", async () => {
  jest.mocked(listEvents).mockResolvedValue([
    {
      ...event,
      createdBy: "me",
      details: { ...details, invitedParentId: "other", invitationMode: "app" },
      invitation: {
        state: "pending",
        version: 1,
        expiresAt: "2026-12-18T05:45:00Z",
      },
    },
  ]);
  view();
  await screen.findByText("Awaiting invitation response");
  expect(screen.queryByRole("button", { name: "Accept event" })).toBeNull();
});

test("an event that is gone reveals nothing about it or other events", async () => {
  jest
    .mocked(listEvents)
    .mockResolvedValue([
      { ...event, id: "another", details: { ...details, title: "Private" } },
    ]);
  view();
  await screen.findByText(/This event is not available/);
  expect(screen.queryByText("Private")).toBeNull();
});

test.each([
  ["no event", { date: "2026-12-18" }],
  ["an impossible date", { id: "swim", date: "2026-02-30" }],
  ["no date", { id: "swim" }],
])("a link with %s is unavailable without loading events", (_, params) => {
  jest.mocked(useLocalSearchParams).mockReturnValue(params as never);
  view();
  expect(screen.getByText(/This event is not available/)).toBeTruthy();
  expect(listEvents).not.toHaveBeenCalled();
});

test("a failed load is not reported as a missing event and can be retried", async () => {
  jest.mocked(listEvents).mockRejectedValueOnce(new Error("offline"));
  view();
  await screen.findByText(/This event could not be loaded/);
  expect(screen.queryByText(/not available/)).toBeNull();
  fireEvent.press(screen.getByRole("button", { name: "Retry event" }));
  await screen.findByText("Swimming lesson");
});

test("a later failed refresh hides details that can no longer be confirmed", async () => {
  view();
  await screen.findByText("Swimming lesson");
  jest.mocked(listEvents).mockRejectedValue(new Error("revoked"));
  void client.invalidateQueries({ queryKey: ["events"] });
  await screen.findByText(/This event could not be loaded/);
  expect(screen.queryByText("Swimming lesson")).toBeNull();
});

test("back returns to the calendar, on the event's day when opened directly", async () => {
  view();
  await screen.findByText("Swimming lesson");
  fireEvent.press(screen.getByRole("button", { name: "Go back" }));
  expect(router.back).toHaveBeenCalledTimes(1);
  jest.mocked(router.canGoBack).mockReturnValue(false);
  fireEvent.press(screen.getByRole("button", { name: "Go back" }));
  await waitFor(() =>
    expect(router.replace).toHaveBeenCalledWith({
      pathname: "/calendar",
      params: { date: "2026-12-18" },
    }),
  );
});
