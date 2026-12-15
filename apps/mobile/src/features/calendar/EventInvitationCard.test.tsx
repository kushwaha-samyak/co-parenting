import {
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";
import type { components } from "@/api/openapi.gen";
import { EventInvitationCard } from "./EventInvitationCard";
jest.mock("expo-router", () => ({ router: { push: jest.fn() } }));
jest.mock("expo-crypto", () => ({ randomUUID: () => "stable-decision" }));
const event: components["schemas"]["CalendarEvent"] = {
  id: "synthetic-event",
  createdAt: "2027-04-01T00:00:00Z",
  createdBy: "parent-a",
  review: { documentId: "", concerns: [], confirmationRequired: false },
  invitation: {
    state: "pending",
    version: 1,
    expiresAt: "2027-04-04T05:00:00Z",
  },
  details: {
    kind: "Other",
    title: "Synthetic invitation",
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
    invitedParentId: "parent-b",
  },
};
test("uncertain acceptance freezes the choice and retries the original decision identity", async () => {
  const accepted = {
    ...event,
    invitation: {
      ...event.invitation!,
      state: "accepted" as const,
      version: 2,
    },
  };
  const decide = jest
    .fn()
    .mockRejectedValueOnce(new Error("network unavailable"))
    .mockResolvedValue(accepted);
  const changed = jest.fn();
  render(
    <EventInvitationCard event={event} decide={decide} onResponded={changed} />,
  );
  fireEvent.press(screen.getByRole("button", { name: "Accept event" }));
  await screen.findByRole("button", { name: "Retry acceptance" });
  expect(screen.getByRole("button", { name: "Decline event" })).toBeDisabled();
  fireEvent.press(screen.getByRole("button", { name: "Retry acceptance" }));
  await waitFor(() => expect(changed).toHaveBeenCalledWith(accepted));
  expect(decide.mock.calls[0]).toEqual(decide.mock.calls[1]);
  expect(decide).toHaveBeenCalledWith(
    { decision: "accept", version: 1 },
    "stable-decision",
  );
  expect(screen.getByText("Invitation accepted")).toBeOnTheScreen();
  expect(screen.queryByRole("button", { name: "Accept event" })).toBeNull();
  expect(screen.queryByText(/undefined/)).toBeNull();
});
test("declining records a decline and never turns it into calendar acceptance", async () => {
  const declined = {
    ...event,
    invitation: {
      ...event.invitation!,
      state: "declined" as const,
      version: 2,
    },
  };
  const decide = jest.fn().mockResolvedValue(declined);
  render(
    <EventInvitationCard
      event={event}
      decide={decide}
      onResponded={jest.fn()}
    />,
  );
  fireEvent.press(screen.getByRole("button", { name: "Decline event" }));
  await screen.findByText("Invitation declined");
  expect(decide).toHaveBeenCalledWith(
    { decision: "decline", version: 1 },
    "stable-decision",
  );
  expect(screen.queryByText("Google Calendar accepted this event")).toBeNull();
});
