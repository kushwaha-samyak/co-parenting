import { Pressable, Text, type AccessibilityState } from "react-native";

type Props = {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  secondary?: boolean;
  accessibilityState?: AccessibilityState;
  variant?: "primary" | "secondary" | "text";
};

export function Button({
  label,
  onPress,
  disabled,
  secondary,
  variant,
  accessibilityState,
}: Props) {
  const appearance = variant ?? (secondary ? "secondary" : "primary");
  const surface = {
    primary: "bg-forest",
    secondary: "border border-forest bg-white",
    text: "",
  }[appearance];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ ...accessibilityState, disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      className={`min-h-12 justify-center rounded-2xl px-5 py-3 ${surface}`}
      style={({ pressed }) => ({
        opacity: disabled ? 0.45 : pressed ? 0.75 : 1,
      })}
    >
      <Text
        className={`text-center text-base font-semibold ${appearance === "primary" ? "text-white" : "text-forest"}`}
      >
        {label}
      </Text>
    </Pressable>
  );
}
