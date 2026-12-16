import {
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import {
  checkEvent,
  listDocuments,
  listGroupMembers,
  saveEvent,
} from "@/api/client";
import { useAccount } from "@/features/auth/HostedGate";
import { EventScreen } from "./EventScreen";

jest.mock("expo-crypto", () => ({ randomUUID: () => "event-command" }));
jest.mock("expo-router", () => ({
  router: { back: jest.fn(), replace: jest.fn(), canGoBack: jest.fn() },
  Stack: { Screen: () => null },
  useLocalSearchParams: jest.fn(),
}));
jest.mock("@/features/auth/session", () => ({ hosted: true }));
jest.mock("@/features/auth/HostedGate", () => ({ useAccount: jest.fn() }));
jest.mock("./useCareParentLabels", () => ({
  useCareParentLabels: () => ({ alex: "You", jordan: "Sam" }),
}));
jest.mock("@/features/notifications/NotificationBell", () => ({
  NotificationBell: () => null,
}));
jest.mock("@/features/profile/AccountMenu", () => ({
  AccountMenu: () => null,
}));
jest.mock("@/api/client", () => ({
  checkEvent: jest.fn(),
  listDocuments: jest.fn(),
  listGroupMembers: jest.fn(),
  saveEvent: jest.fn(),
}));

let client: QueryClient;
function view() {
  client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  render(
    <QueryClientProvider client={client}>
      <EventScreen />
    </QueryClientProvider>,
  );
}
beforeEach(() => {
  jest.mocked(useAccount).mockReturnValue({
    user: { id: "me", email: "me@example.test" },
    group: { id: "family", name: "Home", ownerId: "me" },
    selectGroup: jest.fn(),
    signOut: jest.fn(),
  });
  jest.mocked(useLocalSearchParams).mockReturnValue({ date: "2026-12-18" });
  jest.mocked(router.canGoBack).mockReturnValue(true);
  jest.mocked(listDocuments).mockResolvedValue({
    appliedDocumentId: "plan",
    revision: 1,
    documents: [{ id: "plan", rules: { timezone: "Australia/Perth" } }],
  } as never);
  jest.mocked(listGroupMembers).mockResolvedValue([
    { id: "me", email: "me@example.test" },
    { id: "other", email: "sam@example.test", name: "Sam" },
  ]);
  jest.mocked(checkEvent).mockResolvedValue({
    documentId: "plan",
    concerns: [],
    confirmationRequired: false,
  });
});
afterEach(() => client.clear());

async function saveTitled(title: string) {
  fireEvent.changeText(await screen.findByLabelText("Event title"), title);
  fireEvent.press(screen.getByRole("button", { name: "Review event" }));
  fireEvent.press(
    await screen.findByRole("button", { name: "Save shared event" }),
  );
}

test("saves the chosen day in the applied plan's timezone, then refreshes and returns", async () => {
  jest.mocked(saveEvent).mockResolvedValue({} as never);
  view();
  const invalidate = jest.spyOn(client, "invalidateQueries");
  await saveTitled("School concert");
  await waitFor(() => expect(router.back).toHaveBeenCalledTimes(1));
  expect(saveEvent).toHaveBeenCalledWith(
    "alex",
    expect.objectContaining({
      title: "School concert",
      date: "2026-12-18",
      timezone: "Australia/Perth",
      checkedDocumentId: "plan",
    }),
    "event-command",
  );
  expect(invalidate).toHaveBeenCalledWith({ queryKey: ["events"] });
  expect(invalidate).toHaveBeenCalledWith({ queryKey: ["calendar-exports"] });
});

test("a directly opened form returns to the calendar when there is no history", async () => {
  jest.mocked(router.canGoBack).mockReturnValue(false);
  jest.mocked(saveEvent).mockResolvedValue({} as never);
  view();
  await saveTitled("School concert");
  await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/calendar"));
});

test("unavailable rules block the form until they are retried", async () => {
  jest.mocked(listDocuments).mockRejectedValueOnce(new Error("offline"));
  view();
  await screen.findByText(
    "Reviewed rules could not be loaded. Retry before adding this event.",
  );
  expect(screen.queryByLabelText("Event title")).toBeNull();
  fireEvent.press(screen.getByRole("button", { name: "Retry reviewed rules" }));
  expect(await screen.findByLabelText("Event title")).toBeTruthy();
});

test("a lost save keeps the form open and does not claim the event was saved", async () => {
  jest.mocked(saveEvent).mockRejectedValue(new Error("lost response"));
  view();
  await saveTitled("School concert");
  await screen.findByText(
    "The result is uncertain. Retry the same event to recover it.",
  );
  expect(router.back).not.toHaveBeenCalled();
});

test.each([
  ["two members", 2, true],
  ["three members", 3, false],
])("offers to share only when the co-parent is certain: %s", async (_, count, offered) => {
  jest.mocked(listGroupMembers).mockResolvedValue(
    [
      { id: "me", email: "me@example.test" },
      { id: "other", email: "sam@example.test", name: "Sam" },
      { id: "third", email: "third@example.test", name: "Third" },
    ].slice(0, count),
  );
  view();
  await screen.findByLabelText("Event title");
  await waitFor(() => expect(client.isFetching()).toBe(0));
  expect(!!screen.queryByRole("checkbox", { name: "Share with Sam" })).toBe(
    offered,
  );
});
