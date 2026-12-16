import { Pressable, Text, View } from "react-native";
import type { components } from "@/api/openapi.gen";
import { fileKind, fileSize } from "@/features/gallery/format";

/** One tap opens the file. */
export function AttachmentRow({
  record,
  disabled,
  onOpen,
}: {
  record: components["schemas"]["FileRecord"];
  disabled: boolean;
  onOpen: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Open ${record.name}`}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onOpen}
      className="min-h-12 flex-row items-center gap-3 rounded-2xl border border-gray-300 bg-white px-4 py-3"
      style={({ pressed }) => ({ opacity: pressed || disabled ? 0.65 : 1 })}
    >
      <View className="flex-1 gap-1">
        <Text numberOfLines={2} className="text-base font-semibold text-ink">
          {record.name}
        </Text>
        <Text className="text-sm text-muted">
          {fileKind(record.contentType)} · {fileSize(record.size)}
        </Text>
      </View>
      <Text className="font-semibold text-forest">Open</Text>
    </Pressable>
  );
}
