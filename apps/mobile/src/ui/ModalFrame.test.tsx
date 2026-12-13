import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { AccessibilityInfo, Text } from "react-native";
import { ModalFrame } from "./ModalFrame";

jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);

test("native dismissal returns to its owner and reduced motion disables animation", async () => {
  jest
    .spyOn(AccessibilityInfo, "isReduceMotionEnabled")
    .mockResolvedValue(true);
  const close = jest.fn();
  render(
    <ModalFrame visible onClose={close}>
      <Text>File details</Text>
    </ModalFrame>,
  );
  await act(async () => {});
  expect(screen.getByText("File details")).toBeVisible();
  expect(screen.getByTestId("modal-frame").props.animationType).toBe("none");
  fireEvent(screen.getByTestId("modal-frame"), "requestClose");
  expect(close).toHaveBeenCalledTimes(1);
});

test("hidden modal does not retain private detail content", async () => {
  render(
    <ModalFrame visible={false} onClose={jest.fn()}>
      <Text>Private detail</Text>
    </ModalFrame>,
  );
  await act(async () => {});
  expect(screen.queryByText("Private detail")).toBeNull();
});
