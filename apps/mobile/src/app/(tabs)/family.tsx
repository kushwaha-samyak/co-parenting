import { ScrollView, Text, View } from "react-native";
import { router } from "expo-router";
import { GroupsScreen } from "@/features/groups/GroupsScreen";
import { useAccount } from "@/features/auth/HostedGate";
import { Button } from "@/ui/Button";
import { Screen } from "@/ui/Screen";

export default function Family() {
  const signedIn = !!useAccount();
  if (signedIn) return <GroupsScreen />;
  return (
    <Screen title="Family">
      <ScrollView contentContainerStyle={{ padding: 20, gap: 16 }}>
        {[
          ...(signedIn
            ? [
                [
                  "Gallery",
                  "Every photo and document in one place. Sort, search and choose what to share.",
                ],
              ]
            : []),
          [
            "Documents",
            "Keep reviewed parenting plans, court orders and mediation agreements together. Apply one version to care and message checks.",
          ],
          [
            "School",
            "Review school email events and reminders. Inbound email is not connected in this build.",
          ],
          [
            "Moments",
            "Sharing will require agreement from both parents, with location removed and privacy controls applied.",
          ],
          [
            "Health · Advanced",
            "Visit outcomes, prescriptions, medication and dose records are planned. Health calendar appointments stay available to everyone.",
          ],
        ].map(([title, body]) => (
          <View key={title} className="gap-3 rounded-3xl bg-white p-5">
            <Text
              accessibilityRole="header"
              className="text-xl font-semibold text-ink"
            >
              {title}
            </Text>
            <Text className="text-base leading-6 text-muted">{body}</Text>
            {title === "Gallery" ? (
              <Button
                label="Open gallery"
                onPress={() => router.push("/gallery")}
              />
            ) : null}
            {title === "Documents" ? (
              <Button
                label="Open documents"
                onPress={() => router.push("/documents")}
              />
            ) : null}
          </View>
        ))}
      </ScrollView>
    </Screen>
  );
}
