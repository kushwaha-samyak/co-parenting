import { useState } from "react";
import { Text } from "react-native";
import { router } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import * as WebBrowser from "expo-web-browser";
import {
  completeCalendarAuthorization,
  disconnectCalendar,
  getCalendarConnection,
  getCalendarExports,
  saveCalendarPreferences,
  startCalendarAuthorization,
} from "@/api/client";
import { useAccount } from "@/features/auth/HostedGate";
import { registerPhoneReminders } from "@/features/notifications/phoneRegistration";
import { hosted } from "@/features/auth/session";
import { Button } from "@/ui/Button";
import { Screen } from "@/ui/Screen";
import { CalendarConnectionPanel } from "./CalendarConnectionPanel";
import type { components } from "@/api/openapi.gen";
export function CalendarConnectionsScreen() {
  const account = useAccount();
  const client = useQueryClient();
  const key = ["calendar-connection", account?.user.id, account?.group.id];
  const connection = useQuery({
    queryKey: key,
    enabled: hosted && !!account,
    queryFn: ({ signal }) => getCalendarConnection(signal),
  });
  const exports = useQuery({
    queryKey: ["calendar-exports", account?.user.id, account?.group.id],
    enabled: hosted && !!account,
    queryFn: ({ signal }) => getCalendarExports(signal),
    refetchInterval: (query) =>
      query.state.data?.items.some(
        (item) => item.state === "pending" || item.state === "leased",
      )
        ? 5000
        : false,
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  async function perform(action: () => Promise<void>) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await action();
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "The calendar result could not be confirmed. Refresh before trying again.",
      );
    } finally {
      setBusy(false);
    }
  }
  const refresh = () => {
    void connection.refetch();
    void exports.refetch();
  };
  async function connect() {
    await perform(async () => {
      const authorization = await startCalendarAuthorization();
      const result = await WebBrowser.openAuthSessionAsync(
        authorization.url,
        "commonground://calendar-connect",
        { preferEphemeralSession: true },
      );
      if (result.type !== "success") {
        setMessage(
          "Google permission was not completed. Your shared events remain in the app.",
        );
        refresh();
        return;
      }
      const url = new URL(result.url);
      if (
        url.protocol !== "commonground:" ||
        url.host !== "calendar-connect" ||
        url.searchParams.get("state") !== authorization.state
      )
        throw new Error(
          "The Google connection could not be verified. Start a new connection.",
        );
      const code = url.searchParams.get("code");
      if (!code || url.searchParams.has("error"))
        throw new Error(
          "Google permission was not granted. You can connect again when ready.",
        );
      const updated = await completeCalendarAuthorization({
        code,
        state: authorization.state,
      });
      client.setQueryData(key, updated);
      setMessage(
        "Google Calendar connected for new events and accepted invitations. Enable this Google calendar in Apple Calendar to see the same events there.",
      );
    });
  }
  async function save(input: components["schemas"]["CalendarPreferences"]) {
    await perform(async () => {
      client.setQueryData(key, await saveCalendarPreferences(input));
      setMessage(
        "Choices saved for new events and newly accepted invitations. Enable this phone before scheduling reminders.",
      );
    });
  }
  return (
    <Screen title="Calendar connections" onBack={() => router.back()}>
      {account ? (
        <Text className="px-5 pb-3 text-base font-semibold">
          Group: {account.group.name}
        </Text>
      ) : null}
      {!hosted ? (
        <Text>Calendar connections require a signed-in account.</Text>
      ) : connection.isPending ? (
        <Text>Loading your calendar connection…</Text>
      ) : connection.isError ? (
        <>
          <Text accessibilityRole="alert">
            Your calendar connection could not be loaded. Shared events remain
            in the app.
          </Text>
          <Button label="Retry calendar connection" onPress={refresh} />
        </>
      ) : (
        <CalendarConnectionPanel
          key={JSON.stringify([
            account?.user.id,
            account?.group.id,
            connection.data.preferences,
          ])}
          connection={connection.data}
          exports={exports.data?.items ?? []}
          busy={busy}
          error={
            error ||
            (exports.isError
              ? "Sync status could not be refreshed. Open Manage connection to retry."
              : "")
          }
          message={message}
          onConnect={connect}
          onDisconnect={() =>
            perform(async () => {
              client.setQueryData(key, await disconnectCalendar());
              setMessage(
                "Google Calendar disconnected. Existing calendar copies and invitations remain.",
              );
              refresh();
            })
          }
          onSave={save}
          onEnableNotifications={() =>
            perform(async () => {
              await registerPhoneReminders(true);
              setMessage(
                "This phone is registered for discreet Common Ground reminders. Choose and save a reminder time above.",
              );
            })
          }
          onRefresh={refresh}
        />
      )}
    </Screen>
  );
}
