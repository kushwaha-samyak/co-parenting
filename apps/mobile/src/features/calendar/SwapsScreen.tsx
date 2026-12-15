import { useTheme } from "@/ui/theme";
import { routeDate } from "./routeDate";
import { useCallback, useState } from "react";
import { ActivityIndicator, FlatList, Text, View } from "react-native";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import * as Crypto from "expo-crypto";
import {
  checkSwap,
  decideSwap,
  listDocuments,
  listSwaps,
  requestSwap,
  type LocalParent,
} from "@/api/client";
import { Screen } from "@/ui/Screen";
import { useAndroidBack } from "@/ui/useDiscardDraft";
import { Button } from "@/ui/Button";
import { SwapCard } from "./SwapCard";
import { SwapEditor } from "./SwapEditor";
import { familyDate, useFamilyNow } from "./familyClock";
import { parentNames } from "./labels";
import { StatusText } from "@/ui/StatusText";
export function SwapsScreen() {
  const { colors } = useTheme();
  const params = useLocalSearchParams<{ date?: string | string[] }>();
  const now = useFamilyNow();
  const [parent, setParent] = useState<LocalParent>("alex"),
    [editing, setEditing] = useState(false),
    [saved, setSaved] = useState(false),
    [locks, setLocks] = useState<Set<string>>(() => new Set());
  const client = useQueryClient();
  const library = useQuery({
    queryKey: ["documents"],
    queryFn: ({ signal }) => listDocuments(parent, signal),
  });
  const applied = library.data?.documents.find(
    (doc) => doc.id === library.data?.appliedDocumentId,
  );
  const timezone = applied?.rules.timezone ?? "Australia/Melbourne";
  const date = routeDate(params.date, familyDate(now, timezone)),
    month = date.slice(0, 7);
  const swaps = useQuery({
    queryKey: ["swaps", month, parent],
    queryFn: ({ signal }) => listSwaps(parent, month, signal),
  });
  const lock = useCallback(
    (id: string, locked: boolean) =>
      setLocks((current) => {
        const next = new Set(current);
        if (locked) next.add(id);
        else next.delete(id);
        return next;
      }),
    [],
  );
  // A care decision with an unknown result must be resolved before leaving.
  useAndroidBack(!editing && locks.size > 0, () => {});
  function refresh() {
    void client.invalidateQueries({ queryKey: ["swaps"] });
  }
  function changed() {
    refresh();
    void client.invalidateQueries({ queryKey: ["messages"] });
    void client.invalidateQueries({ queryKey: ["care"] });
  }
  function close() {
    if (router.canGoBack()) router.back();
    else router.replace("/calendar");
  }
  return (
    <Screen
      title="Care requests"
      onBack={editing || locks.size > 0 ? undefined : close}
    >
      <Stack.Screen
        options={{ gestureEnabled: !editing && locks.size === 0 }}
      />
      {editing && applied ? (
        <SwapEditor
          date={date}
          timezone={timezone}
          documentId={applied.id}
          check={(input, signal) => checkSwap(parent, input, signal)}
          request={(input, key) => requestSwap(parent, input, key)}
          makeCommandId={Crypto.randomUUID}
          onCancel={() => setEditing(false)}
          onRequested={() => {
            setEditing(false);
            setSaved(true);
            changed();
          }}
        />
      ) : (
        <FlatList
          data={swaps.isError ? [] : (swaps.data ?? [])}
          keyExtractor={(item) => `${item.id}:${item.version}`}
          contentContainerStyle={{ padding: 20, gap: 16 }}
          ListHeaderComponent={
            <View className="gap-4">
              <Text className="text-sm text-muted">
                Testing as {parentNames[parent]} · {month}
              </Text>
              <Button
                secondary
                label={`Switch to ${parent === "alex" ? "Jordan" : "Alex"}`}
                disabled={locks.size > 0}
                onPress={() => {
                  setParent(parent === "alex" ? "jordan" : "alex");
                  setSaved(false);
                }}
              />
              {applied ? (
                <Text className="leading-6 text-muted">
                  Applied rules: {applied.title} · version {applied.version}
                </Text>
              ) : null}
              {library.isPending || swaps.isPending ? (
                <ActivityIndicator color={colors.forest} />
              ) : null}
              {library.isError || swaps.isError ? (
                <>
                  <Text accessibilityRole="alert">
                    Care requests or rules could not be loaded. Retry before
                    making a change.
                  </Text>
                  <Button
                    label="Retry care requests"
                    onPress={() => {
                      void library.refetch();
                      void swaps.refetch();
                    }}
                  />
                </>
              ) : null}
              {!library.isPending && !library.isError && !applied ? (
                <>
                  <Text className="leading-6 text-muted">
                    Review and apply your parenting rules before requesting a
                    care swap.
                  </Text>
                  <Button
                    secondary
                    label="Review parenting documents"
                    onPress={() => router.push("/documents")}
                  />
                </>
              ) : null}
              <Button
                label="New care request"
                disabled={
                  !applied || library.isError || swaps.isError || locks.size > 0
                }
                onPress={() => {
                  setSaved(false);
                  setEditing(true);
                }}
              />
              {saved ? (
                <StatusText
                  className="font-semibold text-forest"
                >
                  Request sent. Care stays unchanged until the other parent
                  agrees.
                </StatusText>
              ) : null}
            </View>
          }
          ListEmptyComponent={
            !swaps.isPending && !swaps.isError ? (
              <Text className="leading-6 text-muted">
                No care requests for this month.
              </Text>
            ) : null
          }
          renderItem={({ item }) => (
            <SwapCard
              swap={item}
              parent={parent}
              timezone={timezone}
              documentId={applied?.id ?? ""}
              now={now}
              makeCommandId={Crypto.randomUUID}
              decide={(id, input, key) => decideSwap(parent, id, input, key)}
              onChanged={changed}
              onRefresh={refresh}
              onLockChange={lock}
            />
          )}
        />
      )}
    </Screen>
  );
}
