import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { SelectField } from "./SelectField";

const changed = jest.fn();
function Fixture() {
  const [value, setValue] = useState<"School" | "Travel">("School");
  return (
    <SelectField
      label="Event type"
      value={value}
      options={["School", "Travel"]}
      onChange={(next) => {
        changed(next);
        setValue(next);
      }}
    />
  );
}
const field = () => screen.getByRole("button", { name: "Event type" });

test("opens on request, shows the current choice and closes after choosing", () => {
  render(<Fixture />);
  expect(screen.queryByRole("radio")).toBeNull();
  expect(field()).toHaveAccessibilityValue({ text: "School" });
  fireEvent.press(field());
  expect(field()).toBeExpanded();
  expect(screen.getByRole("radio", { name: "School" })).toBeChecked();
  fireEvent.press(screen.getByRole("radio", { name: "Travel" }));
  expect(field()).toHaveAccessibilityValue({ text: "Travel" });
  expect(screen.queryByRole("radio")).toBeNull();
});

test("closing or choosing the same option changes nothing", () => {
  render(<Fixture />);
  fireEvent.press(field());
  fireEvent.press(field());
  expect(screen.queryByRole("radio")).toBeNull();
  fireEvent.press(field());
  fireEvent.press(screen.getByRole("radio", { name: "School" }));
  expect(changed).not.toHaveBeenCalled();
});

test("a long list is capped, and search ignores accents and case", () => {
  const onChange = jest.fn();
  render(
    <SelectField
      label="City"
      searchable
      value=""
      options={[
        ...Array.from({ length: 300 }, (_, index) => `Town ${index}`),
        "Anjō-shi",
      ]}
      alwaysShow="Not listed"
      onChange={onChange}
    />,
  );
  fireEvent.press(screen.getByRole("button", { name: "City" }));
  expect(screen.getAllByRole("radio")).toHaveLength(251);
  expect(screen.getByText(/Showing the first 250/)).toBeTruthy();
  fireEvent.changeText(screen.getByLabelText("Search city"), "ANJO");
  expect(screen.getAllByRole("radio")).toHaveLength(2);
  fireEvent.press(screen.getByRole("radio", { name: "Anjō-shi" }));
  expect(onChange).toHaveBeenCalledWith("Anjō-shi");
});
