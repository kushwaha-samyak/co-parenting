import { Pressable, Text } from "react-native";
export function Choice({
  label,
  accessibilityLabel = label,
  selected,
  onPress,
  disabled = false,
}: {
  label: string;
  accessibilityLabel?: string;
  selected: boolean;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ checked: selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      className={`min-h-12 justify-center rounded-full border px-4 py-3 ${selected ? "border-forest bg-forest" : "border-gray-300 bg-white"}`}
      style={({ pressed }) => ({
        opacity: disabled ? 0.45 : pressed ? 0.7 : 1,
      })}
    >
      <Text
        className={`text-base font-medium ${selected ? "text-white" : "text-ink"}`}
      >
        {selected ? "✓ " : ""}
        {label}
      </Text>
    </Pressable>
  );
}
