import { Pressable, Text } from "react-native";

/** A quiet navigation or selection row with a full-size touch target. */
export function ActionRow({
  label,
  accessibilityLabel = label,
  onPress,
  disabled = false,
}: {
  label: string;
  accessibilityLabel?: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      className="min-h-12 flex-row items-center justify-between gap-3 border-b border-gray-200 py-3"
      style={({ pressed }) => ({
        opacity: disabled ? 0.45 : pressed ? 0.65 : 1,
      })}
    >
      <Text className="flex-1 text-base font-medium text-ink">{label}</Text>
      <Text
        accessibilityElementsHidden
        importantForAccessibility="no"
        className="text-xl text-forest"
      >
        ›
      </Text>
    </Pressable>
  );
}
