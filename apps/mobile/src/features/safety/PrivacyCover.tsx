import { Pressable, Text, View } from "react-native";
import { SymbolView } from "expo-symbols";

type Props = { onReturn: () => void };

export function PrivacyCover({ onReturn }: Props) {
  return (
    <View testID="privacy-cover" className="flex-1 bg-white px-6 pb-4 pt-8">
      <Text
        accessibilityRole="header"
        className="text-3xl font-semibold tracking-tight text-ink"
      >
        Notes
      </Text>
      <View className="mt-7 flex-row items-center gap-4 rounded-2xl border border-gray-200 bg-paper px-5 py-6">
        <View
          accessible={false}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          <SymbolView
            name={{
              ios: "note.text",
              android: "description",
              web: "description",
            }}
            size={34}
            tintColor="#8C9891"
          />
        </View>
        <Text className="flex-1 text-base text-muted">No notes yet.</Text>
      </View>
      <View className="flex-1" />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Return"
        onPress={onReturn}
        className="min-h-12 self-center rounded-full px-7 py-3"
        style={({ pressed }) => ({
          backgroundColor: pressed ? "#F0F3EF" : "transparent",
        })}
      >
        <Text className="text-base font-medium text-muted">Return</Text>
      </Pressable>
    </View>
  );
}
