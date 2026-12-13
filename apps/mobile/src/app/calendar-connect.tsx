import { Text } from "react-native";
import { router } from "expo-router";
import { Screen } from "@/ui/Screen";
import { Button } from "@/ui/Button";
export default function CalendarReturn() {
  return (
    <Screen title="Calendar permission">
      <Text>
        Return to the connection screen to finish Google permission. If the
        connection was interrupted, start it again.
      </Text>
      <Button
        label="Open calendar connections"
        onPress={() => router.replace("/calendar-connections")}
      />
    </Screen>
  );
}
