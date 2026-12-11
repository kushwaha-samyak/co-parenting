import { ScrollView, Text, View } from "react-native";
import { Screen } from "@/ui/Screen";

export default function Family() {
  return (
    <Screen title="Family">
      <ScrollView contentContainerStyle={{ padding: 20, gap: 16 }}>
        {[
          [
            "Documents",
            "Upload, review and apply one parenting plan, court order or mediation agreement. Document workflows are in development.",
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
          </View>
        ))}
      </ScrollView>
    </Screen>
  );
}
