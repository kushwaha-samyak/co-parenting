import { useContext, useEffect, useRef, useState } from "react";
import { Text, View } from "react-native";
import { ActionRow } from "@/ui/ActionRow";
import { Button } from "@/ui/Button";
import { DateField } from "@/ui/DateField";
import { FormField } from "@/ui/FormField";
import { RevealContext } from "@/ui/FormScroll";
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
  tripStart,
  tripEnd,
  onChange,
}: {
  stops: TripStop[];
  overseas: boolean;
  tripStart: string;
  tripEnd: string;
  onChange: (stops: TripStop[]) => void;
}) {
  const [active, setActive] = useState(0);
  const open = Math.min(active, stops.length - 1);
  // Stops are in order, so a stop cannot begin before the last date already set.
  const earliest =
    stops
      .slice(0, open)
      .flatMap((stop) => [stop.arriveOn, stop.leaveOn])
      .filter(Boolean)
      .pop() ?? tripStart;
  const reveal = useContext(RevealContext);
  const card = useRef<View>(null);
  const moved = useRef(false);
  // The other stops fold away, so bring the start of the newly opened one into view.
  useEffect(() => {
    if (!moved.current) return;
    moved.current = false;
    const frame = requestAnimationFrame(() => {
      if (card.current) reveal(card.current);
    });
    return () => cancelAnimationFrame(frame);
  }, [open, stops.length, reveal]);
  function openStop(index: number) {
    moved.current = true;
    setActive(index);
  }
  function edit(patch: Partial<TripStop>) {
    onChange(
      stops.map((stop, index) =>
        index === open ? { ...stop, ...patch } : stop,
      ),
    );
  }
  function add() {
    onChange([...stops, newStop(overseas, stops[stops.length - 1].leaveOn)]);
    openStop(stops.length);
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
            onPress={() => openStop(index)}
          />
        ) : (
          <View
            key={index}
            ref={card}
            collapsable={false}
            className="gap-4 rounded-2xl border border-line bg-white p-4"
          >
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
            <Text className="text-sm text-muted">
              Dates for this stop are optional.
            </Text>
            <DateField
              label="Arrive on"
              value={stop.arriveOn}
              minimumDate={earliest}
              maximumDate={tripEnd}
              clearable
              onChange={(arriveOn) => edit({ arriveOn })}
            />
            <DateField
              label="Leave on"
              value={stop.leaveOn}
              minimumDate={stop.arriveOn || earliest}
              maximumDate={tripEnd}
              clearable
              onChange={(leaveOn) => edit({ leaveOn })}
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
                  openStop(Math.max(0, index - 1));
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
