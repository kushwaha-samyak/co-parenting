import * as Crypto from "expo-crypto";
import * as SecureStore from "expo-secure-store";
import type { components } from "@/api/openapi.gen";

export type PendingMessage = {
  id: string;
  draft: components["schemas"]["Draft"];
};
export type MessageRecovery = {
  load: () => Promise<PendingMessage | null>;
  save: (command: PendingMessage) => Promise<void>;
  clear: () => Promise<void>;
};
const options = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };
const chunkSize = 450;
const maxChunks = 128;
const digest = (value: string) =>
  Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, value);

function parseCommand(value: string): PendingMessage {
  const command = JSON.parse(value);
  const draft = command?.draft;
  if (
    typeof command?.id !== "string" || !command.id || command.id.length > 200 ||
    !draft || typeof draft.subject !== "string" || draft.subject.length > 200 ||
    typeof draft.body !== "string" || !draft.body.trim() || draft.body.length > 8000 ||
    typeof draft.confirmed !== "boolean" ||
    (draft.checkedDocumentId !== undefined && typeof draft.checkedDocumentId !== "string")
  ) throw new Error("Stored message recovery is invalid.");
  return command;
}

export function messageRecovery(scope: readonly string[]): MessageRecovery {
  const key = digest(JSON.stringify(scope)).then((hash) => `message-recovery.v1.${hash}`);
  async function load() {
    const prefix = await key;
    const raw = await SecureStore.getItemAsync(prefix, options);
    if (raw === null) return null;
    const manifest = JSON.parse(raw);
    if (!Number.isInteger(manifest.chunks) || manifest.chunks < 1 || manifest.chunks > maxChunks)
      throw new Error("Stored message recovery is invalid.");
    let payload = "";
    for (let i = 0; i < manifest.chunks; i++) {
      const part = await SecureStore.getItemAsync(`${prefix}.${i}`, options);
      if (part === null) throw new Error("Stored message recovery is incomplete.");
      payload += part;
    }
    if (await digest(payload) !== manifest.digest)
      throw new Error("Stored message recovery failed its integrity check.");
    return parseCommand(payload);
  }
  async function clear() {
    const prefix = await key;
    await SecureStore.deleteItemAsync(prefix, options);
    for (let i = 0; i < maxChunks; i++)
      await SecureStore.deleteItemAsync(`${prefix}.${i}`, options);
  }
  return {
    load,
    clear,
    async save(command) {
      const payload = JSON.stringify(command);
      parseCommand(payload);
      const existing = await load();
      if (existing) {
        if (JSON.stringify(existing) !== payload)
          throw new Error("Resolve the original message before sending another.");
        return;
      }
      if (payload.length > chunkSize * maxChunks)
        throw new Error("Message recovery exceeds the device storage limit.");
      await clear();
      const prefix = await key;
      const characters = Array.from(payload);
      const chunks = Math.ceil(characters.length / chunkSize);
      for (let i = 0; i < chunks; i++)
        await SecureStore.setItemAsync(`${prefix}.${i}`, characters.slice(i * chunkSize, (i + 1) * chunkSize).join(""), options);
      // The manifest is committed last; no request may start before save resolves.
      await SecureStore.setItemAsync(prefix, JSON.stringify({ chunks, digest: await digest(payload) }), options);
    },
  };
}
