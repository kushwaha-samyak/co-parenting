jest.mock("@/features/calendar/useCareParentLabels", () => ({
  useCareParentLabels: () => ({ alex: "You", jordan: "Co-parent" }),
}));
import { fireEvent, render, screen } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { listDocuments } from "@/api/client";
import { DocumentsScreen } from "./DocumentsScreen";
jest.mock("expo-router", () => ({
  router: { back: jest.fn(), replace: jest.fn(), canGoBack: jest.fn() },
  Stack: { Screen: () => null },
  useLocalSearchParams: jest.fn(() => ({})),
}));
jest.mock("@/api/client", () => ({
  listDocuments: jest.fn(),
  saveDocument: jest.fn(),
  applyDocument: jest.fn(),
}));
jest.mock("@/features/auth/HostedGate", () => ({ useAccount: () => null }));
jest.mock("@/features/groups/usePersonLabel", () => ({
  usePersonLabel: () => (id: string) => id,
}));
jest.mock("@/features/notifications/NotificationBell", () => ({
  NotificationBell: () => null,
}));
jest.mock("@/features/profile/AccountMenu", () => ({
  AccountMenu: () => null,
}));
function view(documents: unknown[] = []) {
  jest
    .mocked(listDocuments)
    .mockResolvedValue({
      revision: 0,
      appliedDocumentId: "",
      documents,
    } as never);
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  render(
    <QueryClientProvider client={client}>
      <DocumentsScreen />
    </QueryClientProvider>,
  );
  return client;
}
test("parenting document library has clear naming and returns to its origin without synthetic claims", async () => {
  jest.mocked(router.canGoBack).mockReturnValue(true);
  const client = view();
  await screen.findByText("Your documents start here");
  expect(
    screen.getByRole("header", { name: "Parenting documents" }),
  ).toBeVisible();
  expect(
    screen.queryByText("Testing as Alex · shared synthetic family"),
  ).toBeNull();
  expect(screen.queryByRole("button", { name: "Back to Family" })).toBeNull();
  fireEvent.press(screen.getByRole("button", { name: "Go back" }));
  expect(router.back).toHaveBeenCalledTimes(1);
  client.clear();
});
test("a directly opened library without history returns to parenting approach", async () => {
  jest.mocked(router.canGoBack).mockReturnValue(false);
  const client = view();
  await screen.findByText("Your documents start here");
  fireEvent.press(screen.getByRole("button", { name: "Go back" }));
  expect(router.replace).toHaveBeenCalledWith("/parenting-approach");
  client.clear();
});

test("a chosen type shows only its own documents and starts an editor for that type", async () => {
  jest.mocked(useLocalSearchParams).mockReturnValue({ kind: "orders" });
  const item = { version: 1, signedDate: "2026-01-01", reviewedBy: "me" };
  const client = view([
    { ...item, id: "p", kind: "plan", title: "Our plan" },
    { ...item, id: "o", kind: "orders", title: "Final orders" },
  ]);
  expect(await screen.findByText("Final orders")).toBeTruthy();
  expect(screen.queryByText("Our plan")).toBeNull();
  expect(screen.getByRole("header", { name: "Parenting orders" })).toBeTruthy();
  fireEvent.press(
    screen.getByRole("button", { name: "Add reviewed document" }),
  );
  expect(screen.getByText("Step 1 of 4 · Parenting orders")).toBeTruthy();
  expect(screen.queryByRole("radio")).toBeNull();
  client.clear();
  jest.mocked(useLocalSearchParams).mockReturnValue({});
});
