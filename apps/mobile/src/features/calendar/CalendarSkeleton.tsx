import { View } from "react-native";

const rows = [0, 1, 2, 3, 4];
const columns = [0, 1, 2, 3, 4, 5, 6];

export function CalendarSkeleton({ label }: { label: string }) {
  return (
    <View
      accessible
      accessibilityLabel={label}
      accessibilityRole="progressbar"
      className="h-[390px] gap-4"
    >
      <View className="h-20 rounded-2xl bg-forest-soft" />
      <View className="flex-row gap-1">
        {columns.map((c) => (
          <View key={c} className="h-3 flex-1 rounded-full bg-line" />
        ))}
      </View>
      {rows.map((r) => (
        <View key={r} className="flex-row gap-1">
          {columns.map((c) => (
            <View key={c} className="h-12 flex-1 rounded-xl bg-forest-soft" />
          ))}
        </View>
      ))}
    </View>
  );
}
