import { Pressable, Text, View } from "react-native";
import type { SymbolViewProps } from "expo-symbols";
import { Icon } from "./Icon";
import { useTheme } from "./theme";

export type Source = {
  label: string;
  icon: SymbolViewProps["name"];
  onPress: () => void;
};

/** A horizontal row of icon tiles for picking one source; same layout on iOS and Android. */
export function SourceTiles({
  sources,
  disabled = false,
}: {
  sources: Source[];
  disabled?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <View className="flex-row gap-3">
      {sources.map(({ label, icon, onPress }) => (
        <Pressable
          key={label}
          accessibilityRole="button"
          accessibilityLabel={label}
          accessibilityState={{ disabled }}
          disabled={disabled}
          onPress={onPress}
          className="min-h-20 flex-1 items-center justify-center gap-1.5 rounded-xl bg-forest-soft px-2 py-3"
          style={({ pressed }) => ({
            opacity: disabled ? 0.45 : pressed ? 0.7 : 1,
          })}
        >
          <Icon name={icon} size={22} color={colors.forest} />
          <Text
            className="text-center text-xs font-semibold text-ink"
            numberOfLines={2}
          >
            {label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}
