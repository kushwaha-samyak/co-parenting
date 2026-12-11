import { routeDate } from "./routeDate";

test.each([undefined, ["2026-12-18", "2026-12-19"], "2026-02-30", "bad", "1899-12-31", "2201-01-01"])("falls back for ambiguous or invalid date %s", value => {
 expect(routeDate(value, "2026-12-11")).toBe("2026-12-11");
});
test("preserves a valid selected date", () => {
 expect(routeDate("2026-12-18", "2026-12-11")).toBe("2026-12-18");
});
