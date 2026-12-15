import { Pressable, Text, View } from "react-native";
import type { components } from "@/api/openapi.gen";
type Month = components["schemas"]["CareMonth"];
function dateLabel(value: string) {
  return new Intl.DateTimeFormat("en-AU", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${value}T12:00:00Z`));
}
function clock(value: string, timezone: string) {
  return new Intl.DateTimeFormat("en-AU", {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: timezone,
  }).format(new Date(value));
}
export function CareCalendar({
  month,
  selectedDate,
  onSelect,
  events = [],
  parentLabels = { alex: "Alex", jordan: "Jordan" },
}: {
  month: Month;
  selectedDate: string;
  onSelect: (date: string) => void;
  events?: components["schemas"]["CalendarEvent"][];
  parentLabels?: Record<"alex" | "jordan", string>;
}) {
  const parentName = (value: string) =>
    value === "alex"
      ? parentLabels.alex
      : value === "jordan"
        ? parentLabels.jordan
        : "Parent";
  const offset = (new Date(`${month.month}-01T12:00:00Z`).getUTCDay() + 6) % 7;
  const cells = [...Array.from({ length: offset }, () => null), ...month.days];
  while (cells.length % 7) cells.push(null);
  const weeks = Array.from({ length: cells.length / 7 }, (_, i) =>
    cells.slice(i * 7, i * 7 + 7),
  );
  const handovers = month.handovers.filter(
    (item) => item.at.slice(0, 10) === selectedDate,
  );
  const calls = month.calls.filter(
    (item) => item.at.slice(0, 10) === selectedDate,
  );
  const selected = month.days.find((day) => day.date === selectedDate);
  return (
    <View className="gap-5">
      {month.documentId ? (
        <View className="gap-2 rounded-2xl bg-white p-4">
          <Text className="font-semibold text-forest">
            Reviewed care · {month.timezone}
          </Text>
          <View className="flex-row flex-wrap gap-4">
            <View className="flex-row items-center gap-2">
              <Text accessible={false} importantForAccessibility="no" className="text-forest">●</Text>
              <Text className="text-ink">{parentLabels.alex} · {month.alexNights} nights</Text>
            </View>
            <View className="flex-row items-center gap-2">
              <Text accessible={false} importantForAccessibility="no" className="text-forest">◆</Text>
              <Text className="text-ink">{parentLabels.jordan} · {month.jordanNights} nights</Text>
            </View>
          </View>
          <Text className="text-sm leading-5 text-muted">
            Cells show overnight care. Handover times below show when care
            changes during the day.
          </Text>
        </View>
      ) : (
        <View className="gap-2 rounded-2xl bg-white p-4">
          <Text className="text-xl font-semibold text-ink">
            No applied care rules yet
          </Text>
          <Text className="leading-6 text-muted">
            Apply a parenting plan from Account settings → Parenting approach to show
            care nights here. No schedule is assumed.
          </Text>
        </View>
      )}
      <View className="gap-2 rounded-3xl bg-white p-3">
        <View className="flex-row">
          {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => (
            <Text
              key={day}
              className="flex-1 py-2 text-center text-xs font-semibold text-muted"
            >
              {day}
            </Text>
          ))}
        </View>
        {weeks.map((week, index) => (
          <View key={index} className="flex-row gap-1">
            {week.map((day, j) => {
              if (!day) return <View key={`empty-${j}`} className="flex-1" />;
              const hasHandover = month.handovers.some(
                (item) => item.at.slice(0, 10) === day.date,
              );
              const hasCall = month.calls.some(
                (item) => item.at.slice(0, 10) === day.date,
              );
              const eventCount = events.filter(
                (event) =>
                  event.details.date <= day.date &&
                  event.details.endDate >= day.date,
              ).length;
              const name = day.overnightParent
                ? `${parentName(day.overnightParent)} overnight`
                : "care not set";
              return (
                <Pressable
                  key={day.date}
                  accessibilityRole="button"
                  accessibilityLabel={`${dateLabel(day.date)}, ${name}${hasHandover ? ", handover" : ""}${hasCall ? ", call" : ""}${eventCount ? `, ${eventCount} ${eventCount === 1 ? "event" : "events"}` : ""}`}
                  accessibilityState={{ selected: day.date === selectedDate }}
                  onPress={() => onSelect(day.date)}
                  className={`min-h-12 flex-1 items-center justify-center rounded-xl border ${day.date === selectedDate ? "border-forest" : "border-transparent"} ${day.overnightParent === "alex" ? "bg-green-50" : day.overnightParent === "jordan" ? "bg-orange-50" : "bg-paper"}`}
                  style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
                >
                  <Text className="font-semibold text-ink">
                    {Number(day.date.slice(-2))}
                  </Text>
                  <Text accessible={false} className="text-xs text-forest">
                    {day.overnightParent === "alex" ? "●" : day.overnightParent === "jordan" ? "◆" : ""}
                    {hasHandover ? "↔" : ""}
                    {hasCall ? " •" : ""}
                    {eventCount ? " •" : ""}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>
      <View className="gap-3 rounded-3xl bg-white p-5">
        <Text
          accessibilityRole="header"
          className="text-xl font-semibold text-ink"
        >
          {dateLabel(selectedDate)}
        </Text>
        <Text className="text-muted">
          {selected?.overnightParent
            ? `${parentName(selected.overnightParent)} has overnight care`
            : "Care is not set"}
        </Text>
        {handovers.map((item) => (
          <View key={item.at} className="gap-1 rounded-xl bg-paper p-3">
            <Text className="font-semibold text-ink">
              {clock(item.at, month.timezone)} · {parentName(item.from)} →{" "}
              {parentName(item.to)}
            </Text>
            <Text className="text-muted">
              {item.location} · {item.source}
            </Text>
          </View>
        ))}
        {calls.map((item) => (
          <Text key={item.at} className="text-ink">
            {clock(item.at, month.timezone)} · Call with{" "}
            {parentName(item.parent)}
          </Text>
        ))}
        {!handovers.length && !calls.length ? (
          <Text className="leading-6 text-muted">
            No handovers or planned calls on this day.
          </Text>
        ) : null}
      </View>
    </View>
  );
}
