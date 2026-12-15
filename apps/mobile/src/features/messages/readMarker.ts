import { useCallback } from "react";
import * as Crypto from "expo-crypto";
import * as SecureStore from "expo-secure-store";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { components } from "@/api/openapi.gen";
import { useAccount } from "@/features/auth/HostedGate";

type Message = components["schemas"]["Message"];
type Marker = { key: string; readAt: string };

export function newestFirst(messages: Message[]) {
  return [...messages].sort(
    (a, b) => Date.parse(b.sentAt) - Date.parse(a.sentAt),
  );
}
export function receivedSince(messages: Message[], me: string, readAt: string) {
  const since = Date.parse(readAt) || 0;
  return messages.filter(
    (message) => message.sender !== me && Date.parse(message.sentAt) > since,
  );
}

/**
 * When this adult last opened Messages, per account and family. It stays on this
 * device: it is never sent to the server or shown to the co-parent.
 */
export function useReadMarker() {
  const account = useAccount();
  const client = useQueryClient();
  const scope = JSON.stringify([
    account?.user.id ?? "local",
    account?.group.id ?? "local",
  ]);
  const marker = useQuery({
    queryKey: ["messages-read", scope],
    staleTime: Infinity,
    retry: false,
    queryFn: async (): Promise<Marker> => {
      const key = `messages-read.${await Crypto.digestStringAsync(
        Crypto.CryptoDigestAlgorithm.SHA256,
        scope,
      )}`;
      return { key, readAt: (await SecureStore.getItemAsync(key)) ?? "" };
    },
  });
  const saved = marker.data;
  const markRead = useCallback(
    (sentAt: string) => {
      if (!saved || Date.parse(sentAt) <= (Date.parse(saved.readAt) || 0))
        return;
      client.setQueryData<Marker>(["messages-read", scope], {
        ...saved,
        readAt: sentAt,
      });
      // If saving fails, the message simply shows as new after a restart.
      void SecureStore.setItemAsync(saved.key, sentAt).catch(() => {});
    },
    [client, saved, scope],
  );
  return {
    readAt: saved?.readAt ?? "",
    loading: marker.isPending,
    unavailable: marker.isError,
    markRead,
  };
}
