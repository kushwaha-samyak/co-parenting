import {
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { router } from "expo-router";
import * as SecureStore from "expo-secure-store";
import * as api from "@/api/client";
import { useAccount, useSignedInParent } from "@/features/auth/HostedGate";
import { TodayScreen } from "./TodayScreen";

jest.mock("expo-router", () => ({
  router: { push: jest.fn() },
  useFocusEffect: (callback: () => void) =>
    jest.requireActual("react").useEffect(callback, [callback]),
}));
jest.mock("expo-crypto", () => ({
  CryptoDigestAlgorithm: { SHA256: "SHA-256" },
  digestStringAsync: jest.fn(async (_: string, value: string) =>
    value.replace(/[^\w-]/g, "_"),
  ),
}));
jest.mock("expo-secure-store", () => ({
  getItem: jest.fn(() => null),
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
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
  listMessages: jest.fn(),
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
  jest.mocked(SecureStore.getItemAsync).mockResolvedValue(null);
  jest.mocked(api.listMessages).mockResolvedValue([]);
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
  expect(screen.getByRole("button", { name: "New message" })).toBeVisible();
  expect(screen.queryByText("Whose week is it?")).toBeNull();
  expect(screen.queryByText("Your care plan")).toBeNull();
  expect(
    screen.getByText(/Add your parenting plan in Account settings/),
  ).toBeTruthy();
  fireEvent.press(screen.getByRole("button", { name: "Set up my family" }));
  expect(router.push).toHaveBeenCalledWith("/groups");
  fireEvent.press(screen.getByRole("button", { name: "Add event" }));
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
  fireEvent.press(
    screen.getByRole("button", { name: "1 care request needs your review" }),
  );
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
  await screen.findByRole("button", { name: "An invitation is waiting" });
  expect(
    await screen.findByText(/Some attention items could not be checked/),
  ).toBeTruthy();
  expect(screen.queryByText("You’re all caught up")).toBeNull();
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
  await screen.findByText("Nothing scheduled in the next 14 days.");
  await waitFor(() =>
    expect(screen.getByText("You’re all caught up")).toBeTruthy(),
  );
  expect(screen.queryByText("Needs your attention")).toBeNull();
  expect(screen.queryByText("Your records start private")).toBeNull();
  expect(screen.getByRole("button", { name: "Add event" })).toBeVisible();
  dispose();
});

test("home leads with three everyday actions and keeps the rest under More", async () => {
  const dispose = view();
  await screen.findByText("Nothing scheduled in the next 14 days.");
  const expectOpens = (actions: string[][]) => {
    for (const [name, href] of actions) {
      fireEvent.press(screen.getByRole("button", { name }));
      expect(router.push).toHaveBeenLastCalledWith(href);
    }
  };
  expectOpens([
    ["New message", "/messages"],
    ["Add event", "/event"],
    ["Request a swap", "/swaps"],
  ]);
  expect(screen.queryByRole("button", { name: "Photos & files" })).toBeNull();
  fireEvent.press(screen.getByRole("button", { name: "More actions" }));
  expectOpens([
    ["Care calendar", "/calendar"],
    ["Photos & files", "/gallery"],
  ]);
  expect(screen.queryByRole("button", { name: /settings$/ })).toHaveProp(
    "accessibilityLabel",
    "Calendar settings",
  );
  expect(screen.queryByRole("button", { name: "My family" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Help & support" })).toBeNull();
  fireEvent.press(screen.getByRole("button", { name: "Fewer actions" }));
  expect(screen.queryByRole("button", { name: "Photos & files" })).toBeNull();
  dispose();
});

test("without an account, More actions leaves out destinations that need sign-in", async () => {
  const runtime = jest.requireMock("@/features/auth/runtime");
  runtime.connection.authRequired = false;
  jest.mocked(useAccount).mockReturnValue(null);
  jest.mocked(useSignedInParent).mockReturnValue(null);
  try {
    const dispose = view();
    await screen.findByText("Nothing scheduled in the next 14 days.");
    fireEvent.press(screen.getByRole("button", { name: "More actions" }));
    expect(screen.getByRole("button", { name: "Care calendar" })).toBeTruthy();
    for (const name of [
      "Help & support",
      "Photos & files",
      "Invitations",
      "Calendar settings",
    ])
      expect(screen.queryByRole("button", { name })).toBeNull();
    dispose();
  } finally {
    runtime.connection.authRequired = true;
  }
});

test("upcoming events are limited to three and open their own calendar day", async () => {
  const event = (id: string, date: string, timezone: string) =>
    ({
      id,
      createdAt: "2026-12-30T00:00:00Z",
      createdBy: user.id,
      review: { documentId: "", concerns: [], confirmationRequired: false },
      details: {
        kind: "School",
        title: `Event ${id}`,
        date,
        endDate: date,
        time: "09:00",
        timezone,
        participant: "both",
        notes: "",
        destination: "",
        travelScope: "",
        itineraryShared: false,
        confirmed: false,
        checkedDocumentId: "",
      },
    }) as unknown as Awaited<ReturnType<typeof api.listEvents>>[number];
  jest
    .mocked(api.listEvents)
    .mockImplementation(async (_parent, month) =>
      month === "2027-01"
        ? ["02", "03", "04", "05"].map((day) =>
            event(day, `2027-01-${day}`, "Pacific/Auckland"),
          )
        : [],
    );
  const dispose = view();
  const row = await screen.findByRole("button", { name: /^Event 02/ });
  expect(row).toHaveTextContent(/Sat.*2.*Event 02.*09:00 · School/);
  expect(row).toHaveTextContent(/Pacific\/Auckland/);
  expect(screen.queryByText("Event 05")).toBeNull();
  fireEvent.press(row);
  expect(router.push).toHaveBeenLastCalledWith({
    pathname: "/calendar",
    params: { date: "2027-01-02", opened: expect.any(String) },
  });
  dispose();
});

test("a plan outage is not presented as a missing plan", async () => {
  jest.mocked(api.listDocuments).mockRejectedValue(new Error("offline"));
  const dispose = view();
  await screen.findByText(/Your parenting plan could not be loaded/);
  expect(screen.queryByText("Whose week is it?")).toBeNull();
  dispose();
});

test("the week plan spans two months and uses only the applied plan", async () => {
  jest.mocked(api.listDocuments).mockResolvedValue({
    appliedDocumentId: "plan",
    revision: 1,
    documents: [{ id: "plan", rules: { timezone: "Australia/Melbourne" } }],
  } as never);
  jest.mocked(api.getCareMonth).mockImplementation(
    async (_parent, month) =>
      ({
        month,
        documentId: month === "2027-01" ? "replaced-plan" : "plan",
        timezone: "Australia/Melbourne",
        alexNights: 0,
        jordanNights: 0,
        handovers: [],
        calls: [],
        days: ["2026-12-30", "2026-12-31", "2027-01-01"]
          .filter((date) => date.startsWith(month))
          .map((date) => ({ date, overnightParent: "alex" })),
      }) as never,
  );
  const dispose = view();
  expect(await screen.findByText("This week’s plan")).toBeTruthy();
  expect(api.getCareMonth).toHaveBeenCalledWith(
    "jordan",
    "2027-01",
    expect.anything(),
  );
  expect(screen.getByText("Wed, Thu")).toBeTruthy();
  expect(screen.getByLabelText("Friday 1 January, care not set")).toBeTruthy();
  fireEvent.press(screen.getByRole("button", { name: "Set Mum & Dad" }));
  expect(router.push).toHaveBeenLastCalledWith("/parent-titles");
  dispose();
});

const message = (id: string, sender: string, sentAt: string, subject = "") =>
  ({ id, sender, sentAt, subject, body: `Body of ${id}` }) as Awaited<
    ReturnType<typeof api.listMessages>
  >[number];
const coParent = { id: "co-parent", email: "other@example.test", name: "Sam" };

test("the newest unread co-parent message replaces the caught-up card", async () => {
  jest.mocked(api.listGroupMembers).mockResolvedValue([user, coParent]);
  jest
    .mocked(api.listMessages)
    .mockResolvedValue([
      message("old", coParent.id, "2026-12-30T01:00:00Z", "Old news"),
      message("new", coParent.id, "2026-12-31T04:00:00Z", "School pickup"),
      message("mine", user.id, "2026-12-31T04:30:00Z", "My reply"),
    ]);
  jest
    .mocked(SecureStore.getItemAsync)
    .mockResolvedValue("2026-12-30T01:00:00Z");
  const dispose = view();
  const row = await screen.findByRole("button", {
    name: "New message from Sam",
  });
  expect(screen.getByText(/^School pickup · /)).toBeTruthy();
  expect(screen.queryByText(/Body of/)).toBeNull();
  expect(screen.queryByText("You’re all caught up")).toBeNull();
  fireEvent.press(row);
  expect(router.push).toHaveBeenLastCalledWith("/messages");
  dispose();
});

test("several unread messages are counted and lead with the latest", async () => {
  jest.mocked(api.listGroupMembers).mockResolvedValue([user, coParent]);
  jest
    .mocked(api.listMessages)
    .mockResolvedValue([
      message("a", coParent.id, "2026-12-30T01:00:00Z", "First"),
      message("b", coParent.id, "2026-12-31T04:00:00Z"),
    ]);
  const dispose = view();
  expect(await screen.findByText("2 new messages")).toBeTruthy();
  expect(screen.getByText(/^Sam: General update · /)).toBeTruthy();
  dispose();
});

test("read and own messages leave Today caught up", async () => {
  jest
    .mocked(api.listMessages)
    .mockResolvedValue([
      message("read", coParent.id, "2026-12-30T01:00:00Z"),
      message("mine", user.id, "2026-12-31T04:30:00Z"),
    ]);
  jest
    .mocked(SecureStore.getItemAsync)
    .mockResolvedValue("2026-12-30T01:00:00Z");
  const dispose = view();
  expect(await screen.findByText("You’re all caught up")).toBeTruthy();
  expect(screen.queryByText(/^(New|Latest) message from/)).toBeNull();
  dispose();
});

test("a message outage never claims the parent is caught up", async () => {
  jest.mocked(api.listMessages).mockRejectedValue(new Error("offline"));
  const dispose = view();
  await screen.findByText(/Some attention items could not be checked/);
  expect(screen.queryByText("You’re all caught up")).toBeNull();
  dispose();
});

test("unavailable read status shows the latest message without calling it new", async () => {
  jest.mocked(api.listGroupMembers).mockResolvedValue([user, coParent]);
  jest
    .mocked(api.listMessages)
    .mockResolvedValue([message("a", coParent.id, "2026-12-30T01:00:00Z")]);
  jest.mocked(SecureStore.getItemAsync).mockRejectedValue(new Error("locked"));
  const dispose = view();
  expect(await screen.findByText("Latest message from Sam")).toBeTruthy();
  dispose();
});

test("the most recent care request names its day and who asked", async () => {
  jest.mocked(api.listGroupMembers).mockResolvedValue([user, coParent]);
  const swap = (id: string, date: string, createdAt: string) => ({
    id,
    date,
    createdAt,
    requester: coParent.id,
    recipient: user.id,
    status: "requested",
  });
  jest
    .mocked(api.listSwaps)
    .mockResolvedValue([
      swap("first", "2027-01-01", "2026-12-29T00:00:00Z"),
      swap("latest", "2027-01-03", "2026-12-30T00:00:00Z"),
    ] as Awaited<ReturnType<typeof api.listSwaps>>);
  const dispose = view();
  const row = await screen.findByRole("button", {
    name: "2 care requests need your review",
  });
  expect(screen.getByText(/^Latest from Sam, for Sun,? 3 Jan/)).toBeTruthy();
  fireEvent.press(row);
  expect(router.push).toHaveBeenLastCalledWith({
    pathname: "/swaps",
    params: { date: "2027-01-03" },
  });
  dispose();
});
