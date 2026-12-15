import type { ReactNode } from "react";
import { Pressable, Text, View } from "react-native";

export function Card({
  label,
  action,
  children,
}: {
  label: string;
  action?: { label: string; onPress: () => void };
  children: ReactNode;
}) {
  return (
    <View className="gap-2 rounded-3xl bg-paper p-4">
      <View className="flex-row flex-wrap items-center justify-between gap-x-3">
        <Text accessibilityRole="header" className="font-bold text-lg text-ink">
          {label}
        </Text>
        {action ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={action.label}
            onPress={action.onPress}
            className="-my-2 min-h-11 justify-center"
            style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
          >
            <Text className="font-semibold text-sm text-forest">
              {action.label}
            </Text>
          </Pressable>
        ) : null}
      </View>
      {children}
    </View>
  );
}
