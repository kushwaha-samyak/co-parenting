import { fireEvent, render, screen } from "@testing-library/react-native";
import { PrivacyCover } from "./PrivacyCover";

test("shows a neutral notes cover with no app branding and an accessible return action", () => {
  const onReturn = jest.fn();
  render(<PrivacyCover onReturn={onReturn} />);
  expect(screen.getByRole("header", { name: "Notes" })).toBeOnTheScreen();
  expect(screen.getByText("No notes yet.")).toBeOnTheScreen();
  expect(screen.queryByText(/Common Ground/i)).toBeNull();
  fireEvent.press(screen.getByRole("button", { name: "Return" }));
  expect(onReturn).toHaveBeenCalledTimes(1);
});
