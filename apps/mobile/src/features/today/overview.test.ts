import {
  upcomingEvents,
  pendingInvitations,
  pendingCareRequests,
} from "./overview";
import type { components } from "@/api/openapi.gen";
type Event = components["schemas"]["CalendarEvent"];
const now = new Date("2026-12-31T05:00:00Z");
function event(id: string, date: string, time = "", endDate = date): Event {
  return {
    id,
    createdAt: now.toISOString(),
    createdBy: "one",
    review: { documentId: "", concerns: [], confirmationRequired: false },
    details: {
      kind: "Reminder",
      title: id,
      date,
      endDate,
      time,
      timezone: "Australia/Melbourne",
      participant: "both",
      notes: "",
      destination: "",
      travelScope: "",
      itineraryShared: false,
      confirmed: false,
      checkedDocumentId: "",
    },
  };
}
test("shows remaining events across the year boundary without duplicates or past timed reminders", () => {
  const future = event("School bag", "2027-01-01", "09:00");
  const result = upcomingEvents(
    [
      event("Past", "2026-12-31", "15:00"),
      future,
      future,
      event("Ongoing trip", "2026-12-28", "", "2027-01-02"),
      event("All day", "2026-12-31"),
      event("Too far", "2027-02-01"),
    ],
    now,
  );
  expect(result.map((item) => item.id)).toEqual([
    "Ongoing trip",
    "All day",
    "School bag",
  ]);
});
test("uses each event timezone and keeps a multi-day event after its first day start time", () => {
  expect(
    upcomingEvents(
      [event("Trip", "2026-12-30", "09:00", "2027-01-02")],
      now,
    ).map((item) => item.id),
  ).toEqual(["Trip"]);
  const west = event("Still tomorrow", "2026-12-30", "23:30");
  west.details.timezone = "America/Los_Angeles";
  expect(
    upcomingEvents([west], new Date("2026-12-31T06:00:00Z")).map(
      (item) => item.id,
    ),
  ).toEqual(["Still tomorrow"]);
});
test("only counts unexpired pending invitations and decisions addressed to the current principal", () => {
  const base = {
    id: "invite",
    groupId: "g",
    groupName: "Our family",
    email: "p@example.test",
    status: "pending" as const,
    expiresAt: "2027-01-01T00:00:00Z",
  };
  expect(
    pendingInvitations(
      [
        base,
        { ...base, id: "expired", expiresAt: now.toISOString() },
        { ...base, id: "accepted", status: "accepted" },
      ],
      now,
    ).map((item) => item.id),
  ).toEqual(["invite"]);
  const swap = {
    id: "s",
    recipient: "one",
    status: "requested",
  } as components["schemas"]["CareSwap"];
  expect(
    pendingCareRequests(
      [
        swap,
        { ...swap, id: "foreign", recipient: "two" },
        { ...swap, id: "done", status: "agreed" },
      ],
      "one",
    ).map((item) => item.id),
  ).toEqual(["s"]);
});
