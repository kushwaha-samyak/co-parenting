import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { useInfiniteQuery, useQueryClient } from "@tanstack/react-query";
import * as DocumentPicker from "expo-document-picker";
import * as Crypto from "expo-crypto";
import * as WebBrowser from "expo-web-browser";
import { File } from "expo-file-system";
import { fetch as uploadFetch } from "expo/fetch";
import { fromByteArray } from "base64-js";
import type { components } from "@/api/openapi.gen";
import {
  APIError,
  completeUpload,
  fileDownload,
  listFiles,
  prepareUpload,
  retryUpload,
} from "@/api/client";
import { FileActions } from "./FileActions";
import { useAccount } from "@/features/auth/HostedGate";
import { Button } from "@/ui/Button";

type Record = components["schemas"]["FileRecord"];
type Input = components["schemas"]["FileInput"];
type Pending = {
  file: File;
  input: Input;
  command: string;
  group: string;
  recordId?: string;
};
const supported = [
  "application/pdf",
  "image/png",
  "image/jpeg",
  "text/plain",
] as const;
export function Files() {
  const account = useAccount()!;
  const client = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [canRetry, setCanRetry] = useState(false);
  const pending = useRef<Pending | null>(null);
  const controller = useRef<AbortController | null>(null);
  const mounted = useRef(true);
  const [page, setPage] = useState(0);
  useEffect(
    () => () => {
      mounted.current = false;
      controller.current?.abort();
    },
    [],
  );
  const files = useInfiniteQuery({
    queryKey: ["files", account.group.id],
    initialPageParam: "",
    queryFn: ({ pageParam, signal }) =>
      listFiles(account.group.id, pageParam, signal),
    getNextPageParam: (last) => last.nextCursor || undefined,
  });
  async function run(operation: () => Promise<void>) {
    setBusy(true);
    setMessage("");
    try {
      await operation();
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "The file operation could not be confirmed. Retry or check the saved upload.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function transfer() {
    const current = pending.current;
    if (!current || !mounted.current) return;
    if (current.recordId) {
      try {
        await completeUpload(current.group, current.recordId);
        pending.current = null;
        if (mounted.current) {
          setCanRetry(false);
          setMessage("Saved upload verified.");
          await client.invalidateQueries({
            queryKey: ["files", current.group],
          });
        }
        return;
      } catch (error) {
        if (
          !(error instanceof APIError) ||
          !["upload_incomplete", "upload_mismatch"].includes(error.code)
        )
          throw error;
      }
    }
    const ticket = current.recordId
      ? await retryUpload(current.group, current.recordId)
      : await prepareUpload(current.group, current.input, current.command);
    if (!mounted.current) return;
    current.recordId = ticket.file.id;
    if (ticket.file.status !== "ready") {
      controller.current = new AbortController();
      const timer = setTimeout(() => controller.current?.abort(), 30000);
      try {
        let response;
        try {
          response = await uploadFetch(ticket.uploadUrl, {
            method: "PUT",
            headers: ticket.headers,
            body: current.file,
            signal: controller.current.signal,
          });
        } catch {
          throw new Error(
            "The upload was interrupted. Retry the same file or check the saved upload.",
          );
        }
        if (!response.ok)
          throw new Error(
            "The upload could not be confirmed. Retry the same file or check the saved upload.",
          );
      } finally {
        clearTimeout(timer);
      }
      if (!mounted.current) return;
      await completeUpload(current.group, ticket.file.id);
    }
    if (!mounted.current) return;
    pending.current = null;
    setCanRetry(false);
    await client.invalidateQueries({ queryKey: ["files", current.group] });
    setMessage("File verified and saved privately. Use Manage to share it.");
  }
  async function choose(existing?: Record) {
    const result = await DocumentPicker.getDocumentAsync({
      type: [...supported],
      multiple: false,
      copyToCacheDirectory: true,
    });
    if (result.canceled) return;
    if (!mounted.current) return;
    const asset = result.assets[0];
    const file = new File(asset.uri);
    if (!file.exists || file.size < 1 || file.size > 10485760)
      throw new Error("Choose a non-empty file no larger than 10 MiB.");
    const contentType = asset.mimeType ?? file.type;
    if (!supported.includes(contentType as (typeof supported)[number]))
      throw new Error("Choose a PDF, PNG, JPEG or plain text file.");
    const bytes = await file.arrayBuffer();
    if (bytes.byteLength > 10485760)
      throw new Error("The file is larger than 10 MiB.");
    const digest = await Crypto.digest(
      Crypto.CryptoDigestAlgorithm.SHA256,
      bytes,
    );
    const input: Input = {
      name: asset.name,
      contentType: contentType as Input["contentType"],
      size: bytes.byteLength,
      checksum: fromByteArray(new Uint8Array(digest)),
    };
    if (
      existing &&
      (existing.size !== input.size ||
        existing.contentType !== input.contentType ||
        existing.checksum !== input.checksum)
    )
      throw new Error(
        "Resume with the same file bytes and type as the original upload.",
      );
    if (!mounted.current) return;
    pending.current = {
      file,
      input,
      command: Crypto.randomUUID(),
      group: account.group.id,
      recordId: existing?.id,
    };
    setCanRetry(true);
    await transfer();
  }
  const records = files.data?.pages[page]?.files ?? [];
  return (
    <View className="gap-4">
      <Text accessibilityRole="header" className="text-2xl font-semibold">
        Your files and shared files
      </Text>
      <Text>
        Your uploads stay private until you explicitly share them. Files shared
        with you are view only unless the owner grants more access. Uploads are limited
        to 10 MiB and checked against their declared checksum. Do not upload
        real family information to this development environment.
      </Text>
      <Text>Opening a file creates an authorised download link valid for 10 minutes. Open it again to request a fresh link.</Text>
      {message ? <Text accessibilityRole="alert">{message}</Text> : null}
      <Button
        label="Choose and upload file"
        disabled={busy}
        onPress={() => {
          void run(() => choose());
        }}
      />
      {canRetry ? (
        <Button
          secondary
          label="Retry last upload"
          disabled={busy}
          onPress={() => {
            void run(transfer);
          }}
        />
      ) : null}
      {busy ? <ActivityIndicator accessibilityLabel="Working on file" /> : null}
      {files.isPending ? (
        <ActivityIndicator accessibilityLabel="Loading files" />
      ) : null}
      {files.isError ? (
        <>
          <Text>Files could not be loaded.</Text>
          <Button
            secondary
            label="Retry loading files"
            onPress={() => {
              void files.refetch();
            }}
          />
        </>
      ) : null}
      {!files.isPending && !files.isError && records.length === 0 ? (
        <Text>No private or shared files yet.</Text>
      ) : null}
      {records.map((record) => (
        <View className="gap-2 rounded-2xl bg-white p-4" key={record.id}>
          <Text className="font-semibold">{record.name}</Text>
          <Text>
            {record.contentType} · {record.size.toLocaleString()} bytes ·{" "}
            {record.status === "ready" ? "verified" : "upload pending"}
          </Text>
          {record.status === "ready" ? (
            <Button
              secondary
              label={`Open ${record.name}`}
              disabled={busy}
              onPress={() => {
                void run(async () => {
                  const link = await fileDownload(account.group.id, record.id, "inline");
                  if (!link.url.startsWith("https://"))
                    throw new Error("File access is unavailable.");
                  if (mounted.current)
                    await WebBrowser.openBrowserAsync(link.url);
                });
              }}
            />
          ) : (
            <>
              <Button
                secondary
                label={`Resume ${record.name}`}
                disabled={busy}
                onPress={() => {
                  void run(() => choose(record));
                }}
              />
              <Button
                secondary
                label={`Check saved upload for ${record.name}`}
                disabled={busy}
                onPress={() => {
                  void run(async () => {
                    await completeUpload(account.group.id, record.id);
                    await client.invalidateQueries({
                      queryKey: ["files", account.group.id],
                    });
                    setMessage("Saved upload verified.");
                  });
                }}
              />
            </>
          )}

          {record.status === "ready" ? <Button secondary label={`Download ${record.name}`} disabled={busy} onPress={() => {void run(async()=>{
            const link=await fileDownload(account.group.id,record.id);
            if(!link.url.startsWith("https://"))throw new Error("File access is unavailable.");
            if(mounted.current)await WebBrowser.openBrowserAsync(link.url);
          });}} /> : null}
          {record.status === "ready" ? <FileActions record={record} /> : null}
        </View>
      ))}
      {page > 0 ? (
        <Button
          secondary
          label="Previous files page"
          onPress={() => setPage(page - 1)}
        />
      ) : null}
      {files.hasNextPage || (files.data?.pages.length ?? 0) > page + 1 ? (
        <Button
          secondary
          disabled={files.isFetchingNextPage}
          label="Next files page"
          onPress={() => {
            void (async () => {
              if ((files.data?.pages.length ?? 0) <= page + 1)
                await files.fetchNextPage();
              setPage(page + 1);
            })();
          }}
        />
      ) : null}
    </View>
  );
}
