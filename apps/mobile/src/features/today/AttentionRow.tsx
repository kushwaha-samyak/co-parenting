import { useTheme } from "@/ui/theme";
import { Pressable, Text, View } from "react-native";
import type { SymbolViewProps } from "expo-symbols";
import { Icon } from "@/ui/Icon";

export function AttentionRow({
  title,
  detail,
  icon,
  onPress,
}: {
  title: string;
  detail: string;
  icon: SymbolViewProps["name"];
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={detail}
      onPress={onPress}
      className="min-h-[68px] flex-row items-center gap-3 rounded-3xl bg-forest-soft px-4 py-3"
      style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
    >
      <View className="h-10 w-10 items-center justify-center rounded-full bg-forest">
        <Icon name={icon} size={20} color="#FFFFFF" />
      </View>
      <View className="flex-1">
        <Text className="font-bold text-base text-ink">{title}</Text>
        <Text className="text-sm text-muted">{detail}</Text>
      </View>
      <Icon
        name={{
          ios: "chevron.right",
          android: "chevron_right",
          web: "chevron_right",
        }}
        size={20}
        color={colors.ink}
      />
    </Pressable>
  );
}
