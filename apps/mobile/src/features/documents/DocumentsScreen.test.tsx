jest.mock("@/features/calendar/useCareParentLabels", () => ({
  useCareParentLabels: () => ({ alex: "You", jordan: "Co-parent" }),
}));
import { fireEvent, render, screen } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { router } from "expo-router";
import { listDocuments } from "@/api/client";
import { DocumentsScreen } from "./DocumentsScreen";
jest.mock("expo-router", () => ({
  router: { back: jest.fn(), replace: jest.fn(), canGoBack: jest.fn() },
  Stack: { Screen: () => null },
}));
jest.mock("@/api/client", () => ({
  listDocuments: jest.fn(),
  saveDocument: jest.fn(),
  applyDocument: jest.fn(),
}));
jest.mock("@/features/groups/usePersonLabel", () => ({
  usePersonLabel: () => (id: string) => id,
}));
jest.mock("@/features/notifications/NotificationBell", () => ({
  NotificationBell: () => null,
}));
jest.mock("@/features/profile/AccountMenu", () => ({
  AccountMenu: () => null,
}));
function view() {
  jest
    .mocked(listDocuments)
    .mockResolvedValue({ revision: 0, appliedDocumentId: "", documents: [] });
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
test("a directly opened library without history returns to the family tab", async () => {
  jest.mocked(router.canGoBack).mockReturnValue(false);
  const client = view();
  await screen.findByText("Your documents start here");
  fireEvent.press(screen.getByRole("button", { name: "Go back" }));
  expect(router.replace).toHaveBeenCalledWith("/(tabs)/family");
  client.clear();
});
