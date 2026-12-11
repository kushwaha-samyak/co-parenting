import type { components } from "@/api/openapi.gen";
import { familyDate } from "@/features/calendar/familyClock";
import { reviewedTime } from "@/features/calendar/careTime";
type Schemas = components["schemas"];
export function daysAfter(date: string, days: number) {
  const value = new Date(`${date}T12:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}
export function upcomingEvents(events: Schemas["CalendarEvent"][], now: Date) {
  return [...new Map(events.map((event) => [event.id, event])).values()]
    .filter(({ details }) => {
      const today = familyDate(now, details.timezone);
      if (details.endDate < today || details.date > daysAfter(today, 14))
        return false;
      if (details.date !== details.endDate || !details.time) return true;
      return (
        Date.parse(
          reviewedTime(`${details.date} ${details.time}`, details.timezone),
        ) >= now.getTime()
      );
    })
    .sort(
      (a, b) =>
        a.details.date.localeCompare(b.details.date) ||
        a.details.time.localeCompare(b.details.time) ||
        a.id.localeCompare(b.id),
    );
}
export function pendingInvitations(items: Schemas["Invitation"][], now: Date) {
  return items.filter(
    (item) =>
      item.status === "pending" && Date.parse(item.expiresAt) > now.getTime(),
  );
}
export function pendingCareRequests(
  items: Schemas["CareSwap"][],
  principal: string,
  now?: Date,
) {
  return [...new Map(items.map((item) => [item.id, item])).values()].filter(
    (item) =>
      item.status === "requested" &&
      item.recipient === principal &&
      (!now ||
        (item.date >= familyDate(now) &&
          item.date <= daysAfter(familyDate(now), 14))),
  );
}
