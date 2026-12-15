import { Text, useWindowDimensions, View } from "react-native";
import type { components } from "@/api/openapi.gen";
import type { ParentTitles } from "@/features/profile/parentTitles";
import { daysAfter } from "./overview";

type Day = components["schemas"]["CareDay"];
type Slot = "alex" | "jordan";
const slots: Slot[] = ["alex", "jordan"];

/** Monday to Sunday around a family-local date. */
export function weekDates(today: string) {
  const weekday = (new Date(`${today}T12:00:00Z`).getUTCDay() + 6) % 7;
  return Array.from({ length: 7 }, (_, i) => daysAfter(today, i - weekday));
}
function format(date: string, options: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat("en-AU", {
    ...options,
    timeZone: "UTC",
  }).format(new Date(`${date}T12:00:00Z`));
}
const shortDay = (date: string) => format(date, { weekday: "short" });

export function WeekPlan({
  today,
  days,
  parentLabels,
  titles,
}: {
  today: string;
  days: Day[];
  parentLabels: Partial<Record<Slot, string>>;
  titles: ParentTitles;
}) {
  const { fontScale } = useWindowDimensions();
  const week = weekDates(today).map((date) => ({
    date,
    parent: slots.find(
      (slot) => days.find((day) => day.date === date)?.overnightParent === slot,
    ),
  }));
  const sameTitle = titles.mine === titles.theirs;
  const isMine = (slot: Slot) => parentLabels[slot] === "You";
  const name = (slot: Slot) =>
    (sameTitle ? undefined : isMine(slot) ? titles.mine : titles.theirs) ??
    parentLabels[slot] ??
    "Co-parent";
  const assigned = week.filter((day) => day.parent);
  return (
    <View className="gap-4">
      <View className="flex-row gap-1">
        {week.map(({ date, parent }) => {
          const mine = !!parent && isMine(parent);
          const surface = !parent
            ? "border border-gray-300 bg-white"
            : mine
              ? "bg-forest"
              : "bg-care";
          const text = !parent
            ? "text-muted"
            : mine
              ? "text-white"
              : "text-care-ink";
          const who = parent
            ? `with ${name(parent) === "You" ? "you" : name(parent)}`
            : "care not set";
          return (
            <View
              key={date}
              accessible
              accessibilityLabel={`${format(date, { weekday: "long" })} ${format(date, { day: "numeric", month: "long" })}, ${date === today ? "today, " : ""}${who}`}
              className="flex-1 items-center gap-1"
            >
              <Text
                maxFontSizeMultiplier={1.2}
                className={`text-xs ${date === today ? "font-bold text-ink" : "text-muted"}`}
              >
                {shortDay(date)}
              </Text>
              <View
                className={`w-full items-center rounded-2xl py-2 ${surface}`}
              >
                <Text
                  maxFontSizeMultiplier={1.3}
                  className={`text-lg font-bold ${text}`}
                >
                  {format(date, { day: "numeric" })}
                </Text>
                {fontScale <= 1.6 ? (
                  <Text
                    maxFontSizeMultiplier={1}
                    numberOfLines={1}
                    className={`text-xs font-semibold ${text}`}
                  >
                    {parent ? name(parent) : "–"}
                  </Text>
                ) : null}
              </View>
              <View
                className={`h-1.5 w-1.5 rounded-full ${date === today ? "bg-ink" : ""}`}
              />
            </View>
          );
        })}
      </View>
      {slots
        .slice()
        .sort((a, b) => Number(isMine(b)) - Number(isMine(a)))
        .map((slot) => {
          const theirs = week.filter((day) => day.parent === slot);
          if (!theirs.length) return null;
          return (
            <View key={slot} className="flex-row items-center gap-3">
              <View
                className={`h-4 w-4 rounded-full ${isMine(slot) ? "bg-forest" : "bg-care"}`}
              />
              <View className="flex-1">
                <Text className="text-base font-semibold text-ink">
                  {name(slot) === "You" ? "Your days" : `${name(slot)}’s days`}
                </Text>
                <Text className="text-sm text-muted">
                  {theirs.map((day) => shortDay(day.date)).join(", ")}
                </Text>
              </View>
            </View>
          );
        })}
      <Text className="text-sm text-muted">
        {assigned.length === 0
          ? "No days are set yet. Add your parenting plan in Account settings to see who has each day."
          : assigned.length < 7
            ? "Some days are not available. Pull down to refresh."
            : "Each day shows who your child stays with that night."}
      </Text>
    </View>
  );
}
