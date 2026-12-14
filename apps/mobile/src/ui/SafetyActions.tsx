import { Pressable, Text, View } from "react-native";
import { SymbolView } from "expo-symbols";

export function SafetyActions({ onHelp, onExit }: { onHelp: () => void; onExit: () => void }) {
  return (
    <View className="flex-row items-center gap-2">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Need help now"
            onPress={onHelp}
            className="min-h-11 min-w-11 items-center justify-center gap-1 px-1"
            style={({ pressed }) => ({ opacity: pressed ? 0.65 : 1 })}
          >
            <SymbolView
              name={{
                ios: "lifepreserver",
                android: "help_outline",
                web: "help_outline",
              }}
              size={18}
              tintColor="#2E6B5A"
            />
            <Text className="text-xs font-semibold text-forest">Help</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Quick exit"
            onPress={onExit}
            className="min-h-11 min-w-11 items-center justify-center gap-1 px-1"
            style={({ pressed }) => ({ opacity: pressed ? 0.65 : 1 })}
          >
            <SymbolView
              name={{
                ios: "rectangle.portrait.and.arrow.right",
                android: "logout",
                web: "logout",
              }}
              size={18}
              tintColor="#2E6B5A"
            />
            <Text className="text-xs font-semibold text-forest">Exit</Text>
          </Pressable>
    </View>
  );
}
