import { act, render, waitFor } from "@testing-library/react-native";
import { Alert } from "react-native";
import * as Notifications from "expo-notifications";
import { router } from "expo-router";
import { listGroups } from "@/api/client";
import { ReminderRuntime } from "./ReminderRuntime";
const mockSelectGroup = jest.fn();
jest.mock("expo-notifications", () => ({
  setNotificationHandler: jest.fn(),
  addNotificationResponseReceivedListener: jest.fn(() => ({
    remove: jest.fn(),
  })),
  getLastNotificationResponseAsync: jest.fn(async () => null),
  clearLastNotificationResponseAsync: jest.fn(async () => {}),
}));
jest.mock("expo-router", () => ({ router: { push: jest.fn() } }));
jest.mock("@/api/client", () => ({ listGroups: jest.fn() }));
jest.mock("./phoneRegistration", () => ({
  registerPhoneReminders: jest.fn(async () => {}),
}));
jest.mock("@/features/auth/HostedGate", () => ({
  useAccount: () => ({
    user: { id: "parent-a" },
    group: { id: "group-a" },
    selectGroup: mockSelectGroup,
  }),
}));
jest.mock("@/features/auth/session", () => ({ getAccountVersion: () => 1 }));
const response: Notifications.NotificationResponse = {
  actionIdentifier: "default",
  notification: {
    date: 0,
    request: {
      identifier: "synthetic",
      trigger: null,
      content: {
        title: "Common Ground",
        subtitle: null,
        body: "Upcoming event",
        categoryIdentifier: null,
        sound: null,
        data: { route: "calendar", groupId: "group-b", date: "2027-04-04" },
      },
    },
  },
};
beforeEach(() => {
  jest.clearAllMocks();
});
test("notification tap checks current membership before selecting its group and event date", async () => {
  jest
    .mocked(listGroups)
    .mockResolvedValue([
      { id: "group-b", name: "Second group", ownerId: "parent-a" },
    ]);
  render(<ReminderRuntime />);
  const receive = jest.mocked(
    Notifications.addNotificationResponseReceivedListener,
  ).mock.calls[0][0];
  await act(async () => {
    receive(response);
    receive(response);
  });
  await waitFor(() =>
    expect(router.push).toHaveBeenCalledWith({
      pathname: "/(tabs)/calendar",
      params: { date: "2027-04-04" },
    }),
  );
  expect(mockSelectGroup).toHaveBeenCalledWith("group-b");
  expect(listGroups).toHaveBeenCalledTimes(1);
});
test("a stale group notification cannot open a revoked group's calendar", async () => {
  jest.mocked(listGroups).mockResolvedValue([]);
  const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  render(<ReminderRuntime />);
  const receive = jest.mocked(
    Notifications.addNotificationResponseReceivedListener,
  ).mock.calls[0][0];
  await act(async () => receive(response));
  await waitFor(() => expect(alert).toHaveBeenCalled());
  expect(mockSelectGroup).not.toHaveBeenCalled();
  expect(router.push).not.toHaveBeenCalled();
  alert.mockRestore();
});
