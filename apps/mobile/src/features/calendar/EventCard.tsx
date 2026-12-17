import {
  calendarActorLabel,
  exportStateLabels,
  invitationStateLabels,
  participantLabel,
  type ParentLabels,
} from "./labels";
import { Text, View } from "react-native";
import type { components } from "@/api/openapi.gen";
import { ActionRow } from "@/ui/ActionRow";
import { StatusText } from "@/ui/StatusText";
export function EventCard({
  event,
  exportState,
  onOpen,
  parentLabels,
}: {
  event: components["schemas"]["CalendarEvent"];
  exportState?: components["schemas"]["CalendarExport"]["state"];
  onOpen?: () => void;
  parentLabels?: ParentLabels;
}) {
  const value = event.details;
  return (
    <View className="gap-3 rounded-2xl border border-line bg-white p-4">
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
      {value.durationMinutes ? (
        <Text className="text-muted">{value.durationMinutes} minutes</Text>
      ) : null}
      <Text className="text-muted">{participantLabel(value.participant, parentLabels)}</Text>
      {value.endDate !== value.date ? (
        <Text className="text-muted">
          {value.date} to {value.endDate}
        </Text>
      ) : null}
      {value.destination ? (
        <Text className="text-ink">Destination: {value.destination}</Text>
      ) : null}
      {value.notes ? (
        <Text
          className="leading-6 text-ink"
          numberOfLines={onOpen ? 3 : undefined}
        >
          {value.notes}
        </Text>
      ) : null}
      {event.review.concerns.map((concern) => (
        <Text key={concern} className="text-sm leading-5 text-muted">
          Recorded concern: {concern}
        </Text>
      ))}
      {exportState ? (
        <StatusText className="text-sm text-muted">
          {exportStateLabels[exportState]}
        </StatusText>
      ) : null}
      {event.invitation ? (
        <StatusText
          className="text-sm font-semibold text-forest"
        >
          {invitationStateLabels[event.invitation.state]}
        </StatusText>
      ) : null}
      {value.inviteParents && value.invitationMode !== "app" ? (
        <Text className="text-sm text-muted">
          Calendar invitation requested for {value.invitedParentEmail}.
          Acceptance does not change care or consent.
        </Text>
      ) : null}
      <Text className="text-xs text-muted">
        Added by {calendarActorLabel(event.createdBy)}
      </Text>
      {onOpen ? (
        <ActionRow
          label="View details"
          accessibilityLabel={`View details of ${value.title}`}
          onPress={onOpen}
        />
      ) : null}
    </View>
  );
}
