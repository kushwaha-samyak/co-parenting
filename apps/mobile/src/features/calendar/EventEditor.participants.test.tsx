import { fireEvent, render, screen } from "@testing-library/react-native";
import { EventEditor } from "./EventEditor";

const child = "Child with school or carer";
function mount() {
  const check = jest.fn().mockResolvedValue({
    documentId: "",
    concerns: [],
    confirmationRequired: false,
  });
  render(
    <EventEditor
      parentLabels={{ alex: "You", jordan: "Sam" }}
      date="2026-12-18"
      timezone="Australia/Melbourne"
      check={check}
      save={jest.fn()}
      makeCommandId={() => "event"}
      onSaved={jest.fn()}
      onCancel={jest.fn()}
    />,
  );
  fireEvent.changeText(screen.getByLabelText("Event title"), "Concert");
  return check;
}
const box = (name: string) => screen.getByRole("checkbox", { name });
const review = () =>
  fireEvent.press(screen.getByRole("button", { name: "Review event" }));

test.each([
  ["both parents", [], "both", "You and Sam"],
  ["only the co-parent", ["You"], "jordan", "Sam"],
  ["only this parent", ["Sam"], "alex", "You"],
  ["the child with a carer", [child], "child", child],
])("records %s by name", async (_, presses, participant, label) => {
  const check = mount();
  expect(box("You")).toBeChecked();
  expect(box("Sam")).toBeChecked();
  for (const name of presses) fireEvent.press(box(name));
  review();
  expect(await screen.findByText(label)).toBeTruthy();
  expect(check.mock.calls[0][0].participant).toBe(participant);
});

test("a carer outing and a parent attending are alternatives", () => {
  mount();
  fireEvent.press(box(child));
  expect(box("You")).not.toBeChecked();
  expect(box("Sam")).not.toBeChecked();
  fireEvent.press(box("Sam"));
  expect(box(child)).not.toBeChecked();
  expect(box("Sam")).toBeChecked();
});

test("someone must be going before the event is reviewed", () => {
  const check = mount();
  fireEvent.press(box("You"));
  fireEvent.press(box("Sam"));
  review();
  expect(screen.getByText("Choose who is going.")).toBeTruthy();
  expect(check).not.toHaveBeenCalled();
});
