import { Text, View } from "react-native";
import type { components } from "@/api/openapi.gen";
import { localCareTime } from "../calendar/careTime";
export const kindLabels = {
  plan: "Parenting plan",
  orders: "Parenting orders",
  mediation: "Mediation result",
};
export const documentKinds = Object.keys(
  kindLabels,
) as (keyof typeof kindLabels)[];
export const weekdays = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];
export type ParentLabels = Record<
  components["schemas"]["CareRules"]["anchorParent"],
  string
>;
export const neutralParentLabels: ParentLabels = {
  alex: "Parent A",
  jordan: "Parent B",
};

export function RulesSummary({
  rules,
  parentLabels = neutralParentLabels,
}: {
  rules: components["schemas"]["CareRules"];
  parentLabels?: ParentLabels;
}) {
  return (
    <View className="gap-3 rounded-2xl bg-paper p-4">
      <Text className="font-semibold text-ink">
        Week about · {rules.timezone}
      </Text>
      <Text className="leading-6 text-ink">
        Care pattern starts with {parentLabels[rules.anchorParent]} on{" "}
        {rules.anchorDate} at {rules.handoverTime}. Weekly handover at{" "}
        {rules.handoverLocation}.
      </Text>
      <Text className="text-ink">{rules.noticeHours} hours before changes</Text>
      <Text className="text-ink">
        Calls:{" "}
        {rules.callDays.length
          ? `${rules.callDays.map((day) => weekdays[day]).join(", ")} at ${rules.callTime}`
          : "None in these rules"}
      </Text>
      <Text className="text-ink">
        Travel notice: {rules.travelNoticeDays} days · information notice:{" "}
        {rules.informationNoticeDays} days
      </Text>
      <Text className="text-ink">
        Interstate itinerary:{" "}
        {rules.interstateItineraryRequired ? "Required" : "Not required"}
      </Text>
      <Text className="text-ink">
        Overseas written consent:{" "}
        {rules.overseasConsentRequired ? "Required" : "Not required"}
      </Text>
      <Text className="text-ink">
        Children must not carry messages:{" "}
        {rules.noChildMessenger ? "Yes" : "Not specified"}
      </Text>
      {rules.overrides.length ? (
        rules.overrides.map((item, i) => (
          <Text key={i} className="leading-6 text-ink">
            {item.title}: {localCareTime(item.start, rules.timezone)} to{" "}
            {localCareTime(item.end, rules.timezone)} ·{" "}
            {parentLabels[item.parent]}
          </Text>
        ))
      ) : (
        <Text className="text-muted">
          No holiday or special care overrides.
        </Text>
      )}
    </View>
  );
}
