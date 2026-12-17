import { useEffect, useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Alert, Linking, Platform } from "react-native";
import { officeExtension } from "./format";
import { canReadInApp } from "@/features/reader/officeContent";
import { clearOpenedCopy, openOfficeFile } from "./openOfficeFile";
import {
  CameraPermissionError,
  FileSelectionError,
  pickGalleryFile,
  removePickerCopy,
  supportedFileTypes as supported,
  type UploadSource,
} from "./pickGalleryFile";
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
  onReady?: (record: FileRecord) => void;
};

class FileTransferError extends Error {}

const maxBytes = 10485760;

/** Keeps the end of a long name, so the file extension survives the API limit. */
function prefixedName(prefix: string, name: string) {
  return prefix ? prefix + name.slice(-(200 - prefix.length)) : name;
}

export function useFileTransfer() {
  const account = useAccount()!;
  const client = useQueryClient();
  const scopeKey = `${account.user.id}:${account.group.id}`;
  const token = useMemo(() => Symbol(scopeKey), [scopeKey]);
  const lifecycle = useRef({ token, active: true, running: false });
  const initialState = {
    scopeKey,
    busy: false,
    message: "",
    canRetry: false,
    cameraDenied: false,
    reading: undefined as FileRecord | undefined,
  };
  const [state, setState] = useState(initialState);
  const { busy, message, canRetry, cameraDenied, reading } =
    state.scopeKey === scopeKey ? state : initialState;
  function update(patch: Partial<typeof initialState>) {
    setState((previous) => ({
      ...(previous.scopeKey === scopeKey ? previous : initialState),
      ...patch,
    }));
  }
  const setBusy = (value: boolean) => update({ busy: value });
  const setMessage = (value: string) => update({ message: value });
  const setCanRetry = (value: boolean) => update({ canRetry: value });
  const setCameraDenied = (value: boolean) => update({ cameraDenied: value });
  const pending = useRef<Pending | null>(null);
  const controller = useRef<AbortController | null>(null);
  const active = () =>
    lifecycle.current.active && lifecycle.current.token === token;
  useEffect(() => {
    lifecycle.current = { token, active: true, running: false };
    return () => {
      lifecycle.current.active = false;
      controller.current?.abort();
      clearOpenedCopy();
      if (pending.current) removePickerCopy(pending.current.file.uri);
      pending.current = null;
    };
  }, [token]);

  const refresh = (group: string) =>
    client.invalidateQueries({ queryKey: ["files", group] });

  async function run(operation: () => Promise<void>) {
    if (!active() || lifecycle.current.running) return;
    lifecycle.current.running = true;
    setBusy(true);
    setMessage("");
    setCameraDenied(false);
    try {
      await operation();
    } catch (error) {
      if (!active()) return;
      setCameraDenied(error instanceof CameraPermissionError);
      setMessage(
        error instanceof APIError ||
          error instanceof FileSelectionError ||
          error instanceof FileTransferError
          ? error.message
          : "The file operation could not be confirmed. Retry or check the saved upload.",
      );
    } finally {
      if (active()) {
        lifecycle.current.running = false;
        setBusy(false);
      }
    }
  }

  // The caller decides what happens next, so the general "saved" message would mislead.
  function deliver(current: Pending, saved: FileRecord) {
    if (!current.onReady) return;
    setMessage("");
    current.onReady(saved);
  }

  async function transfer() {
    const current = pending.current;
    if (!current || !active()) return;
    if (current.recordId) {
      try {
        const saved = await completeUpload(current.group, current.recordId);
        if (!active()) return;
        removePickerCopy(current.file.uri);
        pending.current = null;
        if (active()) {
          setCanRetry(false);
          setMessage("Saved upload verified.");
          await refresh(current.group);
          if (active()) deliver(current, saved);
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
    if (!active()) return;
    current.recordId = ticket.file.id;
    let saved = ticket.file;
    if (ticket.file.status !== "ready") {
      const uploadController = new AbortController();
      controller.current = uploadController;
      const timer = setTimeout(() => uploadController.abort(), 30000);
      try {
        let response;
        try {
          response = await uploadFetch(ticket.uploadUrl, {
            method: "PUT",
            headers: ticket.headers,
            body: current.file,
            signal: uploadController.signal,
          });
        } catch {
          throw new FileTransferError(
            "The upload was interrupted. Retry the same file or check the saved upload.",
          );
        }
        if (!response.ok)
          throw new FileTransferError(
            "The upload could not be confirmed. Retry the same file or check the saved upload.",
          );
      } finally {
        clearTimeout(timer);
      }
      if (!active()) return;
      try {
        saved = await completeUpload(current.group, ticket.file.id);
      } catch (error) {
        if (
          error instanceof APIError &&
          error.code === "upload_mismatch" &&
          officeExtension(current.input.contentType)
        ) {
          // The same bytes would be refused again, so offer no retry.
          if (active()) {
            removePickerCopy(current.file.uri);
            pending.current = null;
            setCanRetry(false);
          }
          throw new FileTransferError(
            "This file was not accepted. Word and Excel files can't have macros or a password. Choose another file, or save it as a PDF.",
          );
        }
        throw error;
      }
    }
    if (!active()) return;
    removePickerCopy(current.file.uri);
    pending.current = null;
    setCanRetry(false);
    await refresh(current.group);
    if (!active()) return;
    setMessage(
      current.input.familyId
        ? "Saved to the family docket."
        : "Saved privately. Open the file to share it.",
    );
    deliver(current, saved);
  }

  async function choose(
    source: UploadSource,
    existing?: FileRecord,
    familyId?: string,
    namePrefix = "",
    onReady?: Pending["onReady"],
  ) {
    const asset = await pickGalleryFile(source);
    if (!asset) return;
    if (!active()) {
      removePickerCopy(asset.uri);
      return;
    }
    try {
      const file = new File(asset.uri);
      if (!file.exists || file.size < 1 || file.size > maxBytes)
        throw new FileTransferError(
          "Choose a non-empty file no larger than 10 MiB.",
        );
      const contentType = asset.mimeType ?? file.type;
      if (!supported.includes(contentType))
        throw new FileTransferError(
          "Choose a PDF, Word, Excel, PNG, JPEG or plain text file.",
        );
      const bytes = await file.arrayBuffer();
      if (bytes.byteLength > maxBytes)
        throw new FileTransferError("The file is larger than 10 MiB.");
      const digest = await Crypto.digest(
        Crypto.CryptoDigestAlgorithm.SHA256,
        bytes,
      );
      const input: Input = {
        name: prefixedName(namePrefix, asset.name),
        contentType: contentType as Input["contentType"],
        size: bytes.byteLength,
        checksum: fromByteArray(new Uint8Array(digest)),
        ...((existing?.familyId ?? familyId)
          ? { familyId: existing?.familyId ?? familyId }
          : {}),
      };
      if (
        existing &&
        (existing.size !== input.size ||
          existing.contentType !== input.contentType ||
          existing.checksum !== input.checksum)
      )
        throw new FileTransferError(
          "Resume with the same file bytes and type as the original upload.",
        );
      if (!active()) {
        removePickerCopy(asset.uri);
        return;
      }
      if (pending.current) removePickerCopy(pending.current.file.uri);
      pending.current = {
        file,
        input,
        command: Crypto.randomUUID(),
        group: account.group.id,
        recordId: existing?.id,
        onReady,
      };
      setCanRetry(true);
    } catch (error) {
      removePickerCopy(asset.uri);
      throw error;
    }
    await transfer();
  }

  const openOutside = (
    record: FileRecord,
    disposition: "inline" | "attachment",
  ) =>
    run(async () => {
      const link = await fileDownload(
        account.group.id,
        record.id,
        disposition,
      );
      if (!link.url.startsWith("https://"))
        throw new FileTransferError("File access is unavailable.");
      if (!active()) return;
      if (
        Platform.OS !== "android" ||
        disposition !== "inline" ||
        !officeExtension(record.contentType)
      ) {
        await WebBrowser.openBrowserAsync(link.url);
        return;
      }
      const show = await openOfficeFile(link.url, record.contentType);
      if (!active()) {
        clearOpenedCopy();
        return;
      }
      try {
        await show();
      } catch {
        clearOpenedCopy();
        if (active())
          Alert.alert(
            "No app could open this file",
            "Install Word, Excel, Google Docs or Google Sheets on this phone, then try again.",
          );
      }
    });

  return {
    busy,
    message,
    canRetry,
    cameraDenied,
    openSettings: () =>
      run(async () => {
        try {
          await Linking.openSettings();
        } catch {
          throw new FileTransferError(
            "Open your device Settings to allow camera access.",
          );
        }
      }),
    upload: (
      source: UploadSource = "files",
      familyId?: string,
      namePrefix?: string,
      onReady?: Pending["onReady"],
    ) => run(() => choose(source, undefined, familyId, namePrefix, onReady)),
    resume: (record: FileRecord) => run(() => choose("files", record)),
    retry: () => run(transfer),
    checkSaved: (record: FileRecord) =>
      run(async () => {
        await completeUpload(account.group.id, record.id);
        if (!active()) return;
        await refresh(account.group.id);
        if (!active()) return;
        setMessage("Saved upload verified.");
      }),
    /** The Word or Excel file now open in FileReader. */
    reading,
    closeReader: () => update({ reading: undefined }),
    openElsewhere: (record: FileRecord) => openOutside(record, "inline"),
    open: async (record: FileRecord, disposition: "inline" | "attachment") => {
      if (disposition === "inline" && canReadInApp(record.contentType))
        update({ reading: record, message: "" });
      else await openOutside(record, disposition);
    },
  };
}
