import {
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";
import { CalendarConnectionPanel } from "./CalendarConnectionPanel";
const connection = {
  available: true,
  reminderAttention: 0,
  state: "disconnected" as const,
  calendar: "Google primary calendar",
  scope: "calendar.events.owned",
  preferences: {
    includeTitle: false,
    reminderMinutes: -1 as const,
    allDayTime: "09:00",
    quietStart: "",
    quietEnd: "",
  },
};
test("requires explicit external disclosure before opening consent and keeps safe reminder defaults", async () => {
  const connect = jest.fn().mockResolvedValue(undefined);
  const save = jest.fn().mockResolvedValue(undefined);
  render(
    <CalendarConnectionPanel
      connection={connection}
      exports={[]}
      busy={false}
      error=""
      message=""
      onConnect={connect}
      onDisconnect={jest.fn()}
      onSave={save}
      onEnableNotifications={jest.fn()}
      onRefresh={jest.fn()}
    />,
  );
  expect(
    screen.getByRole("button", { name: "Connect Google Calendar" }),
  ).toBeDisabled();
  fireEvent.press(
    screen.getByRole("checkbox", {
      name: "I understand that new group events will be copied to my Google calendar",
    }),
  );
  fireEvent.press(
    screen.getByRole("button", { name: "Connect Google Calendar" }),
  );
  await waitFor(() => expect(connect).toHaveBeenCalledTimes(1));
  fireEvent.press(screen.getByRole("radio", { name: "15 minutes before" }));
  fireEvent.press(
    screen.getByRole("button", { name: "Save reminder and privacy choices" }),
  );
  await waitFor(() =>
    expect(save).toHaveBeenCalledWith({
      ...connection.preferences,
      reminderMinutes: 15,
    }),
  );
  expect(
    screen.getByText(/Google account to Apple Calendar/),
  ).toBeOnTheScreen();
});
test("does not claim a pending export is visible in Apple Calendar", () => {
  render(
    <CalendarConnectionPanel
      connection={{ ...connection, state: "connected" }}
      exports={[{ eventId: "synthetic", state: "pending" }]}
      busy={false}
      error=""
      message=""
      onConnect={jest.fn()}
      onDisconnect={jest.fn()}
      onSave={jest.fn()}
      onEnableNotifications={jest.fn()}
      onRefresh={jest.fn()}
    />,
  );
  expect(
    screen.getByText("1 event syncing to Google Calendar"),
  ).toBeOnTheScreen();
  expect(screen.queryByText("Added to Apple Calendar")).toBeNull();
});
