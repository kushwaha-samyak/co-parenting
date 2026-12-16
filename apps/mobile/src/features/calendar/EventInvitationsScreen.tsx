import { FlatList, Text, View } from "react-native";
import { router } from "expo-router";
import { decideEventInvitation } from "@/api/client";
import { useAccount } from "@/features/auth/HostedGate";
import { hosted } from "@/features/auth/session";
import { Screen } from "@/ui/Screen";
import { Button } from "@/ui/Button";
import { useEventInvitations } from "./useEventInvitations";
import { useCareParentLabels } from "./useCareParentLabels";
import { EventInvitationCard } from "./EventInvitationCard";
export function EventInvitationsScreen() {
  const account = useAccount();
  const { invitations, onResponded } = useEventInvitations();
  const parentLabels = useCareParentLabels();
  return (
    <Screen title="Event invitations" onBack={() => router.back()}>
      {!hosted || !account ? (
        <Text className="px-5 py-4">
          Event invitations need a signed-in account and a shared group.
        </Text>
      ) : (
        <FlatList
          data={invitations.data ?? []}
          keyExtractor={(item) =>
            `${account.user.id}:${account.group.id}:${item.id}`
          }
          contentContainerStyle={{ padding: 20, gap: 24 }}
          refreshing={invitations.isRefetching}
          onRefresh={() => void invitations.refetch()}
          ListHeaderComponent={
            <View className="gap-3">
              <Text className="text-base leading-6 text-muted">
                Review shared events here. Your response does not change care or
                grant travel consent.
              </Text>
              {invitations.isPending ? (
                <Text>Loading event invitations…</Text>
              ) : null}
              {invitations.isError ? (
                <>
                  <Text accessibilityRole="alert">
                    Invitations could not be loaded. Your saved events are
                    unchanged.
                  </Text>
                  <Button
                    secondary
                    label="Retry invitations"
                    onPress={() => void invitations.refetch()}
                  />
                </>
              ) : null}
            </View>
          }
          ListEmptyComponent={
            invitations.isSuccess ? (
              <Text className="text-base leading-6 text-ink">
                No event invitations yet. A shared invitation from your
                co-parent will appear here.
              </Text>
            ) : null
          }
          renderItem={({ item }) => (
            <EventInvitationCard
              event={item}
              parentLabels={parentLabels}
              decide={(input, key) =>
                decideEventInvitation("alex", item.id, input, key)
              }
              onResponded={onResponded}
            />
          )}
        />
      )}
    </Screen>
  );
}
