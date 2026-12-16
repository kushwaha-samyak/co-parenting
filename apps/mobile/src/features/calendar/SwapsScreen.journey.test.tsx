import {
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { router } from "expo-router";
import type { components } from "@/api/openapi.gen";
import {
  checkSwap,
  decideSwap,
  listDocuments,
  listSwaps,
  requestSwap,
} from "@/api/client";
import { SwapsScreen } from "./SwapsScreen";

jest.mock("expo-crypto", () => ({ randomUUID: () => "swap-command" }));
jest.mock("expo-router", () => ({
  router: {
    back: jest.fn(),
    push: jest.fn(),
    replace: jest.fn(),
    canGoBack: jest.fn(() => true),
  },
  Stack: { Screen: () => null },
  useLocalSearchParams: () => ({ date: "2026-12-22" }),
}));
jest.mock("./familyClock", () => ({
  ...jest.requireActual("./familyClock"),
  useFamilyNow: () => new Date("2026-12-16T00:00:00Z"),
}));
jest.mock("@/features/notifications/NotificationBell", () => ({
  NotificationBell: () => null,
}));
jest.mock("@/features/profile/AccountMenu", () => ({
  AccountMenu: () => null,
}));
jest.mock("@/api/client", () => ({
  checkSwap: jest.fn(),
  decideSwap: jest.fn(),
  listDocuments: jest.fn(),
  listSwaps: jest.fn(),
  requestSwap: jest.fn(),
}));

const swap: components["schemas"]["CareSwap"] = {
  id: "swap",
  version: 1,
  status: "requested",
  date: "2026-12-22",
  start: "2026-12-22T17:00:00+11:00",
  end: "2026-12-23T17:00:00+11:00",
  from: "alex",
  to: "jordan",
  requester: "jordan",
  recipient: "alex",
  reason: "Work trip",
  noticeHours: 72,
  documentId: "plan",
  requestMessageId: "message",
  createdAt: "2026-12-15T00:00:00Z",
};
let client: QueryClient;
function view() {
  client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  render(
    <QueryClientProvider client={client}>
      <SwapsScreen />
    </QueryClientProvider>,
  );
}
beforeEach(() => {
  jest.mocked(router.canGoBack).mockReturnValue(true);
  jest.mocked(listSwaps).mockResolvedValue([]);
  jest.mocked(listDocuments).mockResolvedValue({
    appliedDocumentId: "plan",
    revision: 1,
    documents: [
      {
        id: "plan",
        title: "Our plan",
        version: 1,
        rules: { timezone: "Australia/Melbourne" },
      },
    ],
  } as never);
});
afterEach(() => client.clear());

test("without applied rules a request cannot start and the next step is offered", async () => {
  jest
    .mocked(listDocuments)
    .mockResolvedValue({ appliedDocumentId: "", revision: 0, documents: [] });
  view();
  await screen.findByText(/Review and apply your parenting rules/);
  expect(
    screen.getByRole("button", { name: "New care request" }),
  ).toBeDisabled();
  fireEvent.press(
    screen.getByRole("button", { name: "Review parenting documents" }),
  );
  expect(router.push).toHaveBeenCalledWith("/documents");
});

test("sending a request says care is unchanged and refreshes messages and care", async () => {
  jest.mocked(checkSwap).mockResolvedValue({
    start: swap.start,
    end: swap.end,
    from: "alex",
    to: "jordan",
    recipient: "jordan",
    noticeHours: 72,
    check: {
      documentId: "plan",
      level: "calm",
      blocked: false,
      confirmationRequired: false,
      issues: [],
      suggestion: "",
      leftOut: [],
    },
  });
  jest.mocked(requestSwap).mockResolvedValue(swap);
  view();
  await screen.findByText("No care requests for this month.");
  const invalidate = jest.spyOn(client, "invalidateQueries");
  fireEvent.press(screen.getByRole("button", { name: "New care request" }));
  fireEvent.changeText(
    screen.getByLabelText("Reason for the care request"),
    "Work trip",
  );
  fireEvent.press(screen.getByRole("button", { name: "Review care request" }));
  const send = await screen.findByRole("button", { name: "Send care request" });
  await waitFor(() => expect(send).toBeEnabled());
  fireEvent.press(send);
  await screen.findByText(
    "Request sent. Care stays unchanged until the other parent agrees.",
  );
  expect(requestSwap).toHaveBeenCalledWith(
    "alex",
    {
      date: "2026-12-22",
      reason: "Work trip",
      confirmed: false,
      checkedDocumentId: "plan",
    },
    "swap-command",
  );
  for (const key of ["swaps", "messages", "care"])
    expect(invalidate).toHaveBeenCalledWith({ queryKey: [key] });
});

test("the recipient's agreement is recorded against the reviewed plan", async () => {
  jest.mocked(listSwaps).mockResolvedValue([swap]);
  jest.mocked(decideSwap).mockResolvedValue({ ...swap, status: "agreed", version: 2 });
  view();
  const agree = await screen.findByRole("button", {
    name: "Agree to care swap",
  });
  expect(agree).toBeDisabled();
  fireEvent.press(
    screen.getByRole("checkbox", {
      name: "I agree to the care change shown above",
    }),
  );
  fireEvent.press(agree);
  await waitFor(() =>
    expect(decideSwap).toHaveBeenCalledWith(
      "alex",
      "swap",
      { decision: "agreed", expectedVersion: 1 },
      "swap-command",
    ),
  );
});

test("an uncertain decision keeps the parent here until it is resolved", async () => {
  jest.mocked(listSwaps).mockResolvedValue([swap]);
  jest.mocked(decideSwap).mockRejectedValue(new Error("lost response"));
  view();
  await screen.findByRole("button", { name: "Agree to care swap" });
  expect(screen.getByRole("button", { name: "Go back" })).toBeTruthy();
  fireEvent.press(
    screen.getByRole("checkbox", {
      name: "I agree to the care change shown above",
    }),
  );
  fireEvent.press(screen.getByRole("button", { name: "Agree to care swap" }));
  await waitFor(() =>
    expect(screen.queryByRole("button", { name: "Go back" })).toBeNull(),
  );
  expect(
    screen.getByRole("button", { name: "Switch to Jordan" }),
  ).toBeDisabled();
  expect(
    screen.getByRole("button", { name: "New care request" }),
  ).toBeDisabled();
});

test("switching the local test parent loads that parent's view without an agree action", async () => {
  jest.mocked(listSwaps).mockResolvedValue([swap]);
  view();
  await screen.findByRole("button", { name: "Agree to care swap" });
  fireEvent.press(screen.getByRole("button", { name: "Switch to Jordan" }));
  await screen.findByText("Testing as Jordan · 2026-12");
  await waitFor(() =>
    expect(listSwaps).toHaveBeenLastCalledWith(
      "jordan",
      "2026-12",
      expect.anything(),
    ),
  );
  expect(
    screen.queryByRole("button", { name: "Agree to care swap" }),
  ).toBeNull();
});

test("a failed load is retried, and is never shown as no requests", async () => {
  jest.mocked(listSwaps).mockRejectedValueOnce(new Error("offline"));
  view();
  await screen.findByText(/Care requests or rules could not be loaded/);
  expect(screen.queryByText("No care requests for this month.")).toBeNull();
  fireEvent.press(screen.getByRole("button", { name: "Retry care requests" }));
  await screen.findByText("No care requests for this month.");
});

test.each([
  [true, "back"],
  [false, "replace"],
] as const)("the back arrow works with history %s", async (history, method) => {
  jest.mocked(router.canGoBack).mockReturnValue(history);
  view();
  await screen.findByText("No care requests for this month.");
  fireEvent.press(screen.getByRole("button", { name: "Go back" }));
  expect(router[method]).toHaveBeenCalledTimes(1);
});
