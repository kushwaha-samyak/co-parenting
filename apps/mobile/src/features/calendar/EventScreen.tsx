import { routeDate } from "./routeDate";
import { Text } from "react-native";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import * as Crypto from "expo-crypto";
import {
  checkEvent,
  listDocuments,
  saveEvent,
  listGroupMembers,
  getCalendarConnection,
} from "@/api/client";
import { useAccount } from "@/features/auth/HostedGate";
import { hosted } from "@/features/auth/session";
import { Screen } from "@/ui/Screen";
import { Button } from "@/ui/Button";
import { EventEditor } from "./EventEditor";
import { useCareParentLabels } from "./useCareParentLabels";
import { familyDate } from "./familyClock";
export function EventScreen() {
  const account = useAccount();
  const parentLabels = useCareParentLabels();
  const members = useQuery({
    queryKey: ["members", account?.group.id],
    enabled: hosted && !!account,
    queryFn: ({ signal }) => listGroupMembers(account!.group.id, signal),
  });
  const connection = useQuery({
    queryKey: ["calendar-connection", account?.user.id, account?.group.id],
    enabled: hosted && !!account,
    queryFn: ({ signal }) => getCalendarConnection(signal),
  });
  const other =
    members.data?.length === 2
      ? members.data.find((member) => member.id !== account?.user.id)
      : undefined;
  const params = useLocalSearchParams<{ date?: string | string[] }>();
  const client = useQueryClient();
  const library = useQuery({
    queryKey: ["documents"],
    queryFn: ({ signal }) => listDocuments("alex", signal),
  });
  const timezone =
    library.data?.documents.find(
      (item) => item.id === library.data?.appliedDocumentId,
    )?.rules.timezone ?? "Australia/Melbourne";
  function close() {
    if (router.canGoBack()) router.back();
    else router.replace("/calendar");
  }
  return (
    <Screen title="Add event">
      <Stack.Screen options={{ gestureEnabled: false }} />
      {library.isPending ? (
        <Text>Loading reviewed rules…</Text>
      ) : library.isError ? (
        <>
          <Text accessibilityRole="alert">
            Reviewed rules could not be loaded. Retry before adding this event.
          </Text>
          <Button
            label="Retry reviewed rules"
            onPress={() => {
              void library.refetch();
            }}
          />
          <Button secondary label="Back to calendar" onPress={close} />
        </>
      ) : (
        <EventEditor
        parentLabels={parentLabels}
          otherParent={
            other
              ? {
                  id: other.id,
                  email: other.email,
                  name: other.name || other.email,
                }
              : undefined
          }
          inviteAvailable={connection.data?.state === "connected"}
          date={routeDate(params.date, familyDate(new Date(), timezone))}
          timezone={timezone}
          check={(input, signal) => checkEvent("alex", input, signal)}
          save={async (input, key) => {
            const saved = await saveEvent("alex", input, key);
            void client.invalidateQueries({ queryKey: ["calendar-exports"] });
            return saved;
          }}
          makeCommandId={Crypto.randomUUID}
          onCancel={close}
          onSaved={() => {
            void client.invalidateQueries({ queryKey: ["events"] });
            close();
          }}
        />
      )}
    </Screen>
  );
}
