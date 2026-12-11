import { calendarActorLabel } from "./labels";
import { Text, View } from "react-native";
import type { components } from "@/api/openapi.gen";
import { participants } from "./EventEditor";
export function EventCard({
  event,
}: {
  event: components["schemas"]["CalendarEvent"];
}) {
  const value = event.details;
  return (
    <View className="gap-3 rounded-3xl bg-white p-5">
      <Text className="text-sm font-semibold text-forest">
        {value.kind} · shared event
      </Text>
      <Text
        accessibilityRole="header"
        className="text-xl font-semibold text-ink"
      >
        {value.title}
      </Text>
      <Text className="leading-6 text-ink">
        {value.time || "All day"} · {value.timezone}
      </Text>
      <Text className="text-muted">{participants[value.participant]}</Text>
      {value.endDate !== value.date ? (
        <Text className="text-muted">
          {value.date} to {value.endDate}
        </Text>
      ) : null}
      {value.destination ? (
        <Text className="text-ink">Destination: {value.destination}</Text>
      ) : null}
      {value.notes ? (
        <Text className="leading-6 text-ink">{value.notes}</Text>
      ) : null}
      {event.review.concerns.map((concern) => (
        <Text key={concern} className="text-sm leading-5 text-muted">
          Recorded concern: {concern}
        </Text>
      ))}
      <Text className="text-xs text-muted">
        Added by {calendarActorLabel(event.createdBy)}
      </Text>
    </View>
  );
}
