import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { fetch as fileFetch } from "expo/fetch";
import {
  ActivityIndicator,
  FlatList,
  ScrollView,
  Text,
  View,
} from "react-native";
import { fileDownload } from "@/api/client";
import type { components } from "@/api/openapi.gen";
import { useAccount } from "@/features/auth/HostedGate";
import type { useFileTransfer } from "@/features/gallery/useFileTransfer";
import { Button } from "@/ui/Button";
import { ModalFrame } from "@/ui/ModalFrame";
import { SelectField } from "@/ui/SelectField";
import {
  readOffice,
  type OfficeContent,
  type Sheet,
  type WordBlock,
} from "./officeContent";

type FileRecord = components["schemas"]["FileRecord"];
type Transfer = ReturnType<typeof useFileTransfer>;

/** Shows the Word or Excel file a transfer has open. Its content stays in memory. */
export function FileReader({ transfer }: { transfer: Transfer }) {
  const record = transfer.reading;
  if (!record) return null;
  return (
    <ModalFrame visible onClose={transfer.closeReader}>
      <Reader record={record} transfer={transfer} />
    </ModalFrame>
  );
}

function Reader({
  record,
  transfer,
}: {
  record: FileRecord;
  transfer: Transfer;
}) {
  const account = useAccount()!;
  const bytes = useQuery({
    queryKey: ["file-content", account.group.id, account.user.id, record.id],
    queryFn: async ({ signal }) => {
      const link = await fileDownload(account.group.id, record.id, "inline");
      if (!link.url.startsWith("https://"))
        throw new Error("File access is unavailable.");
      const response = await fileFetch(link.url, { signal });
      if (!response.ok) throw new Error("File access is unavailable.");
      return parse(await response.arrayBuffer(), record.contentType);
    },
    retry: false,
    staleTime: Infinity,
    // Private content is dropped as soon as the reader closes.
    gcTime: 0,
  });
  return (
    <View className="flex-1">
      <View className="flex-row items-center justify-between gap-3 px-5 pt-3">
        <Text
          accessibilityRole="header"
          numberOfLines={2}
          className="flex-1 text-xl font-semibold text-ink"
        >
          {record.name}
        </Text>
        <Button variant="text" label="Done" onPress={transfer.closeReader} />
      </View>
      <View className="flex-1">
        {bytes.isPending ? (
          <View className="flex-1 items-center justify-center">
            <ActivityIndicator accessibilityLabel="Opening file" />
          </View>
        ) : bytes.isError ? (
          <View className="gap-3 p-5">
            <Text accessibilityRole="alert" className="leading-6 text-ink">
              The file could not be loaded. It may no longer be shared with you,
              or your connection dropped.
            </Text>
            <Button
              secondary
              label="Try again"
              onPress={() => void bytes.refetch()}
            />
          </View>
        ) : !bytes.data ? (
          <Text
            accessibilityRole="alert"
            className="p-5 leading-6 text-ink"
          >
            This file can’t be shown here. Open it in another app instead.
          </Text>
        ) : bytes.data.kind === "word" ? (
          <WordText blocks={bytes.data.blocks} notes={bytes.data.notes} />
        ) : (
          <Sheets sheets={bytes.data.sheets} notes={bytes.data.notes} />
        )}
      </View>
      <View className="gap-2 border-t border-gray-200 px-5 py-3">
        {transfer.message ? (
          <Text accessibilityRole="alert" className="text-ink">
            {transfer.message}
          </Text>
        ) : null}
        <Text className="text-sm text-muted">
          Simple view. The layout differs from the original.
        </Text>
        <Button
          secondary
          label="Open in another app"
          disabled={transfer.busy}
          onPress={() => void transfer.openElsewhere(record)}
        />
      </View>
    </View>
  );
}

/** Null means the file arrived but has no content this reader understands. */
function parse(data: ArrayBuffer, contentType: string): OfficeContent | null {
  try {
    return readOffice(new Uint8Array(data), contentType);
  } catch {
    return null;
  }
}

function Notes({ notes }: { notes: string[] }) {
  return notes.length ? (
    <View className="gap-1 rounded-2xl bg-white p-4">
      {notes.map((note) => (
        <Text key={note} className="text-sm text-muted">
          {note}
        </Text>
      ))}
    </View>
  ) : null;
}

function WordText({ blocks, notes }: { blocks: WordBlock[]; notes: string[] }) {
  return (
    <FlatList
      data={blocks}
      keyExtractor={(_, index) => String(index)}
      contentContainerStyle={{ padding: 20, gap: 12 }}
      ListHeaderComponent={<Notes notes={notes} />}
      ListEmptyComponent={
        <Text className="text-muted">This document has no text.</Text>
      }
      renderItem={({ item }) =>
        item.kind === "table" ? (
          <ScrollView horizontal>
            <View>
              {item.rows.map((row, index) => (
                <Row key={index} cells={row} />
              ))}
            </View>
          </ScrollView>
        ) : (
          <Text
            selectable
            accessibilityRole={item.heading ? "header" : undefined}
            className={
              item.heading
                ? "text-lg font-semibold text-ink"
                : "text-base leading-6 text-ink"
            }
          >
            {item.text}
          </Text>
        )
      }
    />
  );
}

function Sheets({ sheets, notes }: { sheets: Sheet[]; notes: string[] }) {
  const [index, setIndex] = useState(0);
  const labels = sheets.map(({ name }, item) => `${item + 1}. ${name}`);
  const { rows } = sheets[index];
  return (
    <View className="flex-1 gap-3 pt-3">
      <View className="gap-3 px-5">
        <Notes notes={notes} />
        {sheets.length > 1 ? (
          <SelectField
            label="Sheet"
            value={labels[index]}
            options={labels}
            onChange={(label) => setIndex(labels.indexOf(label))}
          />
        ) : null}
      </View>
      {rows.length ? (
        <ScrollView horizontal contentContainerStyle={{ paddingHorizontal: 20 }}>
          <FlatList
            key={index}
            data={rows}
            keyExtractor={(_, row) => String(row)}
            renderItem={({ item }) => <Row cells={item} />}
          />
        </ScrollView>
      ) : (
        <Text className="px-5 text-muted">This sheet is empty.</Text>
      )}
    </View>
  );
}

function Row({ cells }: { cells: string[] }) {
  return (
    <View
      accessible
      accessibilityLabel={cells.filter(Boolean).join(", ") || "Blank row"}
      className="flex-row"
    >
      {cells.map((cell, index) => (
        <View
          key={index}
          style={{ width: 144 }}
          className="border-b border-r border-gray-200 bg-white px-2 py-2"
        >
          <Text className="text-sm text-ink">{cell}</Text>
        </View>
      ))}
    </View>
  );
}
