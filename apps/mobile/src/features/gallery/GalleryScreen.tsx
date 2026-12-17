import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  type AlertButton,
  FlatList,
  Pressable,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { keepPreviousData, useInfiniteQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { listFiles } from "@/api/client";
import type { components } from "@/api/openapi.gen";
import { useAccount } from "@/features/auth/HostedGate";
import { SourceTiles, type Source } from "@/ui/SourceTile";
import type { FileShortcut } from "@/features/groups/FileActions";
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
import { StatusText } from "@/ui/StatusText";

type FileRecord = components["schemas"]["FileRecord"];
const UPLOAD_SOURCES = [
  {
    source: "camera",
    label: "Take a photo",
    icon: { ios: "camera.fill", android: "photo_camera", web: "photo_camera" },
  },
  {
    source: "photos",
    label: "Choose from photos",
    icon: {
      ios: "photo.on.rectangle",
      android: "photo_library",
      web: "photo_library",
    },
  },
  {
    source: "files",
    label: "Choose a file",
    icon: { ios: "doc.fill", android: "description", web: "description" },
  },
] satisfies (Pick<Source, "label" | "icon"> & {
  source: "camera" | "photos" | "files";
})[];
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

export function GalleryScreen({
  destination = "personal",
}: {
  destination?: "personal" | "family";
}) {
  const account = useAccount();
  if (destination === "family" && account?.group.kind !== "family_setup")
    return (
      <Screen title="Family docket" onBack={() => router.back()}>
        <View className="gap-4 p-5">
          <Text>
            Choose or create a family in Co-parenting to open its shared docket.
          </Text>
          <Button label="Co-parenting" onPress={() => router.push("/family")} />
        </View>
      </Screen>
    );
  if (!account)
    return (
      <Screen title="My records" onBack={() => router.back()}>
        <Text className="p-6">
          Sign in to view and add your photos and files.
        </Text>
      </Screen>
    );
  return (
    <RecordsLibrary
      key={`${account.user.id}:${destination}:${account.group.id}`}
      familyId={destination === "family" ? account.group.id : undefined}
    />
  );
}
function RecordsLibrary({ familyId }: { familyId?: string }) {
  const account = useAccount()!;
  const transfer = useFileTransfer();
  const { width } = useWindowDimensions();
  const tile = (width - PADDING * 2 - GAP) / 2;
  const [adding, setAdding] = useState(false);
  const [search, setSearch] = useState("");
  const [kind, setKind] = useState<Kind>("all");
  const [order, setOrder] = useState<{ sort: Sort; order: Order }>({
    sort: "date",
    order: "desc",
  });
  const [selection, setSelection] = useState<{
    id: string;
    action?: FileShortcut;
  } | null>(null);
  const q = useDebounced(search.trim(), 300);
  const filtered = q !== "" || kind !== "all";

  const files = useInfiniteQuery({
    queryKey: [
      "files",
      account.group.id,
      account.user.id,
      familyId ?? "personal",
      order.sort,
      order.order,
      kind,
      q,
    ],
    initialPageParam: "",
    placeholderData: keepPreviousData,
    queryFn: ({ pageParam, signal }) =>
      listFiles(
        account.group.id,
        {
          cursor: pageParam,
          ...order,
          kind,
          q,
          ...(familyId ? { familyId } : { scope: "personal" as const }),
        },
        signal,
      ),
    getNextPageParam: (last) => last.nextCursor || undefined,
  });
  const records = files.data?.pages.flatMap((page) => page.files) ?? [];
  const selected = records.find((record) => record.id === selection?.id);

  function shortcuts(record: FileRecord) {
    if (record.status !== "ready") return;
    const buttons: AlertButton[] = [];
    if (record.ownerId === account.user.id)
      buttons.push({
        text: "Share",
        onPress: () => setSelection({ id: record.id, action: "share" }),
      });
    if (record.canDelete)
      buttons.push({
        text: "Delete",
        style: "destructive",
        onPress: () => setSelection({ id: record.id, action: "remove" }),
      });
    if (!buttons.length) return;
    Alert.alert(record.name, "Choose a file action", [
      ...buttons,
      { text: "Cancel", style: "cancel" },
    ]);
  }

  const header = (
    <View className="gap-4 pb-4">
      <Text className="text-base leading-6 text-muted">
        {familyId
          ? `Files added here are automatically shared with the parents in ${account.group.name}.`
          : "Your personal uploads. Nothing is shared unless you choose to share it."}
      </Text>
      <Button
        label={adding ? "Hide upload choices" : "Add photo or file"}
        accessibilityState={{ expanded: adding }}
        disabled={transfer.busy}
        onPress={() => setAdding(!adding)}
      />
      {adding ? (
        <View className="gap-3">
          <SourceTiles
            disabled={transfer.busy}
            sources={UPLOAD_SOURCES.map(({ source, ...rest }) => ({
              ...rest,
              onPress: () => {
                setAdding(false);
                void transfer.upload(source, familyId);
              },
            }))}
          />
          <Text className="text-center text-sm text-muted">
            PDF, PNG, JPEG or text · Up to 10 MiB. Photos are saved as JPEG.
          </Text>
        </View>
      ) : null}
      {transfer.cameraDenied ? (
        <Button
          secondary
          label="Open settings"
          disabled={transfer.busy}
          onPress={() => void transfer.openSettings()}
        />
      ) : null}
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
      {files.isPlaceholderData ? (
        <StatusText className="text-sm text-muted">
          Updating records…
        </StatusText>
      ) : null}
      {records.length > 0 || filtered ? (
        <GalleryControls
          search={search}
          onSearch={setSearch}
          kind={kind}
          onKind={setKind}
          sort={order.sort}
          order={order.order}
          onSort={(sort) => setOrder(nextSort(order, sort))}
        />
      ) : null}
    </View>
  );

  return (
    <Screen
      title={familyId ? "Family docket" : "My records"}
      onBack={() => router.back()}
    >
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
            onPress={() => setSelection({ id: item.id })}
            onLongPress={() => shortcuts(item)}
            accessibilityHint={
              item.status === "ready" &&
              (item.ownerId === account.user.id || item.canDelete)
                ? "Long press for file actions"
                : undefined
            }
            accessibilityActions={
              item.status === "ready"
                ? [
                    ...(item.ownerId === account.user.id
                      ? [{ name: "share", label: "Share file" }]
                      : []),
                    ...(item.canDelete
                      ? [{ name: "remove", label: "Delete file" }]
                      : []),
                  ]
                : []
            }
            onAccessibilityAction={({ nativeEvent }) => {
              if (item.status !== "ready") return;
              if (
                nativeEvent.actionName === "share" &&
                item.ownerId === account.user.id
              )
                setSelection({ id: item.id, action: "share" });
              if (nativeEvent.actionName === "remove" && item.canDelete)
                setSelection({ id: item.id, action: "remove" });
            }}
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
        action={selection?.action}
        transfer={transfer}
        onShare={() =>
          selected && setSelection({ id: selected.id, action: "share" })
        }
        onClose={() => setSelection(null)}
      />
    </Screen>
  );
}
