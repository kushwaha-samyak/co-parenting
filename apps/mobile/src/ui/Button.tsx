import { Pressable, Text } from "react-native";

type Props = {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  secondary?: boolean;
};

export function Button({ label, onPress, disabled, secondary }: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      className={`min-h-12 justify-center rounded-2xl px-5 py-3 ${secondary ? "border border-forest bg-white" : "bg-forest"}`}
      style={({ pressed }) => ({
        opacity: disabled ? 0.45 : pressed ? 0.75 : 1,
      })}
    >
      <Text
        className={`text-center text-base font-semibold ${secondary ? "text-forest" : "text-white"}`}
      >
        {label}
      </Text>
    </Pressable>
  );
}
