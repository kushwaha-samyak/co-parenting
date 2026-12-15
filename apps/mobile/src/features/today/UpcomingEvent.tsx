import { Pressable, Text, View } from "react-native";
import { router } from "expo-router";
import type { components } from "@/api/openapi.gen";
import { familyDate } from "@/features/calendar/familyClock";

type Event = components["schemas"]["CalendarEvent"];

function format(date: string, options: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat("en-AU", {
    ...options,
    timeZone: "UTC",
  }).format(new Date(`${date}T12:00:00Z`));
}

export function UpcomingEvent({
  event: { details },
  now,
  timezone,
  first,
}: {
  event: Event;
  now: Date;
  timezone: string;
  first: boolean;
}) {
  const today = familyDate(now, details.timezone);
  const when = [
    details.date < today ? "Ongoing" : details.date === today ? "Today" : "",
    details.time || "All day",
  ]
    .filter(Boolean)
    .join(", ");
  const summary = [
    when,
    details.kind,
    details.endDate !== details.date
      ? `until ${format(details.endDate, { day: "numeric", month: "short" })}`
      : "",
    details.timezone !== timezone ? details.timezone : "",
  ]
    .filter(Boolean)
    .join(" · ");
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${details.title}, ${format(details.date, { weekday: "long", day: "numeric", month: "long" })}, ${summary}`}
      accessibilityHint="Opens this day in the calendar"
      onPress={() =>
        router.push({
          pathname: "/calendar",
          params: { date: details.date, opened: String(Date.now()) },
        })
      }
      className={`min-h-14 flex-row items-center gap-3.5 py-2 ${first ? "" : "border-t border-muted/20"}`}
      style={({ pressed }) => ({ opacity: pressed ? 0.65 : 1 })}
    >
      <View className="min-w-10 items-center">
        <Text className="text-xs text-muted">
          {format(details.date, { weekday: "short" })}
        </Text>
        <Text className="font-semibold text-xl text-ink">
          {format(details.date, { day: "numeric" })}
        </Text>
      </View>
      <View className="flex-1">
        <Text className="font-semibold text-base text-ink">
          {details.title}
        </Text>
        <Text className="text-sm text-muted">{summary}</Text>
      </View>
    </Pressable>
  );
}
