import {
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { listEventInvitations, decideEventInvitation } from "@/api/client";
import type { components } from "@/api/openapi.gen";
import { EventInvitationsScreen } from "./EventInvitationsScreen";

jest.mock("expo-router", () => ({
  router: { back: jest.fn(), push: jest.fn() },
}));
jest.mock("expo-crypto", () => ({ randomUUID: () => "synthetic-decision" }));
jest.mock("@/features/auth/session", () => ({ hosted: true }));
jest.mock("@/features/auth/HostedGate", () => ({
  useAccount: () => ({
    user: { id: "recipient" },
    group: { id: "shared-group" },
  }),
}));
jest.mock("@/ui/Screen", () => ({
  Screen: ({ children }: { children: React.ReactNode }) => children,
}));
jest.mock("@/api/client", () => ({
  listEventInvitations: jest.fn(),
  decideEventInvitation: jest.fn(),
}));
const event: components["schemas"]["CalendarEvent"] = {
  id: "synthetic-invitation",
  createdBy: "creator",
  createdAt: "2027-04-01T00:00:00Z",
  review: { documentId: "", concerns: [], confirmationRequired: false },
  invitation: {
    state: "pending",
    version: 1,
    expiresAt: "2027-04-04T05:30:00Z",
  },
  details: {
    kind: "Other",
    title: "Synthetic shared event",
    date: "2027-04-04",
    endDate: "2027-04-04",
    time: "15:00",
    timezone: "Australia/Melbourne",
    durationMinutes: 30,
    participant: "both",
    notes: "",
    destination: "",
    travelScope: "",
    itineraryShared: false,
    confirmed: false,
    checkedDocumentId: "",
    inviteParents: true,
    invitationMode: "app",
    invitedParentId: "recipient",
  },
};
function setup() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  const view = render(
    <QueryClientProvider client={client}>
      <EventInvitationsScreen />
    </QueryClientProvider>,
  );
  return {
    client,
    cleanup: () => {
      view.unmount();
      client.clear();
    },
  };
}
beforeEach(() => jest.clearAllMocks());
test("a failed inbox offers retry and does not pretend there are no invitations", async () => {
  jest
    .mocked(listEventInvitations)
    .mockRejectedValueOnce(new Error("unavailable"))
    .mockResolvedValue([]);
  const { cleanup } = setup();
  try {
    await screen.findByRole("button", { name: "Retry invitations" });
    expect(screen.queryByText(/No event invitations yet/)).toBeNull();
    fireEvent.press(screen.getByRole("button", { name: "Retry invitations" }));
    await screen.findByText(/No event invitations yet/);
    expect(screen.queryByRole("button", { name: "Accept event" })).toBeNull();
  } finally {
    cleanup();
  }
});
test("acceptance updates the scoped inbox with the persisted API response", async () => {
  const accepted = {
    ...event,
    invitation: {
      ...event.invitation!,
      state: "accepted" as const,
      version: 2,
    },
  };
  jest.mocked(listEventInvitations).mockResolvedValue([event]);
  jest.mocked(decideEventInvitation).mockResolvedValue(accepted);
  const { client, cleanup } = setup();
  try {
    fireEvent.press(
      await screen.findByRole("button", { name: "Accept event" }),
    );
    await screen.findByText("Invitation accepted");
    expect(decideEventInvitation).toHaveBeenCalledWith(
      "alex",
      event.id,
      { decision: "accept", version: 1 },
      "synthetic-decision",
    );
    await waitFor(() =>
      expect(
        client.getQueryData(["event-invitations", "recipient", "shared-group"]),
      ).toEqual([accepted]),
    );
    expect(screen.queryByRole("button", { name: "Decline event" })).toBeNull();
  } finally {
    cleanup();
  }
});
