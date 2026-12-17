import type { ReactNode } from "react";
import { Text, View } from "react-native";
import type { components } from "@/api/openapi.gen";
import { useAccount } from "@/features/auth/HostedGate";
import { usePersonLabel } from "@/features/groups/usePersonLabel";
import { StatusText } from "@/ui/StatusText";
import {
  calendarDateLabel,
  careInstantLabel,
  exportStateLabels,
  invitationStateLabels,
  participantLabel,
  travelScopes,
} from "./labels";
import { ItineraryView } from "./ItineraryView";
import { travelSteps } from "./travelChecklist";
import { useCareParentLabels } from "./useCareParentLabels";

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View className="gap-1">
      <Text className="text-sm text-muted">{label}</Text>
      {children}
    </View>
  );
}
const valueStyle = "text-base leading-6 text-ink";

export function EventDetails({
  event,
  exportState,
}: {
  event: components["schemas"]["CalendarEvent"];
  exportState?: components["schemas"]["CalendarExport"]["state"];
}) {
  const account = useAccount();
  const personLabel = usePersonLabel();
  const parentLabels = useCareParentLabels();
  const value = event.details;
  const addedBy =
    event.createdBy === account?.user.id ? "You" : personLabel(event.createdBy);
  return (
    <View className="gap-5 rounded-3xl bg-white p-5">
      <View className="gap-1">
        <Text className="text-sm font-semibold text-forest">{value.kind}</Text>
        <Text
          accessibilityRole="header"
          className="text-2xl font-semibold text-ink"
        >
          {value.title}
        </Text>
      </View>
      <Detail label="When">
        <Text className={valueStyle}>
          {calendarDateLabel(value.date)}
          {value.endDate !== value.date
            ? ` to ${calendarDateLabel(value.endDate)}`
            : ""}
        </Text>
        <Text className={valueStyle}>
          {value.time || "All day"}
          {value.durationMinutes ? ` · ${value.durationMinutes} minutes` : ""}
        </Text>
        <Text className="text-sm text-muted">{value.timezone}</Text>
      </Detail>
      <Detail label="Who is going">
        <Text className={valueStyle}>
          {participantLabel(value.participant, parentLabels)}
        </Text>
      </Detail>
      {value.destination ? (
        <Detail label="Destination">
          {value.itinerary ? (
            <ItineraryView stops={value.itinerary} />
          ) : (
            <Text className={valueStyle}>{value.destination}</Text>
          )}
          {value.travelScope ? (
            <Text className={valueStyle}>{travelScopes[value.travelScope]}</Text>
          ) : null}
        </Detail>
      ) : null}
      {value.kind === "Travel" ? (
        <Detail label="Travel checklist when this was saved">
          {[
            {
              step: "itinerary",
              label: "Stay details and itinerary shared",
              done: value.itineraryShared,
            },
            ...travelSteps(value.travelScope).map((item) => ({
              ...item,
              done: !!value.travelChecklist?.includes(item.step),
            })),
          ].map(({ step, label, done }) => (
            <Text
              key={step}
              accessibilityLabel={`${label}: ${done ? "ticked" : "not ticked"}`}
              className={valueStyle}
            >
              {done ? "☑" : "☐"} {label}
            </Text>
          ))}
        </Detail>
      ) : null}
      {event.review.concerns.length ? (
        <Detail label="Concerns recorded when this was saved">
          {event.review.concerns.map((concern) => (
            <Text key={concern} className={valueStyle}>
              {concern}
            </Text>
          ))}
        </Detail>
      ) : null}
      {value.notes ? (
        <Detail label="Notes">
          <Text className={valueStyle}>{value.notes}</Text>
        </Detail>
      ) : null}
      {event.invitation ? (
        <Detail label="Invitation">
          <StatusText className={valueStyle}>
            {invitationStateLabels[event.invitation.state]}
          </StatusText>
        </Detail>
      ) : null}
      {exportState ? (
        <Detail label="Your Google Calendar">
          <StatusText className={valueStyle}>
            {exportStateLabels[exportState]}
          </StatusText>
        </Detail>
      ) : null}
      <Detail label="Added by">
        <Text className={valueStyle}>
          {addedBy} · {careInstantLabel(event.createdAt, value.timezone)}
        </Text>
      </Detail>
    </View>
  );
}
