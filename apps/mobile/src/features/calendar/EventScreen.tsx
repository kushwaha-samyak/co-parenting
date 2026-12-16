import { routeDate } from "./routeDate";
import { useState } from "react";
import { Alert, Text } from "react-native";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import * as Crypto from "expo-crypto";
import type { components } from "@/api/openapi.gen";
import {
  APIError,
  attachEventFile,
  checkEvent,
  listDocuments,
  saveEvent,
  listGroupMembers,
} from "@/api/client";
import { useAccount } from "@/features/auth/HostedGate";
import { hosted } from "@/features/auth/session";
import { Screen } from "@/ui/Screen";
import { Button } from "@/ui/Button";
import { DraftAttachments } from "./DraftAttachments";
import { EventEditor } from "./EventEditor";
import { useCareParentLabels } from "./useCareParentLabels";
import { familyDate } from "./familyClock";
type FileRecord = components["schemas"]["FileRecord"];

/**
 * Attaches files to a saved event and returns the names that were refused.
 * Unknown results are thrown, so the editor retries the same event safely.
 */
async function attachAll(eventId: string, files: FileRecord[]) {
  const refused: string[] = [];
  for (const file of files) {
    try {
      await attachEventFile(eventId, file.id);
    } catch (error) {
      if (!(error instanceof APIError) || error.status >= 500) throw error;
      refused.push(file.name);
    }
  }
  return refused;
}

export function EventScreen() {
  const [files, setFiles] = useState<FileRecord[]>([]);
  const [uploading, setUploading] = useState(false);
  const account = useAccount();
  const parentLabels = useCareParentLabels();
  const members = useQuery({
    queryKey: ["members", account?.group.id],
    enabled: hosted && !!account,
    queryFn: ({ signal }) => listGroupMembers(account!.group.id, signal),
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
    <Screen title="Add event" onBack={close}>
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
        </>
      ) : (
        <EventEditor
          parentLabels={parentLabels}
          otherParent={
            other
              ? {
                  id: other.id,
                  name: other.name || "Other member",
                }
              : undefined
          }
          date={routeDate(params.date, familyDate(new Date(), timezone))}
          timezone={timezone}
          check={(input, signal) => checkEvent("alex", input, signal)}
          save={async (input, key) => {
            const saved = await saveEvent("alex", input, key);
            const refused = await attachAll(saved.id, files);
            if (refused.length)
              Alert.alert(
                "Event saved without every attachment",
                `${refused.join(", ")} could not be attached. Open the event to try again.`,
              );
            void client.invalidateQueries({ queryKey: ["calendar-exports"] });
            return saved;
          }}
          makeCommandId={Crypto.randomUUID}
          attachmentNames={files.map((file) => file.name)}
          attachmentsBusy={uploading}
          attachments={
            account ? (
              <DraftAttachments
                files={files}
                onAdd={(file) =>
                  setFiles((current) => [
                    ...current.filter((item) => item.id !== file.id),
                    file,
                  ])
                }
                onRemove={(id) =>
                  setFiles((current) =>
                    current.filter((item) => item.id !== id),
                  )
                }
                onBusy={setUploading}
              />
            ) : (
              <Text className="leading-6 text-muted">
                Sign in to add attachments.
              </Text>
            )
          }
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
