import type { components } from "@/api/openapi.gen";
import { calendarDateLabel } from "./labels";

type Input = components["schemas"]["EventInput"];
export type TripStop = components["schemas"]["TripStop"];

export const homeCountry = "Australia";
export const maxStops = 12;
export const transportLabels: Record<TripStop["transport"], string> = {
  "": "Not chosen",
  flight: "Flight",
  train: "Train",
  bus: "Bus",
  car: "Car",
  ferry: "Ferry",
  other: "Other",
};

export function newStop(overseas: boolean, arriveOn = ""): TripStop {
  return {
    country: overseas ? "" : homeCountry,
    region: "",
    city: "",
    arriveOn,
    leaveOn: "",
    transport: "",
    transportDetails: "",
    stay: "",
  };
}

const placed = (stop: TripStop) =>
  stop.country === homeCountry ? !!stop.region : !!stop.country;

export function stopPlace(stop: TripStop) {
  return [
    stop.city,
    stop.region,
    stop.country === homeCountry ? "" : stop.country,
  ]
    .map((part) => part.trim())
    .filter(Boolean)
    .join(", ");
}

/** One line for calendars and cards. Blank until every stop has its place. */
export function tripDestination(stops: TripStop[]) {
  if (!stops.every(placed)) return "";
  const route =
    stops.length === 1
      ? stopPlace(stops[0])
      : stops
          .map((stop) => stop.city.trim() || stop.region.trim() || stop.country)
          .join(" → ");
  const characters = [...route];
  return characters.length > 200
    ? `${characters.slice(0, 199).join("")}…`
    : route;
}

const validDate = (value: string) => {
  const date = new Date(`${value}T12:00:00Z`);
  return (
    Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
};

/** Explains the first problem, matching the API's itinerary rules. */
export function itineraryProblem(input: Input) {
  const stops = input.itinerary ?? [];
  const missing = stops.findIndex((stop) => !placed(stop));
  if (!stops.length || (missing === 0 && stops.length === 1))
    return "Add the travel destination.";
  if (missing >= 0) return `Choose where stop ${missing + 1} is.`;
  if (
    input.travelScope === "overseas" &&
    stops.every((stop) => stop.country === homeCountry)
  )
    return "Add a stop outside Australia, or choose Domestic.";
  let latest = input.date;
  for (const [index, stop] of stops.entries())
    for (const date of [stop.arriveOn, stop.leaveOn]) {
      if (!date) continue;
      if (!validDate(date) || date < latest || date > input.endDate)
        return `Check the dates for stop ${index + 1}. Stops must be in order and within the trip.`;
      latest = date;
    }
  return "";
}

export function stopDates(stop: TripStop) {
  const arrive = stop.arriveOn && calendarDateLabel(stop.arriveOn);
  const leave = stop.leaveOn && calendarDateLabel(stop.leaveOn);
  if (arrive && leave) return `${arrive} to ${leave}`;
  if (arrive) return `Arrive ${arrive}`;
  return leave ? `Leave ${leave}` : "";
}

export function stopTransport(stop: TripStop) {
  return [
    stop.transport && transportLabels[stop.transport],
    stop.transportDetails.trim(),
  ]
    .filter(Boolean)
    .join(" · ");
}
