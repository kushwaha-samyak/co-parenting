import { Platform } from "react-native";
import * as Notifications from "expo-notifications";
import * as SecureStore from "expo-secure-store";
import { registerNotificationDevice } from "@/api/client";
import { getAccountVersion } from "@/features/auth/session";
import { registerPhoneReminders } from "./phoneRegistration";
jest.mock("expo-constants", () => ({
  __esModule: true,
  default: {
    expoConfig: { extra: { eas: { projectId: "synthetic-project" } } },
  },
}));
jest.mock("expo-crypto", () => ({
  randomUUID: () => "synthetic-installation",
}));
jest.mock("expo-device", () => ({ isDevice: false }));
jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
}));
jest.mock("expo-notifications", () => ({
  AndroidImportance: { DEFAULT: 3 },
  AndroidNotificationVisibility: { PRIVATE: 0 },
  setNotificationChannelAsync: jest.fn(),
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
  getExpoPushTokenAsync: jest.fn(),
}));
jest.mock("@/api/client", () => ({
  registerNotificationDevice: jest.fn(),
  unregisterNotificationDevice: jest.fn(),
}));
jest.mock("@/features/auth/session", () => ({
  hasSession: () => true,
  getAccountVersion: jest.fn(),
}));
beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(getAccountVersion).mockReturnValue(1);
  jest.replaceProperty(Platform, "OS", "android");
  jest
    .mocked(SecureStore.getItemAsync)
    .mockResolvedValue("synthetic-installation");
  jest
    .mocked(Notifications.getPermissionsAsync)
    .mockResolvedValue({
      granted: false,
      canAskAgain: true,
    } as Notifications.NotificationPermissionsStatus);
  jest
    .mocked(Notifications.requestPermissionsAsync)
    .mockResolvedValue({
      granted: true,
    } as Notifications.NotificationPermissionsStatus);
  jest
    .mocked(Notifications.getExpoPushTokenAsync)
    .mockResolvedValue({ type: "expo", data: "ExponentPushToken[synthetic]" });
});
test("a supported Android emulator can enable app reminders after explicit permission", async () => {
  await expect(registerPhoneReminders(true)).resolves.toBeUndefined();
  expect(Notifications.setNotificationChannelAsync).toHaveBeenCalledWith(
    "calendar",
    expect.objectContaining({ lockscreenVisibility: 0 }),
  );
  expect(
    jest.mocked(Notifications.setNotificationChannelAsync).mock
      .invocationCallOrder[0],
  ).toBeLessThan(
    jest.mocked(Notifications.requestPermissionsAsync).mock
      .invocationCallOrder[0],
  );
  expect(Notifications.getExpoPushTokenAsync).toHaveBeenCalledWith({
    projectId: "synthetic-project",
  });
  expect(registerNotificationDevice).toHaveBeenCalledWith(
    "synthetic-installation",
    "ExponentPushToken[synthetic]",
  );
});
test("provider registration failure shows recovery guidance without leaking SDK details", async () => {
  jest
    .mocked(Notifications.getExpoPushTokenAsync)
    .mockRejectedValue(new Error("synthetic-provider-private-detail"));
  await expect(registerPhoneReminders(true)).rejects.toThrow(
    "Reminders could not be enabled. Check your connection and notification settings, then try again.",
  );
  expect(registerNotificationDevice).not.toHaveBeenCalled();
});
test("denied notifications never fetch a push token or register the device", async () => {
  jest
    .mocked(Notifications.getPermissionsAsync)
    .mockResolvedValue({
      granted: false,
      canAskAgain: false,
    } as Notifications.NotificationPermissionsStatus);
  await expect(registerPhoneReminders(true)).rejects.toThrow(
    "Allow Common Ground notifications in your phone settings",
  );
  expect(Notifications.getExpoPushTokenAsync).not.toHaveBeenCalled();
  expect(registerNotificationDevice).not.toHaveBeenCalled();
});

test("an account change during permission setup cannot register the replacement account", async () => {
  jest.mocked(getAccountVersion).mockReturnValueOnce(1).mockReturnValue(2);
  await expect(registerPhoneReminders(true)).rejects.toThrow(
    "Your account changed. Reopen Calendar settings to enable reminders.",
  );
  expect(registerNotificationDevice).not.toHaveBeenCalled();
});
