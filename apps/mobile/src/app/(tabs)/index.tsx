import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { ScrollView, Text, View } from "react-native";
import { listMessages } from "@/api/client";
import { Screen } from "@/ui/Screen";
import { Button } from "@/ui/Button";

export default function Today() {
  const messages = useQuery({
    queryKey: ["messages", "alex"],
    queryFn: ({ signal }) => listMessages("alex", signal),
  });
  return (
    <Screen title="Today">
      <ScrollView contentContainerStyle={{ padding: 20, gap: 20 }}>
        <View className="gap-3 rounded-3xl bg-forest p-6">
          <Text className="text-sm text-white">TWO HOMES. ONE TEAM.</Text>
          <Text className="text-2xl font-semibold text-white">
            A calmer way forward
          </Text>
          <Text className="text-base leading-6 text-white">
            Keep your child’s arrangements in one place, with room to pause
            before you reply.
          </Text>
        </View>
        <View className="gap-3 rounded-3xl bg-white p-5">
          <Text
            accessibilityRole="header"
            className="text-xl font-semibold text-ink"
          >
            This week
          </Text>
          <Text className="text-base leading-6 text-muted">
            No parenting document has been reviewed and applied yet. Care days
            and handovers will appear once the reviewed rules are available.
          </Text>
        </View>
        <Button
          label="Write a message"
          onPress={() => router.push("/messages")}
        />
        <View className="gap-3 rounded-3xl bg-white p-5">
          <Text
            accessibilityRole="header"
            className="text-xl font-semibold text-ink"
          >
            Your shared record
          </Text>
          {messages.isPending ? (
            <Text>Loading messages…</Text>
          ) : messages.isError ? (
            <>
              <Text accessibilityRole="alert">
                The shared record is unavailable.
              </Text>
              <Button
                secondary
                label="Retry shared record"
                onPress={() => {
                  void messages.refetch();
                }}
              />
            </>
          ) : (
            <Text className="text-base text-muted">
              {messages.data.length}{" "}
              {messages.data.length === 1 ? "message" : "messages"} saved in
              this local family.
            </Text>
          )}
        </View>
        <Text className="text-sm leading-5 text-muted">
          This build currently verifies the messaging foundation. The full
          calendar, family, assistant and support journeys remain in
          development.
        </Text>
      </ScrollView>
    </Screen>
  );
}
