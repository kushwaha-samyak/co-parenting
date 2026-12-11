import { useContext } from "react";
import { ScrollView, Text, View } from "react-native";
import { Button } from "@/ui/Button";
import { SafetyContext, Screen } from "@/ui/Screen";

export default function Support() {
  const safety = useContext(SafetyContext);
  return (
    <Screen title="Support">
      <ScrollView contentContainerStyle={{ padding: 20, gap: 16 }}>
        <View className="gap-4 rounded-3xl bg-white p-5">
          <Text
            accessibilityRole="header"
            className="text-xl font-semibold text-ink"
          >
            How message checks work
          </Text>
          <Text className="text-base leading-6 text-muted">
            The same checks apply to both parents. Abuse and threats cannot be
            sent. Harsh or provocative wording and plan or legal concerns ask
            you to review and confirm. Suggestions are checked again.
          </Text>
          <Text className="text-sm leading-5 text-muted">
            These local rules are limited and can miss context. They do not
            replace professional judgment or establish legal compliance.
          </Text>
        </View>
        <View className="gap-4 rounded-3xl bg-white p-5">
          <Text
            accessibilityRole="header"
            className="text-xl font-semibold text-ink"
          >
            Your safety comes first
          </Text>
          <Button label="Open safety support" onPress={safety.help} />
          <Text className="text-base leading-6 text-muted">
            Quick exit hides the current app view. Device and browser history
            can remain.
          </Text>
        </View>
        <View className="gap-3 rounded-3xl bg-white p-5">
          <Text
            accessibilityRole="header"
            className="text-xl font-semibold text-ink"
          >
            Progress and guidance
          </Text>
          <Text className="text-base leading-6 text-muted">
            There is no measured progress baseline yet. Country-aware guidance,
            protected mode and analysis are in development. No sample
            percentages are presented as your results.
          </Text>
        </View>
      </ScrollView>
    </Screen>
  );
}
