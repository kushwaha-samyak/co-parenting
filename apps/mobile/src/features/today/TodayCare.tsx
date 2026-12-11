import { Text, View } from "react-native";
import type { components } from "@/api/openapi.gen";
type Month = components["schemas"]["CareMonth"];
function eventTime(at: string, timezone: string) {
  return new Intl.DateTimeFormat("en-AU", {
    timeZone: timezone,
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(at));
}
export function TodayCare({
  month,
  date,
  now,
  parentLabels,
}: {
  month: Month;
  date: string;
  now: Date;
  parentLabels?: Partial<Record<"alex" | "jordan", string>>;
}) {
  const name = (parent: string) =>
    parent !== "alex" && parent !== "jordan"
      ? "Parent name unavailable"
      : parentLabels
        ? (parentLabels[parent] ?? "Parent name unavailable")
        : parent === "alex"
          ? "Alex"
          : "Jordan";
  if (!month.documentId)
    return (
      <View className="gap-3">
        <Text className="text-xl font-semibold text-ink">
          Make room for a shared plan
        </Text>
        <Text className="leading-6 text-muted">
          Review and apply your parenting document to see care and handovers
          here. No schedule has been assumed.
        </Text>
      </View>
    );
  const day = month.days.find((item) => item.date === date);
  const nextToday = month.handovers.find(
    (item) =>
      item.at.slice(0, 10) === date && Date.parse(item.at) > now.getTime(),
  );
  const owner = nextToday?.from ?? day?.overnightParent;
  const next = month.handovers.find(
    (item) => Date.parse(item.at) > now.getTime(),
  );
  const call = month.calls.find((item) => Date.parse(item.at) >= now.getTime());
  return (
    <View className="gap-3">
      <Text className="text-sm font-semibold text-forest">
        CARE TODAY · {month.timezone}
      </Text>
      <Text className="text-2xl font-semibold text-ink">
        {owner ? `With ${name(owner)} now` : "Care is unavailable for today"}
      </Text>
      {next ? (
        <View className="gap-1">
          <Text className="font-semibold text-ink">
            Next handover · {eventTime(next.at, month.timezone)}
          </Text>
          <Text className="text-muted">
            {next.location} · {name(next.from)} → {name(next.to)}
          </Text>
        </View>
      ) : (
        <Text className="text-muted">No more handovers in this month.</Text>
      )}
      {call ? (
        <Text className="leading-6 text-muted">
          Next call with {name(call.parent)} ·{" "}
          {eventTime(call.at, month.timezone)}
        </Text>
      ) : null}
    </View>
  );
}
