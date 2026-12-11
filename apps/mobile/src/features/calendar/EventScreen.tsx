import { routeDate } from "./routeDate";
import { Text } from "react-native";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import * as Crypto from "expo-crypto";
import { checkEvent, listDocuments, saveEvent } from "@/api/client";
import { Screen } from "@/ui/Screen";
import { Button } from "@/ui/Button";
import { EventEditor } from "./EventEditor";
import { familyDate } from "./familyClock";
export function EventScreen() {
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
          date={routeDate(params.date, familyDate(new Date(), timezone))}
          timezone={timezone}
          check={(input, signal) => checkEvent("alex", input, signal)}
          save={(input, key) => saveEvent("alex", input, key)}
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
