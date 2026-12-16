import { fireEvent, render, screen } from "@testing-library/react-native";
import { Platform, Text } from "react-native";
import { TabButton } from "./TabButton";

jest.mock("react-native-reanimated", () => ({
  __esModule: true,
  default: { View: jest.requireActual("react-native").View },
  useSharedValue: (value: number) => ({ value }),
  useAnimatedStyle: () => ({}),
  withSpring: (value: number) => value,
  ReduceMotion: { System: "system" },
}));

afterEach(() => {
  jest.restoreAllMocks();
});

test.each(["ios", "android"] as const)(
  "%s exposes the selected tab and preserves navigation and long-press actions",
  (platform) => {
    jest.replaceProperty(Platform, "OS", platform);
    const role = platform === "ios" ? "button" : "tab";
    const onPress = jest.fn();
    const onLongPress = jest.fn();
    const view = render(
      <TabButton
        aria-selected
        aria-label="Messages"
        onPress={onPress}
        onLongPress={onLongPress}
      >
        <Text>Messages</Text>
      </TabButton>,
    );
    const tab = screen.getByRole(role, { name: "Messages", selected: true });
    fireEvent.press(tab);
    fireEvent(tab, "longPress");
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(onLongPress).toHaveBeenCalledTimes(1);
    view.rerender(
      <TabButton aria-selected={false} aria-label="Messages">
        <Text>Messages</Text>
      </TabButton>,
    );
    expect(
      screen.getByRole(role, { name: "Messages", selected: false }),
    ).toBeTruthy();
  },
);

test("hover and keyboard focus provide feedback without selecting or navigating", () => {
  const tabRole = Platform.OS === "ios" ? "button" : "tab";
  const onPress = jest.fn();
  render(
    <TabButton aria-selected={false} aria-label="Calendar" onPress={onPress}>
      <Text>Calendar</Text>
    </TabButton>,
  );
  const tab = screen.getByRole(tabRole, { name: "Calendar" });
  fireEvent(tab, "hoverIn");
  fireEvent(tab, "focus");
  expect(onPress).not.toHaveBeenCalled();
  expect(
    screen.getByRole(tabRole, { name: "Calendar", selected: false }),
  ).toBeTruthy();
  fireEvent(tab, "blur");
  fireEvent(tab, "hoverOut");
  fireEvent.press(tab);
  expect(onPress).toHaveBeenCalledTimes(1);
});
