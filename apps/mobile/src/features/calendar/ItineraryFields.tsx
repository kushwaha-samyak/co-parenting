import { useState } from "react";
import { Text, View } from "react-native";
import { ActionRow } from "@/ui/ActionRow";
import { Button } from "@/ui/Button";
import { FormField } from "@/ui/FormField";
import { SelectField } from "@/ui/SelectField";
import {
  maxStops,
  newStop,
  stopPlace,
  transportLabels,
  type TripStop,
} from "./itinerary";
import { StopPlaceFields } from "./StopPlaceFields";

const transports = Object.keys(transportLabels) as TripStop["transport"][];

/** The ordered stops of one trip. One stop is open for editing at a time. */
export function ItineraryFields({
  stops,
  overseas,
  onChange,
}: {
  stops: TripStop[];
  overseas: boolean;
  onChange: (stops: TripStop[]) => void;
}) {
  const [active, setActive] = useState(0);
  const open = Math.min(active, stops.length - 1);
  function edit(patch: Partial<TripStop>) {
    onChange(
      stops.map((stop, index) =>
        index === open ? { ...stop, ...patch } : stop,
      ),
    );
  }
  function add() {
    onChange([...stops, newStop(overseas, stops[stops.length - 1].leaveOn)]);
    setActive(stops.length);
  }
  return (
    <View className="gap-3">
      <Text className="font-semibold text-ink">Itinerary</Text>
      <Text className="text-sm leading-5 text-muted">
        Add each city or country in travel order. Both parents can see this.
      </Text>
      {stops.map((stop, index) =>
        index !== open ? (
          <ActionRow
            key={index}
            label={`${index + 1}. ${stopPlace(stop) || "Place not chosen"}`}
            accessibilityLabel={`Edit stop ${index + 1}: ${stopPlace(stop) || "place not chosen"}`}
            onPress={() => setActive(index)}
          />
        ) : (
          <View key={index} className="gap-4 rounded-3xl bg-white p-4">
            <Text
              accessibilityRole="header"
              className="text-lg font-semibold text-ink"
            >
              Stop {index + 1} of {stops.length}
            </Text>
            <StopPlaceFields
              key={index}
              stop={stop}
              overseas={overseas}
              onChange={edit}
            />
            <FormField
              label="Arrive on"
              hint="Optional. YYYY-MM-DD"
              value={stop.arriveOn}
              onChangeText={(arriveOn) => edit({ arriveOn })}
            />
            <FormField
              label="Leave on"
              hint="Optional. YYYY-MM-DD"
              value={stop.leaveOn}
              onChangeText={(leaveOn) => edit({ leaveOn })}
            />
            <SelectField
              label="Transport to this stop"
              value={transportLabels[stop.transport]}
              options={transports.map((value) => transportLabels[value])}
              onChange={(label) =>
                edit({
                  transport: transports.find(
                    (value) => transportLabels[value] === label,
                  ),
                })
              }
            />
            <FormField
              label="Flight or service details"
              hint="Optional. For example the flight number and time. Leave out booking codes."
              value={stop.transportDetails}
              maxLength={120}
              onChangeText={(transportDetails) => edit({ transportDetails })}
            />
            <FormField
              label="Where they are staying"
              hint="Optional. Only what the other parent needs."
              value={stop.stay}
              maxLength={200}
              onChangeText={(stay) => edit({ stay })}
            />
            {stops.length > 1 ? (
              <Button
                variant="text"
                label={`Remove stop ${index + 1}`}
                onPress={() => {
                  onChange(stops.filter((_, item) => item !== index));
                  setActive(Math.max(0, index - 1));
                }}
              />
            ) : null}
          </View>
        ),
      )}
      {stops.length < maxStops ? (
        <Button secondary label="Add another stop" onPress={add} />
      ) : (
        <Text className="text-sm text-muted">
          A trip can have up to {maxStops} stops.
        </Text>
      )}
    </View>
  );
}
