import {
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { applyDocument, listDocuments } from "@/api/client";
import { DocumentsScreen } from "./DocumentsScreen";

jest.mock("expo-crypto", () => ({ randomUUID: () => "apply-command" }));
jest.mock("expo-router", () => ({
  router: { back: jest.fn(), replace: jest.fn(), canGoBack: () => true },
  Stack: { Screen: () => null },
  useLocalSearchParams: () => ({}),
}));
jest.mock("@/api/client", () => ({
  applyDocument: jest.fn(),
  listDocuments: jest.fn(),
  saveDocument: jest.fn(),
}));
jest.mock("@/features/auth/HostedGate", () => ({ useAccount: () => null }));
jest.mock("@/features/calendar/useCareParentLabels", () => ({
  useCareParentLabels: () => ({ alex: "You", jordan: "Co-parent" }),
}));
jest.mock("@/features/groups/usePersonLabel", () => ({
  usePersonLabel: () => () => "Sam",
}));
jest.mock("@/features/notifications/NotificationBell", () => ({
  NotificationBell: () => null,
}));
jest.mock("@/features/profile/AccountMenu", () => ({
  AccountMenu: () => null,
}));

const rules = {
  anchorDate: "2026-12-07",
  anchorParent: "alex",
  timezone: "Australia/Melbourne",
  handoverTime: "15:15",
  handoverLocation: "School",
  noticeHours: 72,
  callDays: [0, 3],
  callTime: "18:00",
  travelNoticeDays: 14,
  interstateItineraryRequired: true,
  overseasConsentRequired: true,
  noChildMessenger: true,
  informationNoticeDays: 7,
  overrides: [],
};
const document = (id: string, title: string, version: number) => ({
  id,
  title,
  version,
  kind: "plan",
  signedDate: "2026-12-01",
  sourceText: "Week about.",
  reviewedBy: "sam",
  rules,
});
const library = (appliedDocumentId: string) =>
  ({
    revision: 3,
    appliedDocumentId,
    documents: [document("old", "First plan", 1), document("new", "New plan", 2)],
  }) as never;
let client: QueryClient;
function view() {
  client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  render(
    <QueryClientProvider client={client}>
      <DocumentsScreen />
    </QueryClientProvider>,
  );
}
afterEach(() => client.clear());

test("a failed library is not shown as empty and can be retried", async () => {
  jest
    .mocked(listDocuments)
    .mockRejectedValueOnce(new Error("offline"))
    .mockResolvedValue(library("old"));
  view();
  await screen.findByText(/The document library could not be loaded/);
  expect(screen.queryByText("Your documents start here")).toBeNull();
  expect(
    screen.getByRole("button", { name: "Add reviewed document" }),
  ).toBeDisabled();
  fireEvent.press(screen.getByRole("button", { name: "Retry document library" }));
  await screen.findByText("First plan");
});

test("exactly one document is labelled as applied and the rest as references", async () => {
  jest.mocked(listDocuments).mockResolvedValue(library("old"));
  view();
  await screen.findByText("First plan");
  expect(screen.getAllByText("APPLIED TO CARE")).toHaveLength(1);
  expect(screen.getAllByText("REFERENCE ONLY")).toHaveLength(1);
});

test("applying a reviewed version refreshes care and message checks", async () => {
  jest
    .mocked(listDocuments)
    .mockResolvedValueOnce(library("old"))
    .mockResolvedValue(library("new"));
  jest.mocked(applyDocument).mockResolvedValue({} as never);
  view();
  await screen.findByText("New plan");
  const invalidate = jest.spyOn(client, "invalidateQueries");
  fireEvent.press(
    screen.getByRole("button", { name: "Review New plan, version 2" }),
  );
  expect(screen.queryByRole("button", { name: "Go back" })).toBeNull();
  const apply = screen.getByRole("button", { name: "Apply reviewed rules" });
  expect(apply).toBeDisabled();
  fireEvent.press(
    screen.getByRole("checkbox", {
      name: "I reviewed this version and want to replace the applied rules",
    }),
  );
  fireEvent.press(apply);
  await screen.findByText(/Document saved/);
  expect(applyDocument).toHaveBeenCalledWith(
    "alex",
    "new",
    { confirmed: true, expectedRevision: 3 },
    "apply-command",
  );
  await waitFor(() => {
    for (const key of ["documents", "care", "messages"])
      expect(invalidate).toHaveBeenCalledWith({ queryKey: [key] });
  });
});
