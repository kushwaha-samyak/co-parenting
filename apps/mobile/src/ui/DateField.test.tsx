import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { DateField } from "./DateField";
import { TimeField } from "./TimeField";

jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
const press = (name: string) =>
  fireEvent.press(screen.getByRole("button", { name }));
const day = (name: string) => screen.getByRole("radio", { name });

function mount(props: Partial<React.ComponentProps<typeof DateField>> = {}) {
  const onChange = jest.fn();
  function Form() {
    const [value, setValue] = useState(props.value ?? "");
    return (
      <DateField
        label="Signed date"
        {...props}
        value={value}
        onChange={(next) => {
          onChange(next);
          setValue(next);
        }}
      />
    );
  }
  render(<Form />);
  return onChange;
}

test("an empty date says so and is never filled in without a choice", () => {
  const onChange = mount({
    minimumDate: "2026-12-10",
    maximumDate: "2026-12-20",
  });
  press("Signed date, not chosen");
  expect(screen.getByText("No date chosen")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Use date" })).toBeDisabled();
  press("Cancel");
  expect(onChange).not.toHaveBeenCalled();
  press("Signed date, not chosen");
  fireEvent.press(day("15 December 2026"));
  press("Use date");
  expect(onChange).toHaveBeenCalledWith("2026-12-15");
  expect(
    screen.getByRole("button", { name: "Signed date, 15 December 2026" }),
  ).toBeTruthy();
});

test("dates outside the allowed range cannot be chosen", () => {
  mount({
    value: "2026-12-15",
    minimumDate: "2026-12-10",
    maximumDate: "2026-12-20",
  });
  press("Signed date, 15 December 2026");
  expect(
    screen.getByText("Choose a date from 10 December 2026 to 20 December 2026."),
  ).toBeTruthy();
  expect(day("9 December 2026")).toBeDisabled();
  expect(day("10 December 2026")).toBeEnabled();
  expect(day("20 December 2026")).toBeEnabled();
  expect(day("21 December 2026")).toBeDisabled();
  for (const name of ["Previous month", "Next month"])
    expect(screen.getByRole("button", { name })).toBeDisabled();
});

test("a date that has fallen outside its range must be chosen again", () => {
  mount({ value: "2027-03-01", maximumDate: "2026-12-20" });
  press("Signed date, 1 March 2027");
  expect(screen.getByRole("button", { name: "Use date" })).toBeDisabled();
  fireEvent.press(day("20 December 2026"));
  expect(screen.getByRole("button", { name: "Use date" })).toBeEnabled();
});

test("only an optional date can be cleared", () => {
  const onChange = mount({ value: "2026-12-15", clearable: true });
  press("Signed date, 15 December 2026");
  press("Clear date");
  expect(onChange).toHaveBeenCalledWith("");
  screen.unmount();
  mount({ value: "2026-12-15" });
  press("Signed date, 15 December 2026");
  expect(screen.queryByRole("button", { name: "Clear date" })).toBeNull();
});

test("a time is not recorded until it is chosen", () => {
  const onChange = jest.fn();
  render(
    <TimeField label="Expiry time" zone="UTC" value="" onChange={onChange} />,
  );
  press("Expiry time, not chosen");
  expect(screen.getByText("24-hour time in UTC.")).toBeTruthy();
  press("Cancel");
  expect(onChange).not.toHaveBeenCalled();
});
