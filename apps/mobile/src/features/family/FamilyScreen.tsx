import { ScrollView, Text, View } from "react-native";
import { router } from "expo-router";
import { useAccount } from "@/features/auth/HostedGate";
import { ActionRow } from "@/ui/ActionRow";
import { Screen } from "@/ui/Screen";

export function FamilyScreen() {
  const account = useAccount();
  return (
    <Screen title="My family">
      <ScrollView contentContainerStyle={{ padding: 20, gap: 20 }}>
        <View className="gap-2">
          <Text className="text-lg font-semibold text-forest">
            {account?.group.name ?? "Family tools"}
          </Text>
          <Text className="text-base leading-6 text-muted">
            Your personal files stay private until you choose to share them.
          </Text>
        </View>
        {account ? (
          <View className="gap-2 rounded-3xl bg-white p-5">
            <Text
              accessibilityRole="header"
              className="text-lg font-semibold text-ink"
            >
              Your family connection
            </Text>
            <Text className="leading-6 text-muted">
              Invite your co-parent, review invitations or change the family
              you’re viewing.
            </Text>
            <ActionRow
              label="Family & invitations"
              onPress={() => router.push("/groups")}
            />
          </View>
        ) : null}
        <View className="gap-2 rounded-3xl bg-white p-5">
          <Text
            accessibilityRole="header"
            className="text-lg font-semibold text-ink"
          >
            Photos & documents
          </Text>
          {account ? (
            <ActionRow
              label="My photos & files"
              onPress={() => router.push("/gallery")}
            />
          ) : null}
          {account?.group.kind === "family_setup" ? (
            <ActionRow
              label="Shared family files"
              onPress={() => router.push("/family-docket")}
            />
          ) : null}
          <ActionRow
            label="Parenting documents"
            onPress={() => router.push("/documents")}
          />
          <Text className="text-sm leading-5 text-muted">
            Review a parenting plan or agreement before applying it to your care
            calendar.
          </Text>
        </View>
      </ScrollView>
    </Screen>
  );
}
