import { Pressable, Text, View } from "react-native";

export function SafetyActions({
  onHelp,
  onExit,
}: {
  onHelp: () => void;
  onExit: () => void;
}) {
  return (
    <View className="flex-row flex-wrap items-center gap-2">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Need help now"
        onPress={onHelp}
        className="min-h-11 justify-center rounded-full bg-urgent-soft px-4"
        style={({ pressed }) => ({ opacity: pressed ? 0.75 : 1 })}
      >
        <Text className="font-bold text-sm text-urgent">Need help now</Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Quick exit"
        onPress={onExit}
        className="min-h-11 justify-center rounded-full bg-paper px-4"
        style={({ pressed }) => ({ opacity: pressed ? 0.65 : 1 })}
      >
        <Text className="font-bold text-sm text-ink">Quick exit</Text>
      </Pressable>
    </View>
  );
}
