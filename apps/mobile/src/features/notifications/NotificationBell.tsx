import { useState } from "react";
import { FlatList, Modal, Pressable, Text, View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { SymbolView } from "expo-symbols";
import * as Crypto from "expo-crypto";
import * as SecureStore from "expo-secure-store";
import {
  useInfiniteQuery,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { router, type Href } from "expo-router";
import { listActivity, listInvitations } from "@/api/client";
import { useAccount } from "@/features/auth/HostedGate";
import { Button } from "@/ui/Button";

const descriptions: Record<string, { title: string; href: Href }> = {
 "authority.review.changed": {title:"Child profile review updated",href:"/family-access"},
 "authority.review.deadline": {title:"Child profile review request expired",href:"/family-access"},
  "message.sent": {
    title: "Message added to your shared record",
    href: "/messages",
  },
  "document.reviewed": {
    title: "Parenting document reviewed",
    href: "/documents",
  },
  "document.applied": { title: "Parenting plan applied", href: "/documents" },
  "calendar.event.created": {
    title: "Calendar event added",
    href: "/calendar",
  },
  "calendar.swap.requested": { title: "Care change requested", href: "/swaps" },
  "calendar.swap.decided": { title: "Care request updated", href: "/swaps" },
  "group.member.joined": { title: "Workspace member joined", href: "/groups" },
  "group.member.removed": {
    title: "Workspace membership changed",
    href: "/groups",
  },
  "group.invitation.created": {
    title: "Workspace invitation created",
    href: "/groups",
  },
  "file.ready": { title: "Workspace file ready", href: "/groups" },
};
const validId = (value: string) => /^[1-9][0-9]*$/.test(value);
export function NotificationBell() {
  const account = useAccount();
  return account ? (
    <ScopedBell
      key={`${account.user.id}:${account.group.id}`}
      account={account}
    />
  ) : null;
}
function ScopedBell({
  account,
}: {
  account: NonNullable<ReturnType<typeof useAccount>>;
}) {
  const [open, setOpen] = useState(false);
  const client = useQueryClient();
  const markerKey = ["activity-seen", account.user.id, account.group.id];
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const seenStatus = useQuery({
    queryKey: markerKey,
    staleTime: Infinity,
    retry: false,
    queryFn: async () => {
      const digest = await Crypto.digestStringAsync(
        Crypto.CryptoDigestAlgorithm.SHA256,
        JSON.stringify([account.user.id, account.group.id]),
      );
      const key = `activity-seen.${digest}`;
      const stored = await SecureStore.getItemAsync(key);
      const parsed: unknown = stored ? JSON.parse(stored) : [];
      if (
        !Array.isArray(parsed) ||
        parsed.some((id) => typeof id !== "string" || !validId(id))
      )
        throw new Error("Seen status unavailable");
      return { key, seen: parsed.slice(0, 500) as string[] };
    },
  });
  const invitations = useQuery({
    queryKey: ["invitations", account.user.id],
    queryFn: ({ signal }) => listInvitations(signal),
    refetchInterval: 30000,
    retry: false,
  });
  const hasInvitation =
    !invitations.isError && (invitations.data?.length ?? 0) > 0;
  const marker = seenStatus.data;
  const storageError = seenStatus.isError;
  const feed = useInfiniteQuery({
    queryKey: ["activity", account.user.id, account.group.id],
    initialPageParam: "",
    queryFn: ({ pageParam, signal }) => listActivity(pageParam, signal),
    getNextPageParam: (page) => page.nextCursor || undefined,
    refetchInterval: 30000,
    retry: false,
  });
  const items = [
    ...new Map(
      (feed.data?.pages.flatMap((page) => page.items) ?? []).map((item) => [
        item.id,
        item,
      ]),
    ).values(),
  ];
  const feedUnavailable = feed.isError && !feed.isFetchNextPageError;
  const unseen =
    !feedUnavailable &&
    !!marker &&
    items.some((item) => !marker.seen.includes(item.id));
  async function markSeen() {
    if (!marker || saving || feedUnavailable || items.length === 0) return;
    setSaving(true);
    setSaveError(false);
    try {
      const seen = [
        ...new Set([...items.map((item) => item.id), ...marker.seen]),
      ].slice(0, 500);
      await SecureStore.setItemAsync(marker.key, JSON.stringify(seen));
      client.setQueryData(markerKey, { ...marker, seen });
    } catch {
      setSaveError(true);
    } finally {
      setSaving(false);
    }
  }
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={
          unseen || hasInvitation
            ? "Notifications, new activity"
            : "Notifications"
        }
        accessibilityState={{ expanded: open }}
        onPress={() => {
          setOpen(true);
          void feed.refetch();
          void invitations.refetch();
        }}
        className="h-12 w-12 items-center justify-center rounded-full border border-forest/20 bg-white"
        style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
      >
        <SymbolView
          name={{
            ios: "bell",
            android: "notifications_none",
            web: "notifications_none",
          }}
          size={24}
          tintColor="#2E6B5A"
        />
        {unseen || hasInvitation ? (
          <View
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            className="absolute right-2 top-2 h-2.5 w-2.5 rounded-full border border-white bg-forest"
          />
        ) : null}
      </Pressable>
      <Modal
        visible={open}
        animationType="slide"
        onRequestClose={() => setOpen(false)}
      >
        <SafeAreaProvider>
          <SafeAreaView className="flex-1 bg-paper">
            <View className="gap-3 border-b border-forest/10 p-5">
              <View className="flex-row items-center justify-between gap-3">
                <Text
                  accessibilityRole="header"
                  className="text-2xl font-semibold text-ink"
                >
                  Notifications
                </Text>
                <Button
                  secondary
                  label="Close notifications"
                  onPress={() => setOpen(false)}
                />
              </View>
              <Text className="font-semibold text-forest">
                {account.group.name}
              </Text>
              <Text className="text-sm leading-5 text-muted">
                Recent changes in this workspace. Updates may take a moment to
                arrive.
              </Text>
              {invitations.isError ? (
                <>
                  <Text accessibilityRole="alert">
                    Workspace invitations could not be loaded.
                  </Text>
                  <Button
                    secondary
                    label="Retry workspace invitations"
                    onPress={() => {
                      void invitations.refetch();
                    }}
                  />
                </>
              ) : null}
              {hasInvitation ? (
                <>
                  <Text>
                    {invitations.data!.length} pending workspace invitation
                    {invitations.data!.length === 1 ? "" : "s"}
                  </Text>
                  <Button
                    label="Review workspace invitations"
                    onPress={() => {
                      setOpen(false);
                      router.push("/groups");
                    }}
                  />
                </>
              ) : null}
              {storageError ? (
                <Text accessibilityRole="alert" className="text-sm text-muted">
                  Seen status is unavailable on this device. Activity is still
                  shown.
                </Text>
              ) : null}
              {saveError ? (
                <Text
                  accessibilityRole="alert"
                  className="text-sm text-red-800"
                >
                  Seen status could not be saved. Try marking these again.
                </Text>
              ) : null}
              {marker && items.length > 0 ? (
                <Button
                  secondary
                  label={saving ? "Saving seen status…" : "Mark these as seen"}
                  disabled={saving || feedUnavailable}
                  onPress={() => {
                    void markSeen();
                  }}
                />
              ) : null}
            </View>
            <FlatList
              data={feedUnavailable ? [] : items}
              keyExtractor={(item) => item.id}
              contentContainerStyle={{ padding: 20, gap: 12, flexGrow: 1 }}
              refreshing={feed.isRefetching}
              onRefresh={() => {
                void feed.refetch();
              }}
              ListEmptyComponent={
                feed.isPending ? (
                  <Text className="text-muted">Loading notifications…</Text>
                ) : feedUnavailable ? (
                  <View className="gap-3">
                    <Text
                      accessibilityRole="alert"
                      className="leading-6 text-muted"
                    >
                      Notifications could not be loaded. Your activity has not
                      been confirmed empty.
                    </Text>
                    <Button
                      label="Retry notifications"
                      onPress={() => {
                        void feed.refetch();
                      }}
                    />
                  </View>
                ) : (
                  <View className="gap-3 rounded-3xl bg-white p-5">
                    <Text className="text-lg font-semibold text-ink">
                      You’re up to date
                    </Text>
                    <Text className="leading-6 text-muted">
                      New messages, calendar changes, reviewed plans and
                      workspace updates will appear here after they’re
                      delivered.
                    </Text>
                  </View>
                )
              }
              renderItem={({ item }) => {
                const description = descriptions[item.eventType];
                const isNew = !!marker && !marker.seen.includes(item.id);
                return (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={
                      description?.title ?? "Workspace updated"
                    }
                    onPress={() => {
                      setOpen(false);
                      router.push(description?.href ?? "/groups");
                    }}
                    className="gap-2 rounded-3xl border border-forest/10 bg-white p-5"
                    style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
                  >
                    {isNew ? (
                      <Text className="text-xs font-semibold text-forest">
                        NEW ON THIS DEVICE
                      </Text>
                    ) : null}
                    <Text className="text-base font-semibold text-ink">
                      {description?.title ?? "Workspace updated"}
                    </Text>
                    <Text className="text-sm text-muted">
                      {new Intl.DateTimeFormat("en-AU", {
                        day: "numeric",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      }).format(new Date(item.occurredAt))}
                    </Text>
                    <Text className="text-sm text-forest">
                      Open{" "}
                      {item.entityType === "message"
                        ? "messages"
                        : item.entityType === "calendar_event"
                          ? "calendar"
                          : item.entityType === "document"
                            ? "documents"
                            : "details"}
                    </Text>
                  </Pressable>
                );
              }}
              ListFooterComponent={
                feed.hasNextPage ? (
                  <View className="gap-3">
                    {feed.isFetchNextPageError ? (
                      <Text accessibilityRole="alert">
                        Earlier notifications could not be loaded. Retry to see
                        more.
                      </Text>
                    ) : null}
                    <Button
                      secondary
                      label={
                        feed.isFetchingNextPage
                          ? "Loading earlier updates…"
                          : "Load earlier notifications"
                      }
                      disabled={feed.isFetchingNextPage}
                      onPress={() => {
                        void feed.fetchNextPage();
                      }}
                    />
                  </View>
                ) : null
              }
            />
          </SafeAreaView>
        </SafeAreaProvider>
      </Modal>
    </>
  );
}
