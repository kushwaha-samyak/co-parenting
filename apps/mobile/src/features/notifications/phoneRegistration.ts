import Constants from "expo-constants";
import * as Crypto from "expo-crypto";
import * as Notifications from "expo-notifications";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";
import {
  registerNotificationDevice,
  unregisterNotificationDevice,
} from "@/api/client";
import { getAccountVersion, hasSession } from "@/features/auth/session";
const installationKey = "common-ground.notification-installation.v1";
async function installation() {
  let id = await SecureStore.getItemAsync(installationKey);
  if (!id) {
    id = Crypto.randomUUID();
    await SecureStore.setItemAsync(installationKey, id);
  }
  return id;
}
export async function registerPhoneReminders(prompt: boolean) {
  const accountVersion = getAccountVersion();
  const projectId =
    Constants.expoConfig?.extra?.eas?.projectId ??
    Constants.easConfig?.projectId;
  if (typeof projectId !== "string")
    throw new Error("Phone notifications are not configured for this build.");
  if (Platform.OS === "android")
    await Notifications.setNotificationChannelAsync("calendar", {
      name: "Calendar reminders",
      importance: Notifications.AndroidImportance.DEFAULT,
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.PRIVATE,
    });
  let permission = await Notifications.getPermissionsAsync();
  if (!permission.granted && prompt && permission.canAskAgain)
    permission = await Notifications.requestPermissionsAsync();
  if (!permission.granted) {
    if (prompt)
      throw new Error(
        "Allow Common Ground notifications in your phone settings, then enable reminders again.",
      );
    return;
  }
  let token: Notifications.ExpoPushToken;
  try {
    token = await Notifications.getExpoPushTokenAsync({ projectId });
  } catch {
    throw new Error(
      "Reminders could not be enabled. Check your connection and notification settings, then try again.",
    );
  }
  const id = await installation();
  if (accountVersion !== getAccountVersion())
    throw new Error(
      "Your account changed. Reopen Calendar settings to enable reminders.",
    );
  await registerNotificationDevice(id, token.data);
}
export async function unregisterPhoneReminders() {
  if (!hasSession()) return;
  const id = await SecureStore.getItemAsync(installationKey);
  if (id) await unregisterNotificationDevice(id);
}
