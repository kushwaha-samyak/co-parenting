import { useState } from "react";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { RevealContext } from "@/ui/FormScroll";
import { ItineraryFields } from "./ItineraryFields";
import { newStop } from "./itinerary";

jest.mock("./StopPlaceFields", () => ({ StopPlaceFields: () => null }));

test("opening another stop brings its first field into view", () => {
  jest.useFakeTimers();
  const reveal = jest.fn();
  function Form() {
    const [stops, setStops] = useState([newStop(true, "2026-12-18")]);
    return (
      <RevealContext.Provider value={reveal}>
        <ItineraryFields
          overseas
          tripStart="2026-12-18"
          tripEnd="2026-12-28"
          stops={stops}
          onChange={setStops}
        />
      </RevealContext.Provider>
    );
  }
  render(<Form />);
  const settle = () => act(() => jest.runOnlyPendingTimers());
  settle();
  expect(reveal).not.toHaveBeenCalled();
  fireEvent.press(screen.getByRole("button", { name: "Add another stop" }));
  settle();
  expect(screen.getByText("Stop 2 of 2")).toBeTruthy();
  expect(reveal).toHaveBeenCalledTimes(1);
  fireEvent.press(
    screen.getByRole("button", { name: "Edit stop 1: place not chosen" }),
  );
  settle();
  expect(reveal).toHaveBeenCalledTimes(2);
  jest.useRealTimers();
});
