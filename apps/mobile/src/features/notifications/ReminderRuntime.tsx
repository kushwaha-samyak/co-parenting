import { useEffect } from "react";
import { listGroups } from "@/api/client";
import { getAccountVersion } from "@/features/auth/session";
import { AppState, Alert } from "react-native";
import * as Notifications from "expo-notifications";
import { router } from "expo-router";
import { useAccount } from "@/features/auth/HostedGate";
import { registerPhoneReminders } from "./phoneRegistration";
export function ReminderRuntime() {
  const account = useAccount();
  const userId = account?.user.id,
    groupId = account?.group.id;
  useEffect(() => {
    if (!userId || !groupId) return;
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    });
    const refresh = () => void registerPhoneReminders(false).catch(() => {});
    refresh();
    const lifecycle = AppState.addEventListener("change", (state) => {
      if (state === "active") refresh();
    });
    // Navigate to an authorised calendar read; notification text/data never supplies event detail.
    const handled = new Set<string>();
    const open = async (response: Notifications.NotificationResponse) => {
      const request = response.notification.request;
      if (
        request.content.data?.route !== "calendar" ||
        handled.has(request.identifier)
      )
        return;
      handled.add(request.identifier);
      void Notifications.clearLastNotificationResponseAsync();
      const version = getAccountVersion();
      try {
        const groups = await listGroups();
        if (version !== getAccountVersion()) return;
        const group = groups.find(
          (value) => value.id === request.content.data?.groupId,
        );
        if (!group) {
          Alert.alert(
            "Event unavailable",
            "This event is not in one of your current groups. Open your calendar to review your current events.",
          );
          return;
        }
        if (group.id !== account?.group.id) account?.selectGroup(group.id);
        const date =
          typeof request.content.data?.date === "string"
            ? request.content.data.date
            : "";
        router.push({ pathname: "/(tabs)/calendar", params: { date } });
      } catch {
        Alert.alert(
          "Calendar unavailable",
          "Your access could not be checked. Reopen the app when connected and review the event.",
        );
      }
    };
    const received = Notifications.addNotificationResponseReceivedListener(
      (response) => void open(response),
    );
    let active = true;
    void Notifications.getLastNotificationResponseAsync()
      .then((response) => {
        if (active && response) void open(response);
      })
      .catch(() => {});
    return () => {
      active = false;
      lifecycle.remove();
      received.remove();
      Notifications.setNotificationHandler(null);
    };
  }, [userId, groupId, account]);
  return null;
}
