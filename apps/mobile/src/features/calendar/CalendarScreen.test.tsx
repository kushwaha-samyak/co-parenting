import {
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { router } from "expo-router";
import type { components } from "@/api/openapi.gen";
import { CalendarScreen } from "./CalendarScreen";
import { getCareMonth, listDocuments, listEvents } from "@/api/client";
let mockParams = { date: "2026-12-14", opened: "1" };
jest.mock("expo-router", () => ({
  router: { push: jest.fn() },
  useLocalSearchParams: () => mockParams,
}));
jest.mock("expo-symbols", () => ({ SymbolView: "SymbolView" }));
jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
jest.mock("@/features/auth/HostedGate", () => ({ useAccount: () => null }));
jest.mock("@/features/auth/session", () => ({ hosted: false }));
jest.mock("@/ui/Screen", () => ({
  Screen: ({ children }: { children: React.ReactNode }) => children,
}));
jest.mock("@/api/client", () => ({
  listDocuments: jest.fn(),
  listEvents: jest.fn(),
  getCareMonth: jest.fn(),
}));
const clients: QueryClient[] = [];
beforeEach(() => {
  jest.clearAllMocks();
  mockParams = { date: "2026-12-14", opened: "1" };
  jest
    .mocked(listDocuments)
    .mockResolvedValue({ documents: [], appliedDocumentId: "", revision: 0 });
  jest.mocked(listEvents).mockResolvedValue([]);
  jest
    .mocked(getCareMonth)
    .mockResolvedValue({
      month: "2026-12",
      timezone: "Australia/Melbourne",
      documentId: "",
      days: [],
      handovers: [],
      calls: [],
      alexNights: 0,
      jordanNights: 0,
    });
});
afterEach(() => {
  clients.forEach((c) => c.clear());
  clients.length = 0;
});
function view() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  clients.push(client);
  render(
    <QueryClientProvider client={client}>
      <CalendarScreen />
    </QueryClientProvider>,
  );
}
test("compact calendar controls keep the chosen date and all three destinations", async () => {
  view();
  await screen.findByText("No applied care rules yet");
  fireEvent.press(screen.getByRole("button", { name: "Add event" }));
  expect(router.push).toHaveBeenLastCalledWith({
    pathname: "/event",
    params: { date: "2026-12-14" },
  });
  fireEvent.press(screen.getByRole("button", { name: "Care requests" }));
  expect(router.push).toHaveBeenLastCalledWith({
    pathname: "/swaps",
    params: { date: "2026-12-14" },
  });
  fireEvent.press(screen.getByRole("button", { name: "Calendar settings" }));
  expect(router.push).toHaveBeenLastCalledWith("/calendar-connections");
  expect(screen.getByText("Settings")).toBeVisible();
  fireEvent.press(screen.getByRole("button", { name: "Previous month" }));
  await waitFor(() =>
    expect(listEvents).toHaveBeenCalledWith(
      "alex",
      "2026-11",
      expect.anything(),
    ),
  );
});
test("an event opens its own details with the day it belongs to", async () => {
  jest.mocked(listEvents).mockResolvedValue([
    {
      id: "concert",
      createdBy: "alex",
      createdAt: "2026-12-01T00:00:00Z",
      review: { documentId: "", concerns: [], confirmationRequired: false },
      details: {
        kind: "School",
        title: "Concert",
        date: "2026-12-13",
        endDate: "2026-12-15",
        time: "",
        timezone: "Australia/Melbourne",
        participant: "both",
        notes: "",
        destination: "",
        travelScope: "",
        itineraryShared: false,
        confirmed: false,
        checkedDocumentId: "",
      },
    },
  ]);
  view();
  fireEvent.press(
    await screen.findByRole("button", { name: "View details of Concert" }),
  );
  expect(router.push).toHaveBeenCalledWith({
    pathname: "/event-details",
    params: { id: "concert", date: "2026-12-14" },
  });
});
test("unavailable event data cannot enable creation, while settings remain reachable", async () => {
  jest.mocked(listEvents).mockRejectedValue(new Error("offline"));
  view();
  await screen.findByRole("button", { name: "Retry shared events" });
  expect(screen.getByRole("button", { name: "Add event" })).toBeDisabled();
  fireEvent.press(screen.getByRole("button", { name: "Calendar settings" }));
  expect(router.push).toHaveBeenLastCalledWith("/calendar-connections");
});

test("opening an event from Today replaces a day chosen earlier in the calendar", async () => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  clients.push(client);
  const ui = () => (
    <QueryClientProvider client={client}>
      <CalendarScreen />
    </QueryClientProvider>
  );
  const { rerender } = render(ui());
  fireEvent.press(screen.getByRole("button", { name: "Next month" }));
  expect(await screen.findByText("January 2027")).toBeTruthy();
  mockParams = { date: "2026-12-14", opened: "2" };
  rerender(ui());
  expect(await screen.findByText("December 2026")).toBeTruthy();
});

const shared = (
  id: string,
  kind: "School" | "Health",
  title: string,
): components["schemas"]["CalendarEvent"] => ({
    id,
    review: { documentId: "", concerns: [], confirmationRequired: false },
    createdBy: "alex",
    createdAt: "2026-12-01T00:00:00Z",
    details: {
      kind,
      title,
      date: "2026-12-14",
      endDate: "2026-12-14",
      time: "",
      timezone: "Australia/Melbourne",
      participant: "both",
      notes: "",
      destination: "",
      travelScope: "",
      itineraryShared: false,
      confirmed: false,
      checkedDocumentId: "",
    },
  });

test("filtering narrows the chosen day without hiding what is empty", async () => {
  jest
    .mocked(listEvents)
    .mockResolvedValue([
      shared("one", "School", "Concert"),
      shared("two", "Health", "Dentist"),
    ]);
  view();
  await screen.findByText("Concert");
  fireEvent.press(screen.getByRole("radio", { name: "Health events" }));
  expect(screen.queryByText("Concert")).toBeNull();
  expect(screen.getByText("Dentist")).toBeTruthy();
  fireEvent.press(screen.getByRole("radio", { name: "Travel events" }));
  expect(screen.getByText("No travel events on this day.")).toBeTruthy();
  fireEvent.press(screen.getByRole("radio", { name: "All events" }));
  expect(screen.getByText("Concert")).toBeTruthy();
});

test("a care outage is separate from events and can be retried", async () => {
  jest.mocked(getCareMonth).mockRejectedValueOnce(new Error("offline"));
  jest
    .mocked(listEvents)
    .mockResolvedValue([shared("one", "School", "Concert")]);
  view();
  await screen.findByText(/Care could not be loaded/);
  expect(screen.getByText("Concert")).toBeTruthy();
  fireEvent.press(screen.getByRole("button", { name: "Retry care calendar" }));
  await screen.findByText("No applied care rules yet");
});

test("an event outage is never shown as a free day", async () => {
  jest.mocked(listEvents).mockRejectedValueOnce(new Error("offline"));
  view();
  fireEvent.press(
    await screen.findByRole("button", { name: "Retry shared events" }),
  );
  await screen.findByText("No shared events on this day.");
});

test.each([
  ["2024", "Feb", "2024-02"],
  ["2030", "Jun", "2030-06"],
])("jumping to %s %s loads that month only after confirmation", async (year, label, month) => {
  view();
  await screen.findByText("No applied care rules yet");
  fireEvent.press(screen.getByRole("button", { name: "Choose month and year, December 2026" }));
  fireEvent.press(screen.getByRole("button", { name: "Choose year, 2026" }));
  fireEvent.press(screen.getByRole("radio", { name: year }));
  fireEvent.press(screen.getByRole("radio", { name: label }));
  expect(listEvents).not.toHaveBeenCalledWith("alex", month, expect.anything());
  fireEvent.press(screen.getByRole("button", { name: "Show month" }));
  await waitFor(() => expect(listEvents).toHaveBeenCalledWith("alex", month, expect.anything()));
  await waitFor(() => expect(screen.getByRole("button", { name: "Add event" })).toBeEnabled());
  fireEvent.press(screen.getByRole("button", { name: "Add event" }));
  expect(router.push).toHaveBeenLastCalledWith({ pathname: "/event", params: { date: `${month}-01` } });
});

test("cancel and Android back discard a month choice, and reopening starts at the displayed month", async () => {
  view();
  await screen.findByText("No applied care rules yet");
  const open = () => fireEvent.press(screen.getByRole("button", { name: "Choose month and year, December 2026" }));
  open();
  fireEvent.press(screen.getByRole("radio", { name: "Jan" }));
  fireEvent.press(screen.getByRole("button", { name: "Cancel" }));
  open();
  expect(screen.getByRole("radio", { name: "Dec" })).toBeChecked();
  fireEvent.press(screen.getByRole("radio", { name: "Mar" }));
  fireEvent(screen.getByTestId("modal-frame"), "requestClose");
  expect(screen.queryByRole("button", { name: "Show month" })).toBeNull();
  fireEvent.press(screen.getByRole("button", { name: "Add event" }));
  expect(router.push).toHaveBeenLastCalledWith({ pathname: "/event", params: { date: "2026-12-14" } });
});

test.each(["1900-01-01", "2200-12-31"])("year browsing stays inside the supported range at %s", async (date) => {
  mockParams = { date, opened: "1" };
  view();
  await screen.findByText("No applied care rules yet");
  fireEvent.press(screen.getByRole("button", { name: /Choose month and year/ }));
  fireEvent.press(screen.getByRole("button", { name: /Choose year/ }));
  expect(screen.getByRole("button", { name: date.startsWith("1900") ? "Earlier years" : "Later years" })).toBeDisabled();
  expect(screen.queryByRole("radio", { name: "1899" })).toBeNull();
  expect(screen.queryByRole("radio", { name: "2201" })).toBeNull();
});

test("year pages allow distant dates and preserve the draft year until a year is chosen", async () => {
  view();
  await screen.findByText("No applied care rules yet");
  fireEvent.press(screen.getByRole("button", { name: /Choose month and year/ }));
  expect(screen.getByRole("button", { name: "Need help now" })).toBeVisible();
  expect(screen.getByRole("button", { name: "Quick exit" })).toBeVisible();
  fireEvent.press(screen.getByRole("button", { name: "Choose year, 2026" }));
  fireEvent.press(screen.getByRole("button", { name: "Earlier years" }));
  expect(screen.getByRole("radio", { name: "2008" })).toBeVisible();
  fireEvent.press(screen.getByRole("button", { name: "Later years" }));
  fireEvent.press(screen.getByRole("button", { name: "Later years" }));
  fireEvent.press(screen.getByRole("radio", { name: "2040" }));
  expect(screen.getByRole("button", { name: "Choose year, 2040" })).toBeVisible();
  fireEvent.press(screen.getByRole("button", { name: "Show month" }));
  await waitFor(() => expect(listEvents).toHaveBeenCalledWith("alex", "2040-12", expect.anything()));
});
