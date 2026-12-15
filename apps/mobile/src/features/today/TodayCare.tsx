import { useTheme } from "@/ui/theme";
import { Text, View } from "react-native";
import { Icon } from "@/ui/Icon";
import type { components } from "@/api/openapi.gen";

type Month = components["schemas"]["CareMonth"];

function shortTime(at: string, timezone: string) {
  const part = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat("en-AU", { ...options, timeZone: timezone }).format(
      new Date(at),
    );
  return `${part({ weekday: "short" })} ${part({ day: "numeric" })}, ${part({ hour: "numeric", minute: "2-digit", hour12: true })}`;
}
function daysBetween(from: string, to: string) {
  return Math.round(
    (Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) /
      86400000,
  );
}
function handoverHeadline(days: number) {
  if (days <= 0) return "Handover today";
  return days === 1 ? "Handover tomorrow" : `Handover in ${days} days`;
}

export function TodayCare({
  month,
  date,
  now,
  parentLabels = { alex: "Alex", jordan: "Jordan" },
}: {
  month: Month;
  date: string;
  now: Date;
  parentLabels?: Partial<Record<"alex" | "jordan", string>>;
}) {
  const { colors } = useTheme();
  const name = (parent: string) =>
    (parent === "alex" || parent === "jordan"
      ? parentLabels[parent]
      : undefined) ?? "Parent name unavailable";
  const withName = (parent: string) =>
    name(parent) === "You" ? "you" : name(parent);
  if (!month.documentId)
    return (
      <View className="gap-2 rounded-3xl bg-paper p-5">
        <Text className="font-bold text-lg text-ink">
          Make room for a shared plan
        </Text>
        <Text className="text-sm text-muted">
          Review and apply your parenting document to see care and handovers
          here. No schedule has been assumed.
        </Text>
      </View>
    );
  const day = month.days.find((item) => item.date === date);
  const next = month.handovers.find(
    (item) => Date.parse(item.at) > now.getTime(),
  );
  const owner =
    next?.at.slice(0, 10) === date ? next.from : day?.overnightParent;
  const call = month.calls.find((item) => Date.parse(item.at) >= now.getTime());
  const previous = month.handovers.findLast(
    (item) => Date.parse(item.at) <= now.getTime(),
  );
  const start = previous?.at.slice(0, 10) ?? `${month.month}-01`;
  const length = next ? daysBetween(start, next.at.slice(0, 10)) : 0;
  const elapsed = daysBetween(start, date);
  const mine = !!owner && name(owner) === "You";
  const text = mine ? "text-white" : "text-care-ink";
  const status = owner
    ? `With ${withName(owner)} now`
    : "Care is unavailable for today";
  const deviceZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  return (
    <View
      className={`gap-1 rounded-[28px] p-5 ${mine ? "bg-forest" : "bg-care"}`}
    >
      {next ? (
        <Text className={`font-semibold text-base ${text}`}>{status}</Text>
      ) : null}
      <Text
        accessibilityRole="header"
        className={`font-semibold text-3xl ${text}`}
      >
        {next
          ? handoverHeadline(daysBetween(date, next.at.slice(0, 10)))
          : status}
      </Text>
      {next ? (
        <>
          <View
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            className="my-3 flex-row items-center gap-1.5"
          >
            {length > 0 && length <= 14
              ? Array.from({ length }, (_, index) => (
                  <View
                    key={index}
                    className={`h-2.5 flex-1 rounded-full ${index <= elapsed ? (mine ? "bg-white" : "bg-care-ink") : mine ? "bg-white/40" : "bg-white"}`}
                  />
                ))
              : null}
            <View
              className={`h-8 w-8 items-center justify-center rounded-full ${mine ? "bg-care" : "bg-forest"}`}
            >
              <Icon
                name={{ ios: "house", android: "home", web: "home" }}
                size={18}
                color={mine ? colors["care-ink"] : "#FFFFFF"}
              />
            </View>
          </View>
          <Text className={`font-bold text-base ${text}`}>
            {shortTime(next.at, month.timezone)}
          </Text>
          <Text className={`text-sm ${text}`}>
            {next.location} · {name(next.from)} → {name(next.to)}
          </Text>
        </>
      ) : (
        <Text className={`text-sm ${text}`}>
          No more handovers in this month.
        </Text>
      )}
      {call ? (
        <Text className={`text-sm ${text}`}>
          {name(call.parent) === "You"
            ? "Your next call"
            : `Next call with ${name(call.parent)}`}{" "}
          · {shortTime(call.at, month.timezone)}
        </Text>
      ) : null}
      {deviceZone !== month.timezone ? (
        <Text className={`text-xs ${text}`}>Times in {month.timezone}</Text>
      ) : null}
    </View>
  );
}
