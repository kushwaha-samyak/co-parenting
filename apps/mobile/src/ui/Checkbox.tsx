import { Pressable, Text } from "react-native";
export function Checkbox({
  label,
  checked,
  onChange,
  disabled = false,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityState={{ checked, disabled }}
      disabled={disabled}
      onPress={() => onChange(!checked)}
      className="min-h-12 flex-row items-center gap-3 py-2"
      style={({ pressed }) => ({ opacity: disabled ? 0.5 : pressed ? 0.7 : 1 })}
    >
      <Text className="text-xl text-forest">{checked ? "☑" : "☐"}</Text>
      <Text className="flex-1 text-base leading-6 text-ink">{label}</Text>
    </Pressable>
  );
}
