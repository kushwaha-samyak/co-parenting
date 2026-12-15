import { useContext, useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { Button } from "@/ui/Button";
import { SafetyContext } from "@/ui/SafetyContext";
import { Screen } from "@/ui/Screen";

export function SupportScreen() {
  const safety = useContext(SafetyContext);
  const [details, setDetails] = useState(false);
  return (
    <Screen title="Support">
      <ScrollView
        contentContainerStyle={{ padding: 20, gap: 20 }}
        keyboardShouldPersistTaps="handled"
      >
        <View className="gap-4 rounded-3xl bg-white p-5">
          <Text
            accessibilityRole="header"
            className="text-xl font-semibold text-ink"
          >
            Your safety comes first
          </Text>
          <Button label="Open safety support" onPress={safety.help} />
          <Text className="text-sm leading-5 text-muted">
            Quick exit is at the bottom of the … menu. It hides the app; device and
            browser history can remain.
          </Text>
        </View>
        <View className="gap-3 rounded-3xl bg-white p-4">
          <Button
            variant="text"
            label="How message checks work"
            accessibilityState={{ expanded: details }}
            onPress={() => setDetails(!details)}
          />
          {details ? (
            <>
              <Text className="text-base leading-6 text-ink">
                The same checks apply to both parents. Abuse and threats cannot
                be sent. Harsh or provocative wording and plan or legal concerns
                ask you to review and confirm. Suggestions are checked again.
              </Text>
              <Text className="text-sm leading-5 text-muted">
                Checks can miss context. They do not replace professional
                judgment or establish legal compliance.
              </Text>
            </>
          ) : null}
        </View>
      </ScrollView>
    </Screen>
  );
}
