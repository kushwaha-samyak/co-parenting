import { fireEvent, render, screen } from "@testing-library/react-native";
import { ActionRow } from "./ActionRow";

test("action rows are named controls and only navigate when enabled", () => {
  const onPress = jest.fn();
  const view = render(<ActionRow label="My records" onPress={onPress} />);
  fireEvent.press(screen.getByRole("button", { name: "My records" }));
  expect(onPress).toHaveBeenCalledTimes(1);
  view.rerender(<ActionRow label="My records" onPress={onPress} disabled />);
  expect(screen.getByRole("button", { name: "My records" })).toHaveProp(
    "accessibilityState",
    { disabled: true },
  );
  fireEvent.press(screen.getByRole("button", { name: "My records" }));
  expect(onPress).toHaveBeenCalledTimes(1);
});
