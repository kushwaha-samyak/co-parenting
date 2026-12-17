import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { Alert, BackHandler, Keyboard, Text } from "react-native";
import { Button } from "./Button";
import { Screen } from "./Screen";
import { useAndroidBack, useDiscardDraft } from "./useDiscardDraft";

jest.mock("expo-symbols", () => ({ SymbolView: "SymbolView" }));
jest.mock("@/features/auth/session", () => ({ hosted: true }));
jest.mock("@/features/notifications/NotificationBell", () => ({
  NotificationBell: () => null,
}));
jest.mock("@/features/profile/AccountMenu", () => ({
  AccountMenu: () => null,
}));

let pressPhoneBack: () => boolean | null | undefined;
const remove = jest.fn();
beforeEach(() => {
  remove.mockReset();
  pressPhoneBack = () => false;
  jest.spyOn(Alert, "alert").mockReset();
  jest.spyOn(BackHandler, "addEventListener").mockImplementation((_, next) => {
    pressPhoneBack = () => next({} as never);
    return { remove };
  });
});
afterEach(() => jest.restoreAllMocks());

function Draft({
  locked = false,
  onDiscard,
}: {
  locked?: boolean;
  onDiscard: () => void;
}) {
  const discard = useDiscardDraft({
    locked,
    title: "Discard this event?",
    detail: "Your unsaved details will be lost.",
    onDiscard,
  });
  return <Button label="Discard" onPress={discard} />;
}
const back = () => screen.getByRole("button", { name: "Go back" });

test("the header arrow and phone Back both ask before losing a draft", () => {
  const onDiscard = jest.fn();
  const leave = jest.fn();
  render(
    <Screen title="Add event" onBack={leave}>
      <Draft onDiscard={onDiscard} />
    </Screen>,
  );
  fireEvent.press(back());
  expect(pressPhoneBack()).toBe(true);
  expect(Alert.alert).toHaveBeenCalledTimes(2);
  expect(leave).not.toHaveBeenCalled();
  expect(onDiscard).not.toHaveBeenCalled();
  const buttons = jest.mocked(Alert.alert).mock.calls[0][2]!;
  act(() => buttons.find((b) => b.text === "Discard draft")!.onPress!());
  expect(onDiscard).toHaveBeenCalledTimes(1);
});

test("a draft being saved cannot be left by the arrow or phone Back", () => {
  render(
    <Screen title="Add event" onBack={jest.fn()}>
      <Draft locked onDiscard={jest.fn()} />
    </Screen>,
  );
  expect(back()).toBeDisabled();
  expect(pressPhoneBack()).toBe(true);
  expect(Alert.alert).not.toHaveBeenCalled();
});

test("phone Back dismisses the keyboard before asking to discard the draft", () => {
  const dismiss = jest.spyOn(Keyboard, "dismiss").mockImplementation(() => {});
  jest.spyOn(Keyboard, "isVisible").mockReturnValue(true);
  render(<Draft onDiscard={jest.fn()} />);
  expect(pressPhoneBack()).toBe(true);
  expect(dismiss).toHaveBeenCalledTimes(1);
  expect(Alert.alert).not.toHaveBeenCalled();
});

test("closing the draft restores the normal back arrow", () => {
  const leave = jest.fn();
  const view = render(
    <Screen title="Care requests" onBack={leave}>
      <Draft onDiscard={jest.fn()} />
    </Screen>,
  );
  view.rerender(
    <Screen title="Care requests" onBack={leave}>
      <Text>List</Text>
    </Screen>,
  );
  expect(remove).toHaveBeenCalled();
  fireEvent.press(back());
  expect(leave).toHaveBeenCalledTimes(1);
  expect(Alert.alert).not.toHaveBeenCalled();
});

test("phone Back is left alone unless a screen needs it", () => {
  function Idle() {
    useAndroidBack(false, jest.fn());
    return null;
  }
  render(<Idle />);
  expect(BackHandler.addEventListener).not.toHaveBeenCalled();
});
