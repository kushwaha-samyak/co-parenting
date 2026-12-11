import { useQuery, useQueryClient } from "@tanstack/react-query";
import * as Crypto from "expo-crypto";
import { useCallback, useState } from "react";
import { ActivityIndicator, FlatList, Text, View } from "react-native";
import {
  checkDraft,
  listMessages,
  sendMessage,
  type LocalParent,
} from "@/api/client";
import type { components } from "@/api/openapi.gen";
import { Button } from "@/ui/Button";
import { Screen } from "@/ui/Screen";
import { Composer } from "./Composer";

type Draft = components["schemas"]["Draft"];

export function MessagesScreen() {
  const [parent, setParent] = useState<LocalParent>("alex");
  const queryClient = useQueryClient();
  const messages = useQuery({
    queryKey: ["messages", parent],
    queryFn: ({ signal }) => listMessages(parent, signal),
  });
  const send = useCallback(
    async (draft: Draft, commandId: string) => {
      await sendMessage(parent, draft, commandId);
      await queryClient.invalidateQueries({ queryKey: ["messages"] });
    },
    [parent, queryClient],
  );
  return (
    <Screen title="Messages">
      <FlatList
        data={messages.data ?? []}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ padding: 20, gap: 16 }}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          <View className="gap-5">
            <View className="gap-3 rounded-2xl bg-white p-4">
              <Text className="font-semibold text-ink">
                Testing as {parent === "alex" ? "Alex" : "Jordan"}
              </Text>
              <Text className="text-sm text-muted">
                Both local parents follow the same message rules. Switching
                clears this unsent draft.
              </Text>
              <Button
                secondary
                label={`Switch to ${parent === "alex" ? "Jordan" : "Alex"}`}
                onPress={() => setParent(parent === "alex" ? "jordan" : "alex")}
              />
            </View>
            <Composer
              key={parent}
              check={checkDraft}
              send={send}
              makeCommandId={Crypto.randomUUID}
            />
            <Text
              accessibilityRole="header"
              className="text-xl font-semibold text-ink"
            >
              Conversation record
            </Text>
            {messages.isPending ? <ActivityIndicator color="#2E6B5A" /> : null}
            {messages.isError ? (
              <View className="gap-3">
                <Text accessibilityRole="alert">
                  Messages could not be loaded. Your draft is still here.
                </Text>
                <Button
                  secondary
                  label="Retry loading messages"
                  onPress={() => {
                    void messages.refetch();
                  }}
                />
              </View>
            ) : null}
          </View>
        }
        ListEmptyComponent={
          !messages.isPending && !messages.isError ? (
            <Text className="leading-6 text-muted">
              No messages yet. Send a brief child-focused message to start the
              shared record.
            </Text>
          ) : null
        }
        renderItem={({ item }) => (
          <View className="gap-2 rounded-2xl bg-white p-5">
            <Text className="text-xs font-semibold text-forest">
              {item.sender === "alex" ? "Alex" : "Jordan"} ·{" "}
              {new Date(item.sentAt).toLocaleString("en-AU")}
            </Text>
            <Text className="text-lg font-semibold text-ink">
              {item.subject || "General update"}
            </Text>
            <Text className="text-base leading-6 text-ink">{item.body}</Text>
            <Text className="text-xs text-muted">
              {item.check.issues.length
                ? "Sent after reviewing concerns"
                : "Calm and clear"}{" "}
              · Immutable record
            </Text>
          </View>
        )}
      />
    </Screen>
  );
}
