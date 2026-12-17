import type { ReactNode } from "react";
import { Pressable, Text, View } from "react-native";

export function Card({
  label,
  action,
  hero = false,
  children,
}: {
  label: string;
  /** The one tinted card that carries the screen's primary action. */
  hero?: boolean;
  action?: { label: string; onPress: () => void };
  children: ReactNode;
}) {
  return (
    <View className={hero ? "gap-3 rounded-[20px] bg-forest-soft p-5" : "gap-2"}>
      <View className="flex-row flex-wrap items-center justify-between gap-x-3">
        <Text accessibilityRole="header" className="font-semibold text-[17px] text-ink">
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
