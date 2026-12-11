import { ScrollView, Text, View } from "react-native";
import { Screen } from "@/ui/Screen";

export default function Calendar() {
  return (
    <Screen title="Calendar">
      <ScrollView contentContainerStyle={{ padding: 20 }}>
        <View className="gap-4 rounded-3xl bg-white p-5">
          <Text
            accessibilityRole="header"
            className="text-xl font-semibold text-ink"
          >
            Your family calendar
          </Text>
          <Text className="text-base leading-6 text-muted">
            No reviewed parenting rules or events yet. Care patterns, handovers,
            calls and swaps are the next implementation increment.
          </Text>
          <Text className="text-sm leading-5 text-muted">
            The calendar will use your applied document’s notice and travel
            rules. This build does not assume a sample schedule.
          </Text>
        </View>
      </ScrollView>
    </Screen>
  );
}
