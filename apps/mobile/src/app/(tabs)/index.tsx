import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { ScrollView, Text, View } from "react-native";
import { listMessages } from "@/api/client";
import { TodayCareCard } from "@/features/today/TodayCareCard";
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
        <Text className="text-base leading-6 text-muted">
          Your shared plan, one day at a time.
        </Text>
        <TodayCareCard />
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
              {messages.data.length === 1 ? "message" : "messages"} saved.
            </Text>
          )}
        </View>
        <Text className="text-sm leading-5 text-muted">
          Some family and support features are still in development.
        </Text>
      </ScrollView>
    </Screen>
  );
}
