import { reviewedTime, localCareTime } from "./careTime";

test("converts reviewed family wall time using the date-specific offset", () => {
  expect(reviewedTime("2026-12-24 15:00", "Australia/Melbourne")).toBe(
    "2026-12-24T15:00:00+11:00",
  );
  expect(reviewedTime("2026-07-24 15:00", "Australia/Melbourne")).toBe(
    "2026-07-24T15:00:00+10:00",
  );
  expect(localCareTime("2026-12-24T04:00:00Z", "Australia/Melbourne")).toBe(
    "2026-12-24 15:00",
  );
});

test.each([
  "2026-10-04 02:30",
  "2026-04-05 02:30",
  "2026-02-30 15:00",
  "2026-12-24 25:00",
])("rejects nonexistent, repeated or invalid family time %s", (value) => {
  expect(() => reviewedTime(value, "Australia/Melbourne")).toThrow(
    "Choose a valid, unambiguous time in the family timezone.",
  );
});
