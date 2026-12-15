import { useEffect } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { router } from "expo-router";
import { Screen } from "@/ui/Screen";
export default function CalendarReturn() {
  useEffect(() => {
    router.dismissTo("/calendar-connections");
  }, []);
  return (
    <Screen title="Google Calendar">
      <View className="gap-4 px-5 py-6">
        <ActivityIndicator
          accessibilityLabel="Finishing Google connection"
          color="#2E6B5A"
        />
        <Text
          className="text-base leading-6 text-ink"
          accessibilityLiveRegion="polite"
        >
          Finishing your connection…
        </Text>
      </View>
    </Screen>
  );
}
