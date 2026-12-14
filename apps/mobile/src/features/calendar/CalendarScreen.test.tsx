import {
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { router } from "expo-router";
import { CalendarScreen } from "./CalendarScreen";
import { getCareMonth, listDocuments, listEvents } from "@/api/client";
jest.mock("expo-router", () => ({
  router: { push: jest.fn() },
  useLocalSearchParams: () => ({ date: "2026-12-14" }),
}));
jest.mock("expo-symbols", () => ({ SymbolView: "SymbolView" }));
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
test("unavailable event data cannot enable creation, while settings remain reachable", async () => {
  jest.mocked(listEvents).mockRejectedValue(new Error("offline"));
  view();
  await screen.findByRole("button", { name: "Retry shared events" });
  expect(screen.getByRole("button", { name: "Add event" })).toBeDisabled();
  fireEvent.press(screen.getByRole("button", { name: "Calendar settings" }));
  expect(router.push).toHaveBeenLastCalledWith("/calendar-connections");
});
