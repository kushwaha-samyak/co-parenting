import { ActivityIndicator, ScrollView, Text, View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { decideEventInvitation, listEvents } from "@/api/client";
import { useAccount } from "@/features/auth/HostedGate";
import { Button } from "@/ui/Button";
import { Screen } from "@/ui/Screen";
import { EventAttachments } from "./EventAttachments";
import { EventDetails } from "./EventDetails";
import { EventInvitationCard } from "./EventInvitationCard";
import { routeDate } from "./routeDate";
import { useCalendarExports } from "./useCalendarExports";
import { useEventInvitations } from "./useEventInvitations";

export function EventDetailsScreen() {
  const account = useAccount();
  const { onResponded } = useEventInvitations();
  const exports = useCalendarExports();
  const params = useLocalSearchParams<{
    id?: string | string[];
    date?: string | string[];
  }>();
  const date = routeDate(params.date, "");
  const id = typeof params.id === "string" ? params.id : "";
  const month = date.slice(0, 7);
  const events = useQuery({
    queryKey: ["events", month],
    enabled: !!id && !!date,
    queryFn: ({ signal }) => listEvents("alex", month, signal),
  });
  // After a failed refresh, access can no longer be confirmed, so hide the copy.
  const event = events.isError
    ? undefined
    : events.data?.find((item) => item.id === id);
  function back() {
    if (router.canGoBack()) router.back();
    else
      router.replace(
        date ? { pathname: "/calendar", params: { date } } : "/calendar",
      );
  }
  return (
    <Screen title="Event details" onBack={back}>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 16 }}>
        {event ? (
          <>
            {event.invitation &&
            event.details.invitedParentId === account?.user.id ? (
              <EventInvitationCard
                event={event}
                decide={(input, key) =>
                  decideEventInvitation("alex", event.id, input, key)
                }
                onResponded={onResponded}
                renderEvent={(current) => (
                  <EventDetails
                    event={current}
                    exportState={exports.stateOf(event.id)}
                  />
                )}
              />
            ) : (
              <EventDetails
                event={event}
                exportState={exports.stateOf(event.id)}
              />
            )}
            <EventAttachments eventId={event.id} />
            <Text className="leading-6 text-muted">
              This event does not change care or give travel consent.
            </Text>
          </>
        ) : events.isError ? (
          <View className="gap-3">
            <Text accessibilityRole="alert" className="leading-6 text-ink">
              This event could not be loaded. Check your connection and try
              again.
            </Text>
            <Button
              secondary
              label="Retry event"
              disabled={events.isFetching}
              onPress={() => void events.refetch()}
            />
          </View>
        ) : events.isFetching ? (
          <ActivityIndicator accessibilityLabel="Loading event" />
        ) : (
          <Text accessibilityRole="alert" className="leading-6 text-ink">
            This event is not available. It may have changed, or you may no
            longer have access to it.
          </Text>
        )}
      </ScrollView>
    </Screen>
  );
}
