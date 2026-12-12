import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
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
  prepareUpload,
  retryUpload,
} from "@/api/client";
import { useAccount } from "@/features/auth/HostedGate";

type FileRecord = components["schemas"]["FileRecord"];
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
const maxBytes = 10485760;

export function useFileTransfer() {
  const account = useAccount()!;
  const client = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [canRetry, setCanRetry] = useState(false);
  const pending = useRef<Pending | null>(null);
  const controller = useRef<AbortController | null>(null);
  const mounted = useRef(true);
  useEffect(
    () => () => {
      mounted.current = false;
      controller.current?.abort();
    },
    [],
  );

  const refresh = (group: string) =>
    client.invalidateQueries({ queryKey: ["files", group] });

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
          await refresh(current.group);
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
    await refresh(current.group);
    setMessage("Saved privately. Open the file to share it.");
  }

  async function choose(existing?: FileRecord) {
    const result = await DocumentPicker.getDocumentAsync({
      type: [...supported],
      multiple: false,
      copyToCacheDirectory: true,
    });
    if (result.canceled || !mounted.current) return;
    const asset = result.assets[0];
    const file = new File(asset.uri);
    if (!file.exists || file.size < 1 || file.size > maxBytes)
      throw new Error("Choose a non-empty file no larger than 10 MiB.");
    const contentType = asset.mimeType ?? file.type;
    if (!supported.includes(contentType as (typeof supported)[number]))
      throw new Error("Choose a PDF, PNG, JPEG or plain text file.");
    const bytes = await file.arrayBuffer();
    if (bytes.byteLength > maxBytes)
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

  return {
    busy,
    message,
    canRetry,
    upload: () => run(() => choose()),
    resume: (record: FileRecord) => run(() => choose(record)),
    retry: () => run(transfer),
    checkSaved: (record: FileRecord) =>
      run(async () => {
        await completeUpload(account.group.id, record.id);
        await refresh(account.group.id);
        setMessage("Saved upload verified.");
      }),
    open: (record: FileRecord, disposition: "inline" | "attachment") =>
      run(async () => {
        const link = await fileDownload(account.group.id, record.id, disposition);
        if (!link.url.startsWith("https://"))
          throw new Error("File access is unavailable.");
        if (mounted.current) await WebBrowser.openBrowserAsync(link.url);
      }),
  };
}
