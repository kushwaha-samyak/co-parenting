import { render, screen } from "@testing-library/react-native";
import type { components } from "@/api/openapi.gen";
import { EventCard } from "./EventCard";
const event: components["schemas"]["CalendarEvent"] = {
  id: "synthetic",
  createdAt: "2027-04-04T00:00:00Z",
  createdBy: "alex",
  review: { documentId: "", concerns: [], confirmationRequired: false },
  details: {
    kind: "School",
    title: "School meeting",
    date: "2027-04-04",
    endDate: "2027-04-04",
    time: "15:00",
    timezone: "Australia/Melbourne",
    durationMinutes: 45,
    participant: "both",
    notes: "",
    destination: "",
    travelScope: "",
    itineraryShared: false,
    confirmed: false,
    checkedDocumentId: "",
  },
};
test("reopened event distinguishes app persistence from provider acknowledgement", () => {
  const { rerender } = render(
    <EventCard event={event} exportState="pending" />,
  );
  expect(screen.getByText("Google Calendar sync pending")).toBeOnTheScreen();
  expect(screen.getByText("45 minutes")).toBeOnTheScreen();
  expect(screen.queryByText("Google Calendar accepted this event")).toBeNull();
  rerender(<EventCard event={event} exportState="done" />);
  expect(
    screen.getByText("Google Calendar accepted this event"),
  ).toBeOnTheScreen();
});
