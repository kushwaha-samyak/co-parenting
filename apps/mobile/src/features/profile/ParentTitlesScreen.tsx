import { useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { router } from "expo-router";
import { Choice } from "@/ui/Choice";
import { Screen } from "@/ui/Screen";
import { titleOptions, useParentTitles } from "./parentTitles";
import { StatusText } from "@/ui/StatusText";

export function ParentTitlesScreen() {
  const { mine, theirs, titles } = useParentTitles();
  const [unsaved, setUnsaved] = useState(false);
  const groups = [
    { heading: "You are", name: "Just “You”", preference: mine },
    {
      heading: "Your co-parent is",
      name: "Use their name",
      preference: theirs,
    },
  ];
  return (
    <Screen
      title="Mum and Dad"
      onBack={() =>
        router.canGoBack() ? router.back() : router.replace("/settings")
      }
    >
      <ScrollView contentContainerStyle={{ padding: 20, gap: 16 }}>
        <Text className="text-base text-muted">
          Choose the words for your week plan, like “Mum’s days” and “Dad’s
          days”. Only you see this, on this device.
        </Text>
        {groups.map(({ heading, name, preference }) => (
          <View key={heading} className="gap-3 rounded-3xl bg-white p-5">
            <Text
              accessibilityRole="header"
              className="text-lg font-semibold text-ink"
            >
              {heading}
            </Text>
            <View accessibilityRole="radiogroup" className="gap-2">
              {titleOptions.map((option) => (
                <Choice
                  key={option}
                  label={option === "name" ? name : option}
                  selected={preference.value === option}
                  onPress={() => setUnsaved(!preference.choose(option))}
                />
              ))}
            </View>
          </View>
        ))}
        {titles.mine && titles.mine === titles.theirs ? (
          <StatusText className="text-sm text-ink">
            You’ve chosen the same word for both of you, so your plan will show
            “Your days” and your co-parent’s name.
          </StatusText>
        ) : null}
        {unsaved ? (
          <Text accessibilityRole="alert" className="text-sm text-ink">
            This device couldn’t save your choice. It may reset when you leave
            this page.
          </Text>
        ) : null}
      </ScrollView>
    </Screen>
  );
}
