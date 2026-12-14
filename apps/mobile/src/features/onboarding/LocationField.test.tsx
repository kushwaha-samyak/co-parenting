import { useState } from "react";
import { fireEvent, render, screen, within } from "@testing-library/react-native";
import { LocationField } from "./LocationField";

const catalogue = {
  version: "2026-12-13.1" as const,
  countries: [
    { code: "AU", name: "Australia" },
    { code: "GB", name: "United Kingdom" },
  ],
  australianSubdivisions: [{ code: "AU-VIC", name: "Victoria" }],
  foreignSubdivisionMode: "self_declared" as const,
};
function Fixture({ disabled = false }: { disabled?: boolean }) {
  const [value, setValue] = useState({ countryCode: "", subdivision: "" });
  return (
    <LocationField label="Residence" value={value} onChange={setValue}
      catalogue={catalogue} disabled={disabled} />
  );
}
test("country control shows the choice and returns to the current state selection", () => {
  render(<Fixture />);
  const countryControl = () => screen.getByRole("button", { name: "Residence country" });
  expect(within(countryControl()).getByText("Choose a country")).toBeVisible();
  fireEvent.press(countryControl());
  fireEvent.press(screen.getByRole("radio", { name: "Australia" }));
  expect(within(countryControl()).getByText("Australia")).toBeVisible();
  fireEvent.press(screen.getByRole("radio", { name: "Victoria" }));
  expect(screen.getByRole("radio", { name: "Victoria", checked: true })).toBeVisible();
  fireEvent.press(countryControl());
  fireEvent.press(screen.getByRole("button", { name: "Close country list" }));
  expect(screen.getByRole("radio", { name: "Victoria", checked: true })).toBeVisible();
});
test("country selection is locked while a reviewed save is pending", () => {
  render(<Fixture disabled />);
  fireEvent.press(screen.getByRole("button", { name: "Residence country" }));
  expect(screen.queryByText("Choose residence country")).toBeNull();
  expect(screen.getByRole("button", { name: "Residence country" })).toBeDisabled();
});
