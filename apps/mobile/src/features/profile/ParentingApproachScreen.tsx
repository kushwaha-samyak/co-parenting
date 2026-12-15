import { useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { router } from "expo-router";
import { documentKinds, kindLabels } from "@/features/documents/RulesSummary";
import { ActionRow } from "@/ui/ActionRow";
import { Icon } from "@/ui/Icon";
import { Screen } from "@/ui/Screen";
import { useTheme } from "@/ui/theme";
import {
  approaches,
  approachIds,
  useParentingApproach,
} from "./parentingApproach";

export function ParentingApproachScreen() {
  const { colors } = useTheme();
  const { approach, choose } = useParentingApproach();
  const [unsaved, setUnsaved] = useState(false);
  return (
    <Screen
      title="Parenting approach"
      onBack={() =>
        router.canGoBack() ? router.back() : router.replace("/settings")
      }
    >
      <ScrollView contentContainerStyle={{ padding: 20, gap: 16 }}>
        <Text className="text-base text-ink">
          Which best describes how you parent now?
        </Text>
        <View accessibilityRole="radiogroup" className="gap-3">
          {approachIds.map((id) => {
            const selected = id === approach;
            return (
              <Pressable
                key={id}
                accessibilityRole="radio"
                accessibilityLabel={approaches[id].name}
                accessibilityHint={approaches[id].detail}
                accessibilityState={{ checked: selected }}
                onPress={() => setUnsaved(!choose(id))}
                className={`flex-row items-center gap-3 rounded-3xl border-2 bg-white p-4 ${selected ? "border-forest" : "border-gray-200"}`}
                style={({ pressed }) => ({ opacity: pressed ? 0.75 : 1 })}
              >
                <View className="flex-1 gap-1">
                  <Text className="text-lg font-semibold text-ink">
                    {approaches[id].name}
                  </Text>
                  <Text className="text-sm text-muted">
                    {approaches[id].detail}
                  </Text>
                </View>
                {selected ? (
                  <Icon
                    name={{ ios: "checkmark", android: "check", web: "check" }}
                    size={24}
                    color={colors.forest}
                  />
                ) : null}
              </Pressable>
            );
          })}
        </View>
        <Text className="text-sm text-muted">
          Only you see this choice, and it stays on this device. It doesn’t
          change your care arrangements. You can change it any time.
        </Text>
        {unsaved ? (
          <Text accessibilityRole="alert" className="text-sm text-ink">
            This device couldn’t save your choice. It may reset when you leave
            this page.
          </Text>
        ) : null}
        {approach ? (
          <View className="rounded-3xl bg-white p-5">
            <Text
              accessibilityRole="header"
              className="pb-1 text-lg font-semibold text-ink"
            >
              Your documents
            </Text>
            <Text className="pb-2 text-sm text-muted">
              Add any you have. You don’t need all three.
            </Text>
            {documentKinds.map((kind) => (
              <ActionRow
                key={kind}
                label={kindLabels[kind]}
                onPress={() =>
                  router.push({ pathname: "/documents", params: { kind } })
                }
              />
            ))}
          </View>
        ) : null}
      </ScrollView>
    </Screen>
  );
}
