import { familyDate } from "./familyClock";
test("uses the family date across a device month/year boundary", () => {
  const instant = new Date("2027-01-01T00:30:00Z");
  expect(familyDate(instant, "Australia/Melbourne")).toBe("2027-01-01");
  expect(familyDate(instant, "America/Los_Angeles")).toBe("2026-12-31");
});
