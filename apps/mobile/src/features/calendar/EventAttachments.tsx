import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ActivityIndicator, Text, View } from "react-native";
import { APIError, attachEventFile, listEventAttachments } from "@/api/client";
import type { components } from "@/api/openapi.gen";
import { useAccount } from "@/features/auth/HostedGate";
import { useFileTransfer } from "@/features/gallery/useFileTransfer";
import { FileReader } from "@/features/reader/FileReader";
import { Button } from "@/ui/Button";
import { AddAttachment, maxAttachments } from "./AddAttachment";
import { AttachmentRow } from "./AttachmentRow";

type FileRecord = components["schemas"]["FileRecord"];

/** Files attached to a saved event. Access is checked again each time one opens. */
export function EventAttachments({ eventId }: { eventId: string }) {
  const account = useAccount();
  return (
    <View className="gap-3 rounded-3xl bg-white p-5">
      <Text
        accessibilityRole="header"
        className="text-lg font-semibold text-ink"
      >
        Attachments
      </Text>
      {account ? (
        <Attached
          key={`${account.user.id}:${account.group.id}:${eventId}`}
          eventId={eventId}
          scope={[account.user.id, account.group.id]}
        />
      ) : (
        <Text className="leading-6 text-muted">
          Sign in to add or open attachments.
        </Text>
      )}
    </View>
  );
}

function Attached({ eventId, scope }: { eventId: string; scope: string[] }) {
  const client = useQueryClient();
  const transfer = useFileTransfer();
  const queryKey = ["event-attachments", ...scope, eventId];
  const files = useQuery({
    queryKey,
    queryFn: ({ signal }) => listEventAttachments(eventId, signal),
  });
  const attach = useMutation({
    mutationFn: (record: FileRecord) => attachEventFile(eventId, record.id),
    onSuccess: () => client.invalidateQueries({ queryKey }),
  });
  // After a failed refresh, access can no longer be confirmed, so hide the copy.
  const records = files.isError ? [] : (files.data ?? []);
  const busy = transfer.busy || attach.isPending;
  return (
    <>
      {files.isPending ? (
        <ActivityIndicator accessibilityLabel="Loading attachments" />
      ) : files.isError ? (
        <>
          <Text accessibilityRole="alert" className="leading-6 text-ink">
            Attachments could not be loaded.
          </Text>
          <Button
            secondary
            label="Retry attachments"
            disabled={files.isFetching}
            onPress={() => void files.refetch()}
          />
        </>
      ) : records.length ? (
        records.map((record) => (
          <AttachmentRow
            key={record.id}
            record={record}
            disabled={busy}
            onOpen={() => void transfer.open(record, "inline")}
          />
        ))
      ) : (
        <Text className="text-muted">No attachments yet.</Text>
      )}
      <FileReader transfer={transfer} />
      {attach.isError ? (
        <>
          <Text accessibilityRole="alert" className="leading-6 text-ink">
            {attach.variables.name} was uploaded but may not be attached.{" "}
            {attach.error instanceof APIError ? attach.error.message : ""}
          </Text>
          <Button
            secondary
            label={`Retry attaching ${attach.variables.name}`}
            onPress={() => attach.mutate(attach.variables)}
          />
        </>
      ) : null}
      {files.isSuccess && records.length < maxAttachments ? (
        <AddAttachment
          transfer={transfer}
          note="Both parents can open files you attach here."
          onReady={(record) => attach.mutate(record)}
        />
      ) : null}
    </>
  );
}
