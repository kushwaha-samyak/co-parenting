import { fireEvent, render, screen } from "@testing-library/react-native";
import { CareCalendar } from "./CareCalendar";
import type { components } from "@/api/openapi.gen";
const month: components["schemas"]["CareMonth"] = {
  month: "2026-12",
  timezone: "Australia/Melbourne",
  documentId: "reviewed-one",
  alexNights: 16,
  jordanNights: 15,
  days: Array.from({ length: 31 }, (_, i) => ({
    date: `2026-12-${String(i + 1).padStart(2, "0")}`,
    overnightParent: i < 7 ? "alex" : "jordan",
  })),
  handovers: [
    {
      at: "2026-12-07T15:15:00+11:00",
      from: "jordan",
      to: "alex",
      location: "School",
      source: "Normal pattern",
    },
  ],
  calls: [{ at: "2026-12-07T18:00:00+11:00", parent: "jordan" }],
};
test("shows reviewed care and the selected day handover and call in family time", () => {
  const onSelect = jest.fn();
  const { rerender } = render(
    <CareCalendar
      month={month}
      selectedDate="2026-12-01"
      onSelect={onSelect}
    />,
  );
  fireEvent.press(
    screen.getByRole("button", {
      name: "7 December 2026, Alex overnight, handover, call",
    }),
  );
  expect(onSelect).toHaveBeenCalledWith("2026-12-07");
  rerender(
    <CareCalendar
      month={month}
      selectedDate="2026-12-07"
      onSelect={onSelect}
    />,
  );
  expect(screen.getByText("Alex · 16 nights")).toBeTruthy();
  expect(screen.getByText("15:15 · Jordan → Alex")).toBeTruthy();
  expect(screen.getByText("18:00 · Call with Jordan")).toBeTruthy();
  expect(screen.getByText("School · Normal pattern")).toBeTruthy();
});
test("does not invent care or totals before a reviewed document is applied", () => {
  render(
    <CareCalendar
      month={{
        ...month,
        documentId: "",
        timezone: "",
        alexNights: 0,
        jordanNights: 0,
        days: month.days.map((day) => ({ ...day, overnightParent: "" })),
        handovers: [],
        calls: [],
      }}
      selectedDate="2026-12-01"
      onSelect={jest.fn()}
    />,
  );
  expect(screen.getByText("No applied care rules yet")).toBeTruthy();
  expect(screen.queryByText("Alex · 0 nights")).toBeNull();
  expect(
    screen.getByRole("button", { name: "1 December 2026, care not set" }),
  ).toBeTruthy();
});

test("marks shared events on every covered day without inventing overnight care", () => {
  const event: components["schemas"]["CalendarEvent"] = {
    id: "event-one",
    createdAt: "2026-12-01T00:00:00Z",
    createdBy: "alex",
    review: { documentId: "", concerns: [], confirmationRequired: false },
    details: {
      kind: "School",
      title: "School concert",
      date: "2026-12-07",
      endDate: "2026-12-07",
      time: "16:00",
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
  render(
    <CareCalendar
      month={month}
      selectedDate="2026-12-07"
      onSelect={jest.fn()}
      events={[event]}
    />,
  );
  expect(
    screen.getByRole("button", {
      name: "7 December 2026, Alex overnight, handover, call, 1 event",
    }),
  ).toBeTruthy();
  expect(
    screen.getByRole("button", { name: "6 December 2026, Alex overnight" }),
  ).toBeTruthy();
});


test("authorised parent labels describe totals, day selection and handovers consistently", () => {
  render(<CareCalendar month={month} selectedDate="2026-12-07" onSelect={jest.fn()} parentLabels={{ alex: "You", jordan: "Other parent" }} />);
  expect(screen.getByText("You · 16 nights")).toBeVisible();
  expect(screen.getByText("15:15 · Other parent → You")).toBeVisible();
  expect(screen.getByRole("button", { name: "7 December 2026, You overnight, handover, call" })).toBeVisible();
  expect(screen.queryByText(/Alex/)).toBeNull();
});
