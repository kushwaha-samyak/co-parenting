import { ActivityIndicator, ScrollView, Text, View } from "react-native";
import { ModalFrame } from "@/ui/ModalFrame";
import type { components } from "@/api/openapi.gen";
import { FileActions, type FileShortcut } from "@/features/groups/FileActions";
import { useAccount } from "@/features/auth/HostedGate";
import { usePersonLabel } from "@/features/groups/usePersonLabel";
import { FileReader } from "@/features/reader/FileReader";
import { Button } from "@/ui/Button";
import { Thumbnail } from "./Thumbnail";
import { fileDate, fileKind, fileSize } from "./format";
import type { useFileTransfer } from "./useFileTransfer";

type FileRecord = components["schemas"]["FileRecord"];

export function FileDetail({
  record,
  transfer,
  onClose,
  action,
  onShare,
}: {
  record?: FileRecord;
  transfer: ReturnType<typeof useFileTransfer>;
  onClose: () => void;
  action?: FileShortcut;
  onShare: () => void;
}) {
  const personLabel = usePersonLabel();
  const account = useAccount();
  return (
    <ModalFrame visible={!!record} onClose={onClose}>
      {record ? (
        <ScrollView contentContainerStyle={{ padding: 20, gap: 16 }}>
          {action ? (
            <View className="flex-row items-center justify-between">
              <Text
                accessibilityRole="header"
                className="text-2xl font-semibold text-ink"
              >
                {action === "share" ? "Share file" : "Delete file"}
              </Text>
              <Button variant="text" label="Done" onPress={onClose} />
            </View>
          ) : null}
          {!action ? (
            <View className="aspect-video w-full overflow-hidden rounded-2xl">
              <Thumbnail record={record} />
            </View>
          ) : null}
          <View className="gap-1">
            <Text
              accessibilityRole="header"
              className={`${action ? "text-lg" : "text-2xl"} font-semibold text-ink`}
            >
              {record.name}
            </Text>
            <Text className="text-base text-muted">
              {fileKind(record.contentType)} · {fileSize(record.size)}
              {!action ? ` · Added ${fileDate(record.createdAt)}` : ""}
            </Text>
            {!action ? (
              <Text className="text-base text-muted">
                Added by{" "}
                {record.ownerId === account?.user.id
                  ? "you"
                  : personLabel(record.ownerId)}
              </Text>
            ) : null}
          </View>
          <FileReader transfer={transfer} />
          {transfer.message ? (
            <Text accessibilityRole="alert">{transfer.message}</Text>
          ) : null}
          {transfer.busy ? (
            <ActivityIndicator accessibilityLabel="Working on file" />
          ) : null}
          {record.status === "ready" ? (
            <View className="gap-3">
              {!action ? (
                <>
                  <Button
                    label="Open"
                    disabled={transfer.busy}
                    onPress={() => void transfer.open(record, "inline")}
                  />
                  <Button
                    secondary
                    label="Download"
                    disabled={transfer.busy}
                    onPress={() => void transfer.open(record, "attachment")}
                  />
                </>
              ) : null}
              <FileActions
                key={`${record.id}:${action ?? "view"}`}
                record={record}
                initialAction={action}
                onShare={onShare}
              />
            </View>
          ) : (
            <View className="gap-3">
              <Text>
                This upload has not finished. Resume it with the same file.
              </Text>
              <Button
                label="Resume upload"
                disabled={transfer.busy}
                onPress={() => void transfer.resume(record)}
              />
              <Button
                secondary
                label="Check saved upload"
                disabled={transfer.busy}
                onPress={() => void transfer.checkSaved(record)}
              />
            </View>
          )}
          {!action ? (
            <Button secondary label="Close" onPress={onClose} />
          ) : null}
        </ScrollView>
      ) : null}
    </ModalFrame>
  );
}
