import { renderHook, waitFor } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { useAccount } from "@/features/auth/HostedGate";
import { listGroupMembers } from "@/api/client";
import { useCareParentLabels } from "./useCareParentLabels";
jest.mock("@/features/auth/HostedGate", () => ({ useAccount: jest.fn() }));
jest.mock("@/api/client", () => ({ listGroupMembers: jest.fn() }));
const user = { id: "parent", email: "parent@example.test" };
const clients: QueryClient[] = [];
afterEach(() => {
  clients.forEach((client) => client.clear());
  clients.length = 0;
});
function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
beforeEach(() => jest.clearAllMocks());
test("hosted care slots use the authorised roster instead of demo names", async () => {
  jest
    .mocked(useAccount)
    .mockReturnValue({
      user,
      group: {
        id: "family",
        name: "Family",
        kind: "family_setup",
        ownerId: "other",
      },
      selectGroup: jest.fn(),
      signOut: jest.fn(),
    });
  jest
    .mocked(listGroupMembers)
    .mockResolvedValue([
      user,
      { id: "other", name: "Co-parent name", email: "other@example.test" },
    ]);
  const { result } = renderHook(useCareParentLabels, { wrapper });
  await waitFor(() =>
    expect(result.current).toEqual({ alex: "Co-parent name", jordan: "You" }),
  );
});
test("unavailable hosted membership does not substitute fictional parent names", async () => {
  jest
    .mocked(useAccount)
    .mockReturnValue({
      user,
      group: {
        id: "family",
        name: "Family",
        kind: "family_setup",
        ownerId: user.id,
      },
      selectGroup: jest.fn(),
      signOut: jest.fn(),
    });
  jest.mocked(listGroupMembers).mockRejectedValue(new Error("offline"));
  const { result } = renderHook(useCareParentLabels, { wrapper });
  await waitFor(() => expect(listGroupMembers).toHaveBeenCalled());
  expect(result.current).toEqual({ alex: "You", jordan: "Co-parent" });
});
test("local synthetic review keeps its clearly local actor labels", () => {
  jest.mocked(useAccount).mockReturnValue(null);
  const { result } = renderHook(useCareParentLabels, { wrapper });
  expect(result.current).toEqual({ alex: "Alex", jordan: "Jordan" });
  expect(listGroupMembers).not.toHaveBeenCalled();
});
