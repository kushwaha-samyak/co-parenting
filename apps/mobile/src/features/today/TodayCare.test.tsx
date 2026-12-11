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
