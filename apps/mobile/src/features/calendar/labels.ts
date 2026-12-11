export const parentNames = { alex: "Alex", jordan: "Jordan" };
export function careInstantLabel(value: string, timezone: string) {
  return new Intl.DateTimeFormat("en-AU", {
    timeZone: timezone,
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(value));
}

export function calendarActorLabel(value: string) {
 return value === "alex" ? "Alex" : value === "jordan" ? "Jordan" : "Workspace member";
}
