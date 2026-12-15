import { ScrollView, Text, View } from "react-native";
import Constants from "expo-constants";
import { router } from "expo-router";
import { hosted } from "@/features/auth/session";
import { PolicyButtons } from "@/features/onboarding/PolicyText";
import { Screen } from "@/ui/Screen";

export function AboutScreen() {
  const version = Constants.expoConfig?.version;
  return (
    <Screen
      title="About"
      onBack={() => (router.canGoBack() ? router.back() : router.replace("/"))}
    >
      <ScrollView contentContainerStyle={{ padding: 20, gap: 20 }}>
        <View className="gap-3 rounded-3xl bg-white p-5">
          <Text
            accessibilityRole="header"
            className="text-xl font-semibold text-ink"
          >
            Common Ground
          </Text>
          <Text className="text-base leading-6 text-ink">
            Common Ground helps two parents coordinate care, messages and plans
            for their children in one place. Both parents have an equal say.
          </Text>
          {version ? (
            <Text selectable className="text-sm text-muted">
              Version {version}
            </Text>
          ) : null}
        </View>
        {hosted ? (
          <View className="gap-3 rounded-3xl bg-white p-5">
            <PolicyButtons />
          </View>
        ) : null}
      </ScrollView>
    </Screen>
  );
}
