import { useTheme } from "@/ui/theme";
import { useEffect } from "react";
import { ActivityIndicator, View } from "react-native";
import { router } from "expo-router";
import { Screen } from "@/ui/Screen";
import { StatusText } from "@/ui/StatusText";
export default function CalendarReturn() {
  const { colors } = useTheme();
  useEffect(() => {
    router.dismissTo("/calendar-connections");
  }, []);
  return (
    <Screen title="Google Calendar">
      <View className="gap-4 px-5 py-6">
        <ActivityIndicator
          accessibilityLabel="Finishing Google connection"
          color={colors.forest}
        />
        <StatusText
          className="text-base leading-6 text-ink"
        >
          Finishing your connection…
        </StatusText>
      </View>
    </Screen>
  );
}
