import { Text, View } from "react-native";
import {
  stopDates,
  stopPlace,
  stopTransport,
  type TripStop,
} from "./itinerary";

/** Read-only stops in travel order, shared by review and event details. */
export function ItineraryView({ stops }: { stops: TripStop[] }) {
  return (
    <View className="gap-4">
      {stops.map((stop, index) => {
        const dates = stopDates(stop);
        const transport = stopTransport(stop);
        return (
          <View key={index} className="gap-1 border-l-2 border-forest pl-3">
            <Text className="text-base font-semibold leading-6 text-ink">
              {stops.length > 1 ? `${index + 1}. ` : ""}
              {stopPlace(stop)}
            </Text>
            {dates ? <Text className="leading-6 text-ink">{dates}</Text> : null}
            {transport ? (
              <Text className="leading-6 text-ink">{transport}</Text>
            ) : null}
            {stop.stay ? (
              <Text className="leading-6 text-ink">Staying at {stop.stay}</Text>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}
