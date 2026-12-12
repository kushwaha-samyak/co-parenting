import { ActivityIndicator, Modal, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import type { components } from "@/api/openapi.gen";
import { FileActions } from "@/features/groups/FileActions";
import { usePersonLabel } from "@/features/groups/usePersonLabel";
import { Button } from "@/ui/Button";
import { Thumbnail } from "./Thumbnail";
import { fileDate, fileKind, fileSize } from "./format";
import type { useFileTransfer } from "./useFileTransfer";

type FileRecord = components["schemas"]["FileRecord"];

export function FileDetail({
  record,
  transfer,
  onClose,
}: {
  record?: FileRecord;
  transfer: ReturnType<typeof useFileTransfer>;
  onClose: () => void;
}) {
  const personLabel = usePersonLabel();
  return (
    <Modal visible={!!record} animationType="slide" onRequestClose={onClose} accessibilityViewIsModal>
      <SafeAreaView className="flex-1 bg-paper">
        {record ? (
          <ScrollView contentContainerStyle={{ padding: 20, gap: 16 }}>
            <View className="aspect-video w-full overflow-hidden rounded-2xl">
              <Thumbnail record={record} />
            </View>
            <View className="gap-1">
              <Text accessibilityRole="header" className="text-2xl font-semibold text-ink">
                {record.name}
              </Text>
              <Text className="text-base text-muted">
                {fileKind(record.contentType)} · {fileSize(record.size)} · Added {fileDate(record.createdAt)}
              </Text>
              <Text className="text-base text-muted">Added by {personLabel(record.ownerId)}</Text>
            </View>
            {transfer.message ? <Text accessibilityRole="alert">{transfer.message}</Text> : null}
            {transfer.busy ? <ActivityIndicator accessibilityLabel="Working on file" /> : null}
            {record.status === "ready" ? (
              <View className="gap-3">
                <Button label="Open" disabled={transfer.busy} onPress={() => void transfer.open(record, "inline")} />
                <Button secondary label="Download" disabled={transfer.busy} onPress={() => void transfer.open(record, "attachment")} />
                <FileActions record={record} />
              </View>
            ) : (
              <View className="gap-3">
                <Text>This upload has not finished. Resume it with the same file.</Text>
                <Button label="Resume upload" disabled={transfer.busy} onPress={() => void transfer.resume(record)} />
                <Button secondary label="Check saved upload" disabled={transfer.busy} onPress={() => void transfer.checkSaved(record)} />
              </View>
            )}
            <Button secondary label="Close" onPress={onClose} />
          </ScrollView>
        ) : null}
      </SafeAreaView>
    </Modal>
  );
}
