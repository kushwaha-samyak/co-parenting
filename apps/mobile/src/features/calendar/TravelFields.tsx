import { Text, View } from "react-native";
import type { components } from "@/api/openapi.gen";
import { Checkbox } from "@/ui/Checkbox";
import { Choice } from "@/ui/Choice";
import { newStop, tripDestination, type TripStop } from "./itinerary";
import { ItineraryFields } from "./ItineraryFields";
import { travelSteps, type TravelStep } from "./travelChecklist";

type Input = components["schemas"]["EventInput"];

/** Where a trip goes and what is ready. Records a plan, never consent. */
export function TravelFields({
  input,
  onChange,
}: {
  input: Input;
  onChange: (patch: Partial<Input>) => void;
}) {
  const overseas = input.travelScope === "overseas";
  const ticked = input.travelChecklist ?? [];
  const setStops = (itinerary: TripStop[]) =>
    onChange({ itinerary, destination: tripDestination(itinerary) });
  function choose(scope: "interstate" | "overseas") {
    if (overseas === (scope === "overseas")) return;
    const allowed = travelSteps(scope).map((item) => item.step);
    onChange({
      travelScope: scope,
      destination: "",
      itinerary: [newStop(scope === "overseas")],
      travelChecklist: ticked.filter((step) => allowed.includes(step)),
    });
  }
  function tick(step: TravelStep, checked: boolean) {
    onChange({
      travelChecklist: checked
        ? [...ticked, step]
        : ticked.filter((item) => item !== step),
    });
  }
  return (
    <>
      <View className="gap-2">
        <Text className="font-semibold text-ink">
          Where is this trip going?
        </Text>
        <View
          className="flex-row flex-wrap gap-2"
          accessibilityRole="radiogroup"
          accessibilityLabel="Where is this trip going?"
        >
          <Choice
            label="Domestic"
            selected={!overseas}
            onPress={() => choose("interstate")}
          />
          <Choice
            label="International"
            selected={overseas}
            onPress={() => choose("overseas")}
          />
        </View>
      </View>
      <ItineraryFields
        key={overseas ? "international" : "domestic"}
        stops={input.itinerary ?? [newStop(overseas)]}
        overseas={overseas}
        tripStart={input.date}
        tripEnd={input.endDate}
        onChange={setStops}
      />
      {overseas ? null : (
        <Checkbox
          label="This trip leaves our home state"
          checked={input.travelScope === "interstate"}
          onChange={(leaves) =>
            onChange({ travelScope: leaves ? "interstate" : "within_state" })
          }
        />
      )}
      <View className="gap-1">
        <Text className="font-semibold text-ink">Travel checklist</Text>
        <Text className="text-sm leading-5 text-muted">
          Tick what is ready. Both parents can see this. It does not record
          consent.
        </Text>
        <Checkbox
          label="Stay details and itinerary shared"
          checked={input.itineraryShared}
          onChange={(itineraryShared) => onChange({ itineraryShared })}
        />
        {travelSteps(input.travelScope).map(({ step, label }) => (
          <Checkbox
            key={step}
            label={label}
            checked={ticked.includes(step)}
            onChange={(checked) => tick(step, checked)}
          />
        ))}
      </View>
    </>
  );
}
