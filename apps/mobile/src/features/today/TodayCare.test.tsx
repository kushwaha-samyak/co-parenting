import { render, screen } from "@testing-library/react-native";
import { TodayCare } from "./TodayCare";
import type { components } from "@/api/openapi.gen";
const month: components["schemas"]["CareMonth"] = {
  month: "2026-12",
  documentId: "one",
  timezone: "Australia/Melbourne",
  alexNights: 16,
  jordanNights: 15,
  days: [{ date: "2026-12-07", overnightParent: "alex" }],
  handovers: [
    {
      at: "2026-12-07T15:15:00+11:00",
      from: "jordan",
      to: "alex",
      location: "School",
      source: "Normal pattern",
    },
  ],
  calls: [],
};
test("keeps actual care with Jordan until the afternoon handover", () => {
  const { rerender } = render(
    <TodayCare
      month={month}
      date="2026-12-07"
      now={new Date("2026-12-07T04:14:00Z")}
    />,
  );
  expect(screen.getByText("With Jordan now")).toBeTruthy();
  expect(screen.getByText("School · Jordan → Alex")).toBeTruthy();
  rerender(
    <TodayCare
      month={month}
      date="2026-12-07"
      now={new Date("2026-12-07T04:15:00Z")}
    />,
  );
  expect(screen.getByText("With Alex now")).toBeTruthy();
  expect(screen.queryByText("With Jordan now")).toBeNull();
});
test("uses authorised parent labels instead of demo names in an authenticated home", () => {
  render(
    <TodayCare
      month={month}
      date="2026-12-07"
      now={new Date("2026-12-07T04:14:00Z")}
      parentLabels={{ alex: "you", jordan: "coparent@example.test" }}
    />,
  );
  expect(screen.getByText("With coparent@example.test now")).toBeTruthy();
  expect(screen.queryByText("With Jordan now")).toBeNull();
});

test.each([
  ["2026-12-04", "2026-12-04T01:00:00Z", "Handover in 3 days"],
  ["2026-12-06", "2026-12-06T01:00:00Z", "Handover tomorrow"],
  ["2026-12-07", "2026-12-07T01:00:00Z", "Handover today"],
])("leads with the next handover on %s", (date, now, headline) => {
  render(<TodayCare month={month} date={date} now={new Date(now)} />);
  expect(screen.getByRole("header", { name: headline })).toBeTruthy();
  expect(screen.getByText("Mon 7, 3:15 pm")).toBeTruthy();
});
test("does not invent a handover when none remains this month", () => {
  render(
    <TodayCare
      month={{ ...month, handovers: [] }}
      date="2026-12-07"
      now={new Date("2026-12-07T01:00:00Z")}
    />,
  );
  expect(screen.getByRole("header", { name: "With Alex now" })).toBeTruthy();
  expect(screen.queryByText(/^Handover/)).toBeNull();
  expect(screen.getByText("No more handovers in this month.")).toBeTruthy();
});

test("names the signed-in parent's own call plainly", () => {
  const calls = [{ at: "2026-12-08T18:00:00+11:00", parent: "alex" as const }];
  const props = { date: "2026-12-07", now: new Date("2026-12-07T01:00:00Z") };
  const { rerender } = render(
    <TodayCare
      {...props}
      month={{ ...month, calls }}
      parentLabels={{ alex: "You", jordan: "Jordan" }}
    />,
  );
  expect(screen.getByText(/^Your next call · Tue 8, 6:00 pm/)).toBeTruthy();
  rerender(
    <TodayCare
      {...props}
      month={{ ...month, calls }}
      parentLabels={{ alex: "Sam", jordan: "You" }}
    />,
  );
  expect(screen.getByText(/^Next call with Sam · Tue 8, 6:00 pm/)).toBeTruthy();
});
