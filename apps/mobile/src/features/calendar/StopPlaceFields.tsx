import { useQuery } from "@tanstack/react-query";
import { listTravelCities, listTravelRegions } from "@/api/client";
import { SelectField } from "@/ui/SelectField";
import { homeCountry, type TripStop } from "./itinerary";
import { PlaceField } from "./PlaceField";
import { australianStates, countryCodes, otherCountries } from "./travelPlaces";

const countries = [...otherCountries, homeCountry].sort();

/** Country, then state or region, then city. Each choice narrows the next list. */
export function StopPlaceFields({
  stop,
  overseas,
  onChange,
}: {
  stop: TripStop;
  overseas: boolean;
  onChange: (patch: Partial<TripStop>) => void;
}) {
  const { country, region } = stop;
  const home = country === homeCountry;
  const code = home ? "AU" : countryCodes[country];
  const regionLookup = {
    queryKey: ["travel-regions", code],
    queryFn: async ({ signal }: { signal: AbortSignal }) =>
      (await listTravelRegions(code, signal)).regions,
  };
  const regions = useQuery({
    ...regionLookup,
    enabled: !!code && !home,
    staleTime: Infinity,
    retry: false,
  }).data;
  // A typed region has no city list, and must not be looked up on each key press.
  const citiesListed = home
    ? !!region
    : !!regions && (region ? regions.includes(region) : !regions.length);
  return (
    <>
      {overseas ? (
        <SelectField
          label="Country"
          placeholder="Choose a country"
          searchable
          value={country}
          options={countries}
          onChange={(next) => onChange({ country: next, region: "", city: "" })}
        />
      ) : null}
      {home ? (
        <SelectField
          label="State or territory"
          placeholder="Choose a state or territory"
          value={region}
          options={australianStates}
          onChange={(next) => onChange({ region: next, city: "" })}
        />
      ) : code ? (
        <PlaceField
          key={code}
          label="State or region"
          plural="states and regions"
          lookup={regionLookup}
          value={region}
          onType={(next) => onChange({ region: next })}
          onPick={(next) => onChange({ region: next, city: "" })}
        />
      ) : null}
      <PlaceField
        key={citiesListed ? `${code}-${region}` : "typed"}
        label="City or place"
        plural="cities"
        lookup={
          citiesListed
            ? {
                queryKey: ["travel-cities", code, region],
                queryFn: async ({ signal }) =>
                  (await listTravelCities(code, region, signal)).cities,
              }
            : undefined
        }
        value={stop.city}
        onType={(city) => onChange({ city })}
        onPick={(city) => onChange({ city })}
      />
    </>
  );
}
