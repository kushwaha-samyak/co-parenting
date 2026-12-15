import { ScrollView, Text, View } from "react-native";
import { router } from "expo-router";
import { useAccount } from "@/features/auth/HostedGate";
import { ActionRow } from "@/ui/ActionRow";
import { Screen } from "@/ui/Screen";
import { themes, useTheme } from "@/ui/theme";
import { approaches, useParentingApproach } from "./parentingApproach";

export function ProfileSettingsScreen() {
  const account = useAccount();
  const { approach } = useParentingApproach();
  const theme = useTheme();
  return (
    <Screen
      title="Account settings"
      onBack={() => (router.canGoBack() ? router.back() : router.replace("/"))}
    >
      <ScrollView contentContainerStyle={{ padding: 20, gap: 16 }}>
        {account ? (
          <View className="rounded-3xl bg-white p-5">
            <ActionRow
              label="Your details"
              onPress={() => router.push("/profile")}
            />
            <Text className="pt-3 text-sm text-muted">
              Your name, photo and account.
            </Text>
          </View>
        ) : null}
        <View className="rounded-3xl bg-white p-5">
          <ActionRow
            label="Parenting approach"
            onPress={() => router.push("/parenting-approach")}
          />
          <Text className="pt-3 text-sm text-muted">
            {approach ? `${approaches[approach].name}. ` : "Not chosen yet. "}
            Includes your parenting plan, orders and mediation result.
          </Text>
        </View>
        <View className="rounded-3xl bg-white p-5">
          <ActionRow
            label="Mum and Dad"
            onPress={() => router.push("/parent-titles")}
          />
          <Text className="pt-3 text-sm text-muted">
            The words used for each parent’s days on Today.
          </Text>
        </View>
        <View className="rounded-3xl bg-white p-5">
          <ActionRow
            label="App theme"
            onPress={() => router.push("/appearance")}
          />
          <Text className="pt-3 text-sm text-muted">
            {themes[theme.id].name}
          </Text>
        </View>
        {account ? (
          <View className="rounded-3xl bg-white p-5">
            <ActionRow
              label="Location and policies"
              onPress={() => router.push("/setup")}
            />
            <Text className="pt-3 text-sm text-muted">
              Where you live, and the notices you accepted.
            </Text>
          </View>
        ) : null}
      </ScrollView>
    </Screen>
  );
}
