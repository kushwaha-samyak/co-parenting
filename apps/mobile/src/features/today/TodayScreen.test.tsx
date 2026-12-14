import {
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { router } from "expo-router";
import * as api from "@/api/client";
import { useAccount, useSignedInParent } from "@/features/auth/HostedGate";
import { TodayScreen } from "./TodayScreen";

jest.mock("expo-router", () => ({
  router: { push: jest.fn() },
  useFocusEffect: (callback: () => void) =>
    jest.requireActual("react").useEffect(callback, [callback]),
}));
jest.mock("expo-symbols", () => ({ SymbolView: () => null }));
jest.mock("@/ui/Screen", () => ({
  Screen: ({ children }: { children: React.ReactNode }) => children,
}));
jest.mock("@/features/auth/HostedGate", () => ({
  useAccount: jest.fn(),
  useSignedInParent: jest.fn(),
}));
jest.mock("@/features/auth/runtime", () => ({
  connection: { authRequired: true },
}));
jest.mock("@/features/calendar/familyClock", () => ({
  ...jest.requireActual("@/features/calendar/familyClock"),
  useFamilyNow: () => new Date("2026-12-31T05:00:00Z"),
}));
jest.mock("@/api/client", () => ({
  listDocuments: jest.fn(),
  getCareMonth: jest.fn(),
  listEvents: jest.fn(),
  listSwaps: jest.fn(),
  listInvitations: jest.fn(),
  listGroupMembers: jest.fn(),
}));
const user = { id: "parent-one", email: "parent@example.test" };
beforeEach(() => {
  jest.mocked(useAccount).mockReturnValue({
    user,
    group: { id: "private", name: "My workspace", ownerId: user.id },
    selectGroup: jest.fn(),
    signOut: jest.fn(),
  });
  jest.mocked(useSignedInParent).mockReturnValue("jordan");
  jest
    .mocked(api.listDocuments)
    .mockResolvedValue({ documents: [], appliedDocumentId: "", revision: 0 });
  jest.mocked(api.getCareMonth).mockResolvedValue({
    month: "2026-12",
    documentId: "",
    timezone: "Australia/Melbourne",
    alexNights: 0,
    jordanNights: 0,
    days: [],
    handovers: [],
    calls: [],
  });
  jest.mocked(api.listEvents).mockResolvedValue([]);
  jest.mocked(api.listSwaps).mockResolvedValue([]);
  jest.mocked(api.listInvitations).mockResolvedValue([]);
  jest.mocked(api.listGroupMembers).mockResolvedValue([user]);
});
function view() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  const result = render(
    <QueryClientProvider client={client}>
      <TodayScreen />
    </QueryClientProvider>,
  );
  return () => {
    result.unmount();
    client.clear();
  };
}
test("first login explains setup and honest empty reminders, with working destinations", async () => {
  const dispose = view();
  await screen.findByText("Nothing scheduled in the next 14 days.");
  expect(screen.getByText("Your records start private")).toBeTruthy();
  expect(screen.getByRole("header", { name: "Quick actions" })).toBeVisible();
  expect(screen.getByText("No parenting plan applied")).toBeTruthy();
  fireEvent.press(screen.getByRole("button", { name: "Set up my family" }));
  expect(router.push).toHaveBeenCalledWith("/groups");
  fireEvent.press(
    screen.getByRole("button", { name: "Add event or reminder" }),
  );
  expect(router.push).toHaveBeenCalledWith("/event");
  expect(screen.queryByText(/unread/i)).toBeNull();
  expect(api.listSwaps).not.toHaveBeenCalled();
  expect(api.listEvents).toHaveBeenCalledWith(
    "jordan",
    "2027-01",
    expect.anything(),
  );
  dispose();
});
test("an events outage does not become an empty calendar and can recover", async () => {
  jest.mocked(api.listEvents).mockRejectedValue(new Error("offline"));
  const dispose = view();
  await screen.findByText(
    "Upcoming events are unavailable. Your calendar has not been confirmed empty.",
  );
  expect(
    screen.queryByText("Nothing scheduled in the next 14 days."),
  ).toBeNull();
  jest.mocked(api.listEvents).mockResolvedValue([]);
  fireEvent.press(screen.getByRole("button", { name: "Try again" }));
  await screen.findByText("Nothing scheduled in the next 14 days.");
  dispose();
});
test("shows actual invitations, reminders and recipient-only care requests", async () => {
  jest
    .mocked(api.listGroupMembers)
    .mockResolvedValue([
      user,
      { id: "co-parent", email: "other@example.test" },
    ]);
  jest.mocked(api.listInvitations).mockResolvedValue([
    {
      id: "i",
      groupId: "shared",
      groupName: "Our family",
      email: user.email,
      status: "pending",
      expiresAt: "2027-01-02T00:00:00Z",
    },
  ]);
  const event = {
    id: "school",
    createdAt: "2026-12-30T00:00:00Z",
    createdBy: user.id,
    review: { documentId: "", concerns: [], confirmationRequired: false },
    details: {
      kind: "Reminder",
      title: "Pack the school hat",
      date: "2027-01-01",
      endDate: "2027-01-01",
      time: "09:00",
      timezone: "Australia/Melbourne",
      participant: "both",
      notes: "",
      destination: "",
      travelScope: "",
      itineraryShared: false,
      confirmed: false,
      checkedDocumentId: "",
    },
  } as Awaited<ReturnType<typeof api.listEvents>>[number];
  jest
    .mocked(api.listEvents)
    .mockImplementation(async (_parent, month) =>
      month === "2027-01" ? [event] : [],
    );
  jest.mocked(api.listSwaps).mockResolvedValue([
    { id: "s", date: "2027-01-01", recipient: user.id, status: "requested" },
    {
      id: "other",
      date: "2027-01-02",
      recipient: "someone-else",
      status: "requested",
    },
  ] as Awaited<ReturnType<typeof api.listSwaps>>);
  const dispose = view();
  await screen.findByText("Pack the school hat");
  expect(screen.getByText("An invitation is waiting")).toBeTruthy();
  expect(
    await screen.findByText("1 care request needs your review"),
  ).toBeTruthy();
  fireEvent.press(screen.getByRole("button", { name: "Review care requests" }));
  expect(router.push).toHaveBeenCalledWith({
    pathname: "/swaps",
    params: { date: "2027-01-01" },
  });
  dispose();
});
test("does not query a synthetic identity while authenticated context is missing", () => {
  jest.mocked(useAccount).mockReturnValue(null);
  jest.mocked(useSignedInParent).mockReturnValue(null);
  const dispose = view();
  expect(
    screen.getByText(
      "Your session is unavailable. Sign in again to load your day.",
    ),
  ).toBeTruthy();
  expect(api.listEvents).not.toHaveBeenCalled();
  dispose();
});
test("switching workspaces hides previous reminders while the new scope loads", async () => {
  const event = {
    id: "old",
    createdAt: "2026-12-30T00:00:00Z",
    createdBy: user.id,
    review: { documentId: "", concerns: [], confirmationRequired: false },
    details: {
      kind: "Reminder",
      title: "Private old reminder",
      date: "2027-01-01",
      endDate: "2027-01-01",
      time: "09:00",
      timezone: "Australia/Melbourne",
      participant: "both",
      notes: "",
      destination: "",
      travelScope: "",
      itineraryShared: false,
      confirmed: false,
      checkedDocumentId: "",
    },
  } as Awaited<ReturnType<typeof api.listEvents>>[number];
  jest.mocked(api.listEvents).mockResolvedValue([event]);
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  const { rerender, unmount } = render(
    <QueryClientProvider client={client}>
      <TodayScreen />
    </QueryClientProvider>,
  );
  await screen.findByText("Private old reminder");
  jest.mocked(api.listEvents).mockImplementation(() => new Promise(() => {}));
  jest.mocked(useAccount).mockReturnValue({
    user,
    group: { id: "new-workspace", name: "New workspace", ownerId: user.id },
    selectGroup: jest.fn(),
    signOut: jest.fn(),
  });
  rerender(
    <QueryClientProvider client={client}>
      <TodayScreen />
    </QueryClientProvider>,
  );
  await waitFor(() =>
    expect(screen.queryByText("Private old reminder")).toBeNull(),
  );
  expect(screen.getByText("Loading upcoming events…")).toBeTruthy();
  unmount();
  client.clear();
});
test("keeps a valid invitation visible when care requests are temporarily unavailable", async () => {
  jest
    .mocked(api.listGroupMembers)
    .mockResolvedValue([
      user,
      { id: "co-parent", email: "other@example.test" },
    ]);
  jest.mocked(api.listInvitations).mockResolvedValue([
    {
      id: "available",
      groupId: "shared",
      groupName: "Our family",
      email: user.email,
      status: "pending",
      expiresAt: "2027-01-02T00:00:00Z",
    },
  ]);
  jest
    .mocked(api.listSwaps)
    .mockRejectedValue(new Error("temporarily unavailable"));
  const dispose = view();
  await screen.findByRole("button", { name: "Review invitations" });
  expect(
    screen.queryByText("No invitations or care requests need your response."),
  ).toBeNull();
  expect(
    await screen.findByText(/Some attention items could not be checked/),
  ).toBeTruthy();
  dispose();
});

test("a connected family keeps everyday actions without the first-use setup prompt", async () => {
  jest.mocked(useAccount).mockReturnValue({
    user,
    group: {
      id: "family",
      name: "Our family",
      kind: "family_setup",
      ownerId: user.id,
    },
    selectGroup: jest.fn(),
    signOut: jest.fn(),
  });
  jest
    .mocked(api.listGroupMembers)
    .mockResolvedValue([
      user,
      { id: "other-parent", email: "other@example.test" },
    ]);
  const dispose = view();
  await screen.findByText(
    "No invitations or care requests need your response.",
  );
  expect(screen.queryByText("Your records start private")).toBeNull();
  expect(
    screen.getByRole("button", { name: "Add event or reminder" }),
  ).toBeVisible();
  dispose();
});
