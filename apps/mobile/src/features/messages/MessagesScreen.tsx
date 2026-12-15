import { useTheme } from "@/ui/theme";
import { usePersonLabel } from "@/features/groups/usePersonLabel";
import { useAccount, useSignedInParent } from "@/features/auth/HostedGate";
import { getAccountVersion, getActiveGroup } from "@/features/auth/session";
import { connection } from "@/features/auth/runtime";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import * as Crypto from "expo-crypto";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { ActivityIndicator, FlatList, Text, View } from "react-native";
import {
  checkDraft,
  listMessages,
  listGroupMembers,
  sendMessage,
} from "@/api/client";
import type { components } from "@/api/openapi.gen";
import { Button } from "@/ui/Button";
import { Screen } from "@/ui/Screen";
import { Composer } from "./Composer";
import { messageRecovery } from "./recovery";
import { newestFirst, receivedSince, useReadMarker } from "./readMarker";

type Draft = components["schemas"]["Draft"];

function MessageCard({
  item,
  sender,
}: {
  item: components["schemas"]["Message"];
  sender: string;
}) {
  return (
    <View className="gap-2 rounded-2xl bg-white p-5">
      <Text className="text-xs font-semibold text-forest">
        {sender} · {new Date(item.sentAt).toLocaleString("en-AU")}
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
  );
}

export function MessagesScreen() {
  const { colors } = useTheme();
  const signedInParent = useSignedInParent();
  const account = useAccount();
  const personLabel = usePersonLabel();
  const parent = signedInParent ?? "alex";
  const verified = !!account && !!signedInParent;
  const canRead = !connection.authRequired || verified;
  const members = useQuery({
    queryKey: ["group-members", account?.group.id ?? ""],
    queryFn: ({ signal }) => listGroupMembers(account!.group.id, signal),
    enabled: connection.authRequired && verified,
  });
  const recipients =
    members.data?.filter((member) => member.id !== account?.user.id) ?? [];
  const canCompose =
    !connection.authRequired ||
    (verified && members.isSuccess && recipients.length > 0);
  const recoveryScope = JSON.stringify([
    connection.baseURL,
    account?.user.id ?? parent,
    account?.group.id ?? "local-family",
  ]);
  const recovery = useMemo(
    () => messageRecovery(JSON.parse(recoveryScope)),
    [recoveryScope],
  );
  const accountVersion = getAccountVersion();
  const activeGroup = getActiveGroup();
  const queryClient = useQueryClient();
  const messages = useQuery({
    queryKey: ["messages", parent, account?.user.id, account?.group.id],
    enabled: canRead,
    queryFn: ({ signal }) => listMessages(parent, signal),
  });
  const marker = useReadMarker();
  const { markRead, readAt } = marker;
  // Fixed when the page opens, so new messages stay visible after being marked.
  const [newSince, setNewSince] = useState<string>();
  useFocusEffect(useCallback(() => () => setNewSince(undefined), []));
  useFocusEffect(
    useCallback(() => {
      if (!marker.loading) setNewSince((since) => since ?? readAt);
    }, [marker.loading, readAt]),
  );
  const newest = messages.data && newestFirst(messages.data)[0]?.sentAt;
  useFocusEffect(
    useCallback(() => {
      if (newSince !== undefined && newest) markRead(newest);
    }, [newSince, newest, markRead]),
  );
  const received =
    newSince === undefined
      ? []
      : newestFirst(
          receivedSince(
            messages.data ?? [],
            account?.user.id ?? parent,
            newSince,
          ),
        );
  const fresh = marker.unavailable ? received.slice(0, 1) : received;
  const send = useCallback(
    async (draft: Draft, commandId: string) => {
      if (!canCompose)
        throw new Error("Connect your co-parent before sending a message.");
      if (
        getAccountVersion() !== accountVersion ||
        getActiveGroup() !== activeGroup
      )
        throw new Error(
          "Account or records area changed. Return to the original area to resolve this message.",
        );
      await sendMessage(parent, draft, commandId);
      void queryClient.invalidateQueries({ queryKey: ["messages"] });
    },
    [parent, queryClient, accountVersion, activeGroup, canCompose],
  );
  if (!canRead)
    return (
      <Screen title="Messages">
        <Text accessibilityRole="alert" className="p-5 text-base text-ink">
          Your sign-in could not be verified. Sign in again to open messages.
        </Text>
      </Screen>
    );
  return (
    <Screen title="Messages">
      <FlatList
        data={messages.data ?? []}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ padding: 20, gap: 16 }}
        keyboardShouldPersistTaps="handled"
        refreshing={messages.isRefetching}
        onRefresh={() => {
          void messages.refetch();
        }}
        ListHeaderComponent={
          <View className="gap-5">
            {fresh.length ? (
              <View className="gap-3">
                <Text
                  accessibilityRole="header"
                  className="text-xl font-semibold text-ink"
                >
                  {marker.unavailable
                    ? "Latest message"
                    : fresh.length === 1
                      ? "Unread message"
                      : "Unread messages"}
                </Text>
                {fresh.map((item) => (
                  <MessageCard
                    key={item.id}
                    item={item}
                    sender={personLabel(item.sender)}
                  />
                ))}
              </View>
            ) : null}
            {connection.authRequired && account ? (
              <View className="gap-3 rounded-2xl bg-white p-4">
                <Text className="font-semibold text-ink">
                  {account.group.name}
                </Text>
                <Text className="text-sm text-muted">
                  Sending as {account.user.email}
                </Text>
                {members.isPending ? (
                  <ActivityIndicator accessibilityLabel="Checking your co-parent connection" />
                ) : members.isError ? (
                  <>
                    <Text accessibilityRole="alert">
                      Your co-parent connection could not be checked.
                    </Text>
                    <Button
                      secondary
                      label="Retry connection"
                      onPress={() => {
                        void members.refetch();
                      }}
                    />
                  </>
                ) : recipients.length ? (
                  <>
                    <Text className="text-sm text-muted">Shared with</Text>
                    {recipients.map((recipient) => (
                      <Text key={recipient.id} className="text-base text-ink">
                        {recipient.email}
                      </Text>
                    ))}
                  </>
                ) : (
                  <>
                    <Text className="text-sm leading-5 text-muted">
                      Create your family connection. Each parent signs in with
                      their own Google account and accepts before you can
                      message each other.
                    </Text>
                    <Button
                      secondary
                      label="Connect your co-parent"
                      onPress={() => router.push("/groups")}
                    />
                    <Button
                      secondary
                      label="Refresh connection"
                      onPress={() => {
                        void members.refetch();
                      }}
                    />
                  </>
                )}
              </View>
            ) : null}
            {canCompose ? (
              <Composer
                key={recoveryScope}
                check={checkDraft}
                send={send}
                makeCommandId={Crypto.randomUUID}
                recovery={recovery}
              />
            ) : null}
            <Text
              accessibilityRole="header"
              className="text-xl font-semibold text-ink"
            >
              Conversation record
            </Text>
            {messages.isPending ? (
              <ActivityIndicator color={colors.forest} />
            ) : null}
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
              No messages yet. Messages shared in this records area will appear
              here.
            </Text>
          ) : null
        }
        renderItem={({ item }) => (
          <MessageCard item={item} sender={personLabel(item.sender)} />
        )}
      />
    </Screen>
  );
}
