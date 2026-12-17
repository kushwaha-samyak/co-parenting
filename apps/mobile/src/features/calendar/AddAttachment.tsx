import { useState } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import type { components } from "@/api/openapi.gen";
import { fileTypesHint } from "@/features/gallery/format";
import type { UploadSource } from "@/features/gallery/pickGalleryFile";
import type { useFileTransfer } from "@/features/gallery/useFileTransfer";
import { ActionRow } from "@/ui/ActionRow";
import { Button } from "@/ui/Button";

type FileRecord = components["schemas"]["FileRecord"];
export const maxAttachments = 10;

/** Uploads one file privately, then hands it over to be attached. */
export function AddAttachment({
  transfer,
  note,
  onReady,
}: {
  transfer: ReturnType<typeof useFileTransfer>;
  note: string;
  onReady: (record: FileRecord) => void;
}) {
  const [choosing, setChoosing] = useState(false);
  const pick = (source: UploadSource) => {
    setChoosing(false);
    void transfer.upload(source, undefined, "", onReady);
  };
  return (
    <View className="gap-3">
      <Button
        secondary
        label={choosing ? "Hide attachment choices" : "Add attachment"}
        accessibilityState={{ expanded: choosing }}
        disabled={transfer.busy}
        onPress={() => setChoosing(!choosing)}
      />
      {choosing ? (
        <View className="gap-1">
          <Text className="leading-6 text-ink">{note}</Text>
          <ActionRow label="Take a photo" onPress={() => pick("camera")} />
          <ActionRow
            label="Choose from photos"
            onPress={() => pick("photos")}
          />
          <ActionRow label="Choose a PDF, Word or Excel file" onPress={() => pick("files")} />
          <Text className="text-sm text-muted">{fileTypesHint}</Text>
        </View>
      ) : null}
      {transfer.cameraDenied ? (
        <Button
          secondary
          label="Open settings"
          onPress={() => void transfer.openSettings()}
        />
      ) : null}
      {transfer.canRetry ? (
        <Button
          secondary
          label="Retry last upload"
          disabled={transfer.busy}
          onPress={() => void transfer.retry()}
        />
      ) : null}
      {transfer.message ? (
        <Text accessibilityRole="alert" className="leading-6 text-ink">
          {transfer.message}
        </Text>
      ) : null}
      {transfer.busy ? (
        <ActivityIndicator accessibilityLabel="Working on file" />
      ) : null}
    </View>
  );
}
