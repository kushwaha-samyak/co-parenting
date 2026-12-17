import {
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { listTravelCities, listTravelRegions } from "@/api/client";
import { EventEditor } from "./EventEditor";

jest.mock("@/api/client", () => ({
  listTravelRegions: jest.fn(),
  listTravelCities: jest.fn(),
}));
jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
const cities = jest.mocked(listTravelCities);
const cityNames: Record<string, string[]> = {
  "AU/South Australia": ["Adelaide", "Glenelg"],
  "ID/Bali": ["Denpasar", "Ubud"],
  "ID/Aceh": ["Banda Aceh"],
  "MC/": ["Monte Carlo"],
};
const regions = jest.mocked(listTravelRegions);
beforeEach(() => {
  cities.mockReset().mockImplementation(async (country, region) => ({
    cities: cityNames[`${country}/${region}`] ?? [],
  }));
  regions.mockReset().mockImplementation(async (country) => ({
    regions: country === "ID" ? ["Aceh", "Bali"] : [],
  }));
});

function mount() {
  const check = jest.fn().mockResolvedValue({
    documentId: "",
    concerns: [],
    confirmationRequired: false,
  });
  const client = new QueryClient({
    defaultOptions: { queries: { gcTime: Infinity } },
  });
  render(
    <QueryClientProvider client={client}>
      <EventEditor
        date="2026-12-18"
        timezone="Australia/Melbourne"
        check={check}
        save={jest.fn()}
        makeCommandId={() => "trip"}
        onSaved={jest.fn()}
        onCancel={jest.fn()}
      />
    </QueryClientProvider>,
  );
  fireEvent.changeText(screen.getByLabelText("Event title"), "Holiday");
  choose("Event type", "Travel");
  return check;
}
const press = (role: "button" | "radio" | "checkbox", name: string) =>
  fireEvent.press(screen.getByRole(role, { name }));
function choose(field: string, option: string) {
  press("button", field);
  press("radio", option);
}
async function reviewed(check: jest.Mock) {
  press("button", "Review event");
  await waitFor(() => expect(check).toHaveBeenCalled());
  return check.mock.calls[0][0];
}

test("a domestic trip offers every state and treats crossing a border as the default", async () => {
  const check = mount();
  expect(screen.getByRole("radio", { name: "Domestic" })).toBeChecked();
  press("button", "State or territory");
  for (const state of [
    "Australian Capital Territory",
    "New South Wales",
    "Northern Territory",
    "Queensland",
    "South Australia",
    "Tasmania",
    "Victoria",
    "Western Australia",
  ])
    expect(screen.getByRole("radio", { name: state })).toBeTruthy();
  press("radio", "South Australia");
  await pickCity("Adelaide");
  expect(await reviewed(check)).toMatchObject({
    travelScope: "interstate",
    destination: "Adelaide, South Australia",
  });
});

test("a trip inside the home state is recorded as such", async () => {
  const check = mount();
  choose("State or territory", "Victoria");
  press("checkbox", "This trip leaves our home state");
  expect(await reviewed(check)).toMatchObject({
    travelScope: "within_state",
    destination: "Victoria",
  });
});

test("an international trip searches countries and adds its region", async () => {
  const check = mount();
  press("radio", "International");
  press("button", "Country");
  fireEvent.changeText(screen.getByLabelText("Search country"), "indon");
  expect(screen.queryByRole("radio", { name: "India" })).toBeNull();
  press("radio", "Indonesia");
  await pickRegion("Bali");
  expect(await reviewed(check)).toMatchObject({
    travelScope: "overseas",
    destination: "Bali, Indonesia",
  });
});

test.each(["Domestic", "International"])(
  "a %s trip needs its place before review",
  (kind) => {
    const check = mount();
    press("radio", kind);
    fireEvent.changeText(screen.getByLabelText("City or place"), "Somewhere");
    press("button", "Review event");
    expect(screen.getByText("Add the travel destination.")).toBeTruthy();
    expect(check).not.toHaveBeenCalled();
  },
);

test("the checklist follows the trip and drops steps that stop applying", async () => {
  const check = mount();
  const passport = "Passports checked and valid";
  expect(screen.queryByRole("checkbox", { name: passport })).toBeNull();
  press("radio", "International");
  press("checkbox", passport);
  press("checkbox", "Flights or transport booked");
  press("checkbox", "Stay details and itinerary shared");
  press("radio", "Domestic");
  choose("State or territory", "Tasmania");
  expect(await reviewed(check)).toMatchObject({
    itineraryShared: true,
    travelChecklist: ["transport_booked"],
  });
});

test("changing to another event type clears every travel detail", async () => {
  const check = mount();
  choose("State or territory", "Tasmania");
  press("checkbox", "Flights or transport booked");
  choose("Event type", "School");
  const input = await reviewed(check);
  expect(input).toMatchObject({
    travelScope: "",
    destination: "",
    itineraryShared: false,
  });
  expect(input.travelChecklist).toBeUndefined();
});

const fill = (label: string, value: string) =>
  fireEvent.changeText(screen.getByLabelText(label), value);
function country(name: string) {
  press("button", "Country");
  fill("Search country", name);
  press("radio", name);
}
async function pick(field: string, name: string) {
  await screen.findByRole("button", { name: field });
  choose(field, name);
}
const pickRegion = (name: string) => pick("State or region", name);
const pickCity = (name: string) => pick("City or place", name);
function date(field: string, day: string) {
  press("button", field);
  press("radio", day);
  press("button", "Use date");
}
async function twoCountries() {
  date("Return date, 18 December 2026", "28 December 2026");
  press("radio", "International");
  country("Singapore");
  date("Arrive on, not chosen", "18 December 2026");
  date("Leave on, not chosen", "20 December 2026");
  choose("Transport to this stop", "Flight");
  fill("Flight or service details", "XX 123");
  press("button", "Add another stop");
  country("Indonesia");
  await pickRegion("Bali");
  await pickCity("Ubud");
  fill("Where they are staying", "Synthetic hotel");
}

test("several countries and cities are reviewed as one ordered itinerary", async () => {
  const check = mount();
  await twoCountries();
  expect(
    screen.getByRole("button", { name: "Arrive on, 20 December 2026" }),
  ).toBeTruthy();
  const input = await reviewed(check);
  expect(input.destination).toBe("Singapore → Ubud");
  expect(input.itinerary).toEqual([
    {
      country: "Singapore",
      region: "",
      city: "",
      arriveOn: "2026-12-18",
      leaveOn: "2026-12-20",
      transport: "flight",
      transportDetails: "XX 123",
      stay: "",
    },
    {
      country: "Indonesia",
      region: "Bali",
      city: "Ubud",
      arriveOn: "2026-12-20",
      leaveOn: "",
      transport: "",
      transportDetails: "",
      stay: "Synthetic hotel",
    },
  ]);
  for (const text of [
    "1. Singapore",
    "Friday 18 December 2026 to Sunday 20 December 2026",
    "Flight · XX 123",
    "2. Ubud, Bali, Indonesia",
    "Staying at Synthetic hotel",
  ])
    expect(screen.getByText(text)).toBeTruthy();
});

test("an earlier stop can be reopened, changed and removed", async () => {
  const check = mount();
  await twoCountries();
  press("button", "Edit stop 1: Singapore");
  expect(screen.getByLabelText("Flight or service details").props.value).toBe(
    "XX 123",
  );
  press("button", "Remove stop 1");
  expect(screen.queryByRole("button", { name: /Remove stop/ })).toBeNull();
  expect((await reviewed(check)).destination).toBe("Ubud, Bali, Indonesia");
});

test.each([
  [
    "a stop without a place",
    () => press("button", "Add another stop"),
    "Choose where stop 3 is.",
  ],
  [
    "a stop left outside a shortened trip",
    () => date("Return date, 28 December 2026", "19 December 2026"),
    "Check the dates for stop 1. Stops must be in order and within the trip.",
  ],
])("%s is explained before review", async (_, arrange, message) => {
  const check = mount();
  await twoCountries();
  arrange();
  press("button", "Review event");
  expect(screen.getByText(message)).toBeTruthy();
  expect(check).not.toHaveBeenCalled();
});

test("an international trip needs a stop outside Australia", () => {
  const check = mount();
  press("radio", "International");
  country("Australia");
  choose("State or territory", "Queensland");
  press("button", "Review event");
  expect(
    screen.getByText("Add a stop outside Australia, or choose Domestic."),
  ).toBeTruthy();
  expect(check).not.toHaveBeenCalled();
});

test("the region list is requested by country code and offered as a drop-down", async () => {
  mount();
  press("radio", "International");
  country("Indonesia");
  expect(screen.getByText("Loading states and regions…")).toBeTruthy();
  await pickRegion("Aceh");
  expect(regions).toHaveBeenCalledWith("ID", expect.anything());
  expect(regions).toHaveBeenCalledTimes(1);
});

test("a region missing from the list can be typed", async () => {
  const check = mount();
  press("radio", "International");
  country("Indonesia");
  await pickRegion("Not listed");
  fill("State or region", "Lombok");
  expect((await reviewed(check)).destination).toBe("Lombok, Indonesia");
});

test("a country without regions lists its cities straight away", async () => {
  const check = mount();
  press("radio", "International");
  country("Monaco");
  await pickCity("Monte Carlo");
  expect(screen.queryByRole("button", { name: "State or region" })).toBeNull();
  expect((await reviewed(check)).destination).toBe("Monte Carlo, Monaco");
});

test("a failed lookup never blocks the trip and can be retried", async () => {
  regions.mockRejectedValueOnce(new Error("offline"));
  const check = mount();
  press("radio", "International");
  country("Indonesia");
  await screen.findByText(/could not be loaded/);
  fill("State or region", "Bali");
  expect((await reviewed(check)).destination).toBe("Bali, Indonesia");
  press("button", "Back to details");
  await screen.findByRole("button", { name: "State or region" });
});

test("the city list follows the region, and changing region clears the city", async () => {
  const check = mount();
  press("radio", "International");
  country("Indonesia");
  await pickRegion("Bali");
  await pickCity("Ubud");
  await pickRegion("Aceh");
  expect((await reviewed(check)).destination).toBe("Aceh, Indonesia");
  press("button", "Back to details");
  await screen.findByRole("button", { name: "City or place" });
  press("button", "City or place");
  expect(screen.getByRole("radio", { name: "Banda Aceh" })).toBeTruthy();
  expect(screen.queryByRole("radio", { name: "Ubud" })).toBeNull();
});

test("a typed region is never looked up and its city is typed", async () => {
  mount();
  press("radio", "International");
  country("Indonesia");
  await pickRegion("Not listed");
  fill("State or region", "Lombok");
  fill("City or place", "Kuta");
  expect(cities).not.toHaveBeenCalled();
});

test("an unlisted city can be typed, and a failed city list does not block", async () => {
  cities.mockRejectedValueOnce(new Error("offline"));
  const check = mount();
  choose("State or territory", "South Australia");
  await screen.findByText(/could not be loaded/);
  fill("City or place", "Hahndorf");
  expect((await reviewed(check)).destination).toBe("Hahndorf, South Australia");
});

test("stop dates stay in order and inside the trip, and can be cleared", async () => {
  const check = mount();
  await twoCountries();
  press("button", "Arrive on, 20 December 2026");
  expect(screen.getByRole("radio", { name: "19 December 2026" })).toBeDisabled();
  expect(screen.getByRole("radio", { name: "28 December 2026" })).toBeEnabled();
  expect(screen.getByRole("radio", { name: "29 December 2026" })).toBeDisabled();
  press("button", "Clear date");
  expect((await reviewed(check)).itinerary[1].arriveOn).toBe("");
});
