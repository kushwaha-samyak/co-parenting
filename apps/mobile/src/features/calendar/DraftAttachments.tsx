import { useEffect } from "react";
import { Text, View } from "react-native";
import type { components } from "@/api/openapi.gen";
import { useFileTransfer } from "@/features/gallery/useFileTransfer";
import { FileReader } from "@/features/reader/FileReader";
import { Button } from "@/ui/Button";
import { AddAttachment, maxAttachments } from "./AddAttachment";
import { AttachmentRow } from "./AttachmentRow";

type FileRecord = components["schemas"]["FileRecord"];

/** Files chosen for an event that is not saved yet. They stay private until then. */
export function DraftAttachments({
  files,
  onAdd,
  onRemove,
  onBusy,
}: {
  files: FileRecord[];
  onAdd: (record: FileRecord) => void;
  onRemove: (id: string) => void;
  onBusy: (busy: boolean) => void;
}) {
  const transfer = useFileTransfer();
  const { busy } = transfer;
  useEffect(() => {
    onBusy(busy);
    return () => onBusy(false);
  }, [busy, onBusy]);
  return (
    <View className="gap-3">
      <Text className="font-semibold text-ink">Attachments</Text>
      {files.map((record) => (
        <View key={record.id}>
          <AttachmentRow
            record={record}
            disabled={busy}
            onOpen={() => void transfer.open(record, "inline")}
          />
          <Button
            variant="text"
            label={`Remove ${record.name}`}
            disabled={busy}
            onPress={() => onRemove(record.id)}
          />
        </View>
      ))}
      <FileReader transfer={transfer} />
      {files.length < maxAttachments ? (
        <AddAttachment
          transfer={transfer}
          note="Both parents can open attached files once you save the event. Until then they stay private in My records."
          onReady={onAdd}
        />
      ) : (
        <Text className="text-sm text-muted">
          An event can have up to {maxAttachments} attachments.
        </Text>
      )}
    </View>
  );
}
