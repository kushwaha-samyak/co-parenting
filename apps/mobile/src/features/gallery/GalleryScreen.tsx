import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { useInfiniteQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { listFiles } from "@/api/client";
import type { components } from "@/api/openapi.gen";
import { useAccount } from "@/features/auth/HostedGate";
import { Button } from "@/ui/Button";
import { Screen } from "@/ui/Screen";
import { FileDetail } from "./FileDetail";
import {
  GalleryControls,
  nextSort,
  type Kind,
  type Order,
  type Sort,
} from "./GalleryControls";
import { Thumbnail } from "./Thumbnail";
import { fileDate, fileKind, fileSize } from "./format";
import { useFileTransfer } from "./useFileTransfer";

type FileRecord = components["schemas"]["FileRecord"];
const GAP = 12;
const PADDING = 20;

function useDebounced(value: string, ms: number) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return debounced;
}

export function GalleryScreen() {
  const account = useAccount();
  if (account?.group.kind === "family_setup")
    return (
      <Screen title="My records" onBack={() => router.back()}>
        <View className="gap-4 p-6">
          <Text>
            Leave {account.group.name} to open your default records area? Unsent
            changes will be cleared. Existing sharing permissions stay in place;
            this does not change your family connection.
          </Text>
          <Button
            label="Open my records"
            onPress={() => account.selectGroup("")}
          />
          <Button
            secondary
            label="Stay with my family"
            onPress={() => router.back()}
          />
        </View>
      </Screen>
    );
  return <RecordsLibrary />;
}
function RecordsLibrary() {
  const account = useAccount()!;
  const transfer = useFileTransfer();
  const { width } = useWindowDimensions();
  const tile = (width - PADDING * 2 - GAP) / 2;
  const [search, setSearch] = useState("");
  const [kind, setKind] = useState<Kind>("all");
  const [order, setOrder] = useState<{ sort: Sort; order: Order }>({
    sort: "date",
    order: "desc",
  });
  const [selectedId, setSelectedId] = useState("");
  const q = useDebounced(search.trim(), 300);
  const filtered = q !== "" || kind !== "all";

  const files = useInfiniteQuery({
    queryKey: [
      "files",
      account.group.id,
      account.user.id,
      order.sort,
      order.order,
      kind,
      q,
    ],
    initialPageParam: "",
    queryFn: ({ pageParam, signal }) =>
      listFiles(
        account.group.id,
        { cursor: pageParam, ...order, kind, q },
        signal,
      ),
    getNextPageParam: (last) => last.nextCursor || undefined,
  });
  const records = files.data?.pages.flatMap((page) => page.files) ?? [];
  const selected = records.find((record) => record.id === selectedId);

  const header = (
    <View className="gap-4 pb-4">
      <Text className="text-base leading-6 text-muted">
        Every photo and document you add lives here. Files stay private until
        you share them.
      </Text>
      <Button
        label="Add a photo or document"
        disabled={transfer.busy}
        onPress={() => void transfer.upload()}
      />
      {transfer.canRetry ? (
        <Button
          secondary
          label="Retry last upload"
          disabled={transfer.busy}
          onPress={() => void transfer.retry()}
        />
      ) : null}
      {!selected && transfer.message ? (
        <Text accessibilityRole="alert">{transfer.message}</Text>
      ) : null}
      {transfer.busy && !selected ? (
        <ActivityIndicator accessibilityLabel="Working on file" />
      ) : null}
      <GalleryControls
        search={search}
        onSearch={setSearch}
        kind={kind}
        onKind={setKind}
        sort={order.sort}
        order={order.order}
        onSort={(sort) => setOrder(nextSort(order, sort))}
      />
    </View>
  );

  return (
    <Screen title="My records" onBack={() => router.back()}>
      <FlatList<FileRecord>
        data={records}
        keyExtractor={(record) => record.id}
        numColumns={2}
        columnWrapperStyle={{ gap: GAP }}
        contentContainerStyle={{ padding: PADDING, gap: GAP }}
        ListHeaderComponent={header}
        keyboardShouldPersistTaps="handled"
        onEndReachedThreshold={0.5}
        onEndReached={() => {
          if (files.hasNextPage && !files.isFetchingNextPage)
            void files.fetchNextPage();
        }}
        renderItem={({ item }) => (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${item.name}, ${fileKind(item.contentType)}, ${fileSize(item.size)}${item.status === "ready" ? "" : ", upload pending"}`}
            onPress={() => setSelectedId(item.id)}
            style={({ pressed }) => ({
              width: tile,
              opacity: pressed ? 0.75 : 1,
            })}
            className="overflow-hidden rounded-2xl bg-white"
          >
            <View style={{ height: tile * 0.75 }}>
              <Thumbnail record={item} />
            </View>
            <View className="gap-1 p-3">
              <Text numberOfLines={2} className="font-semibold text-ink">
                {item.name}
              </Text>
              <Text className="text-sm text-muted">
                {item.status === "ready"
                  ? `${fileSize(item.size)} · ${fileDate(item.createdAt)}`
                  : "Upload pending"}
              </Text>
            </View>
          </Pressable>
        )}
        ListEmptyComponent={
          files.isPending ? (
            <ActivityIndicator accessibilityLabel="Loading gallery" />
          ) : files.isError ? (
            <View className="gap-3">
              <Text>Your records could not be loaded.</Text>
              <Button
                secondary
                label="Retry loading gallery"
                onPress={() => void files.refetch()}
              />
            </View>
          ) : filtered ? (
            <View className="gap-3">
              <Text>Nothing matches. Try a different search or filter.</Text>
              <Button
                secondary
                label="Clear search and filters"
                onPress={() => {
                  setSearch("");
                  setKind("all");
                }}
              />
            </View>
          ) : (
            <Text>No records yet. Add a photo or document to get started.</Text>
          )
        }
        ListFooterComponent={
          files.isFetchingNextPage ? (
            <ActivityIndicator accessibilityLabel="Loading more files" />
          ) : files.isFetchNextPageError ? (
            <Button
              secondary
              label="Retry loading more"
              onPress={() => void files.fetchNextPage()}
            />
          ) : null
        }
      />
      <FileDetail
        record={selected}
        transfer={transfer}
        onClose={() => setSelectedId("")}
      />
    </Screen>
  );
}
