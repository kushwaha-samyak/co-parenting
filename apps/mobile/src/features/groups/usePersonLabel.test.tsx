import { renderHook, waitFor } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { usePersonLabel } from "./usePersonLabel";

jest.mock("@/features/auth/HostedGate", () => ({
  useAccount: () => ({ user: { id: "parent", email: "parent@example.test" }, group: { id: "workspace" } }),
}));
jest.mock("@/api/client", () => ({
  listGroupMembers: jest.fn().mockResolvedValue([
    { id: "parent", email: "parent@example.test", name: "Alex Provider" },
    { id: "peer", email: "peer@example.test", name: "Taylor Provider" },
  ]),
}));

test.each([["parent", "Alex Provider"], ["peer", "Taylor Provider"]])("uses the authorised roster name for %s", async (id, name) => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  const { result, unmount } = renderHook(usePersonLabel, { wrapper });
  await waitFor(() => expect(result.current(id)).toBe(name));
  expect(result.current("unknown-private-id")).toBe("Group member");
  unmount(); client.clear();
});
