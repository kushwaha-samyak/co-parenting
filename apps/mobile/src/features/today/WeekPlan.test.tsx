import { render, screen } from "@testing-library/react-native";
import { weekDates, WeekPlan } from "./WeekPlan";

const dates = weekDates("2026-12-15");
const owners = ["alex", "alex", "jordan", "jordan", "jordan", "alex", "alex"];
const days = dates.map((date, i) => ({ date, overnightParent: owners[i] }));
const labels = { alex: "You", jordan: "Jordan" };
const view = (props = {}) =>
  render(
    <WeekPlan
      today="2026-12-15"
      days={days}
      parentLabels={labels}
      titles={{ mine: "Dad", theirs: "Mum" }}
      {...props}
    />,
  );

test("the week runs Monday to Sunday, also across a year boundary", () => {
  expect(dates[0]).toBe("2026-12-14");
  expect(dates[6]).toBe("2026-12-20");
  expect(weekDates("2026-12-20")).toEqual(dates);
  expect(weekDates("2026-12-31")[6]).toBe("2027-01-03");
});
test("calls out Dad's days and Mum's days", () => {
  view();
  expect(screen.getByText("Dad’s days")).toBeTruthy();
  expect(screen.getByText("Mon, Tue, Sat, Sun")).toBeTruthy();
  expect(screen.getByText("Mum’s days")).toBeTruthy();
  expect(screen.getByText("Wed, Thu, Fri")).toBeTruthy();
  expect(
    screen.getByLabelText("Tuesday 15 December, today, with Dad"),
  ).toBeTruthy();
});
test("uses you and the co-parent's name until titles are chosen", () => {
  view({ titles: {} });
  expect(screen.getByText("Your days")).toBeTruthy();
  expect(screen.getByText("Jordan’s days")).toBeTruthy();
  expect(screen.queryByText(/Mum|Dad/)).toBeNull();
});
test("two parents with the same title stay distinguishable", () => {
  view({ titles: { mine: "Mum", theirs: "Mum" } });
  expect(screen.getByText("Your days")).toBeTruthy();
  expect(screen.getByText("Jordan’s days")).toBeTruthy();
});
test("days without reviewed care are never assigned to a parent", () => {
  view({ days: days.slice(0, 3) });
  expect(
    screen.getByLabelText("Sunday 20 December, care not set"),
  ).toBeTruthy();
  expect(screen.getByText("Mon, Tue")).toBeTruthy();
  expect(screen.getByText(/Some days are not available/)).toBeTruthy();
});
test("without a plan it says no days are set", () => {
  view({ days: [] });
  expect(screen.getByText(/No days are set yet/)).toBeTruthy();
  expect(screen.queryByText("Dad’s days")).toBeNull();
});
