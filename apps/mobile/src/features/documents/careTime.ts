const invalidTime = () =>
  new Error("Choose a valid, unambiguous time in the family timezone.");
function wallParts(value: Date, timezone: string) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(value);
  const part = (name: string) =>
    parts.find((item) => item.type === name)?.value;
  return `${part("year")}-${part("month")}-${part("day")} ${part("hour")}:${part("minute")}`;
}
export function localCareTime(value: string, timezone: string) {
  return wallParts(new Date(value), timezone);
}
export function reviewedTime(value: string, timezone: string) {
  if (!/^\d{4}-\d{2}-\d{2} ([01]\d|2[0-3]):[0-5]\d$/.test(value))
    throw invalidTime();
  const nominal = new Date(value.replace(" ", "T") + ":00Z");
  if (
    !Number.isFinite(nominal.getTime()) ||
    nominal.toISOString().slice(0, 16).replace("T", " ") !== value
  )
    throw invalidTime();
  try {
    const offsets = new Set<number>();
    for (const hours of [-36, 0, 36]) {
      const probe = new Date(nominal.getTime() + hours * 3600000);
      const local = wallParts(probe, timezone);
      offsets.add(
        (Date.parse(local.replace(" ", "T") + ":00Z") - probe.getTime()) /
          60000,
      );
    }
    const matches = [...offsets].filter(
      (offset) =>
        wallParts(new Date(nominal.getTime() - offset * 60000), timezone) ===
        value,
    );
    if (matches.length !== 1) throw invalidTime();
    const offset = matches[0];
    const absolute = Math.abs(offset);
    return `${value.replace(" ", "T")}:00${offset >= 0 ? "+" : "-"}${String(Math.floor(absolute / 60)).padStart(2, "0")}:${String(absolute % 60).padStart(2, "0")}`;
  } catch {
    throw invalidTime();
  }
}
