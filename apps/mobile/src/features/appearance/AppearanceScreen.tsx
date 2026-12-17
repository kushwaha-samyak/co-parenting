import { useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { router } from "expo-router";
import { Icon } from "@/ui/Icon";
import { Screen } from "@/ui/Screen";
import { themeIds, themes, useTheme } from "@/ui/theme";

export function AppearanceScreen() {
  const { id: current, colors, choose } = useTheme();
  const [unsaved, setUnsaved] = useState(false);
  return (
    <Screen
      title="App theme"
      onBack={() => (router.canGoBack() ? router.back() : router.replace("/"))}
    >
      <ScrollView contentContainerStyle={{ padding: 20, gap: 12 }}>
        <Text className="text-base text-muted">
          Choose the colours you like. This changes your app on this device
          only. Your co-parent won’t see it.
        </Text>
        <View accessibilityRole="radiogroup" className="gap-3">
          {themeIds.map((id) => {
            const theme = themes[id];
            const selected = id === current;
            return (
              <Pressable
                key={id}
                accessibilityRole="radio"
                accessibilityLabel={theme.name}
                accessibilityHint={theme.detail}
                accessibilityState={{ checked: selected }}
                onPress={() => setUnsaved(!choose(id))}
                className={`min-h-20 flex-row items-center gap-4 rounded-2xl border-2 bg-white p-4 ${selected ? "border-forest" : "border-gray-200"}`}
                style={({ pressed }) => ({ opacity: pressed ? 0.75 : 1 })}
              >
                <View className="flex-row">
                  <View
                    className="h-11 w-11 rounded-full"
                    style={{ backgroundColor: theme.colors.forest }}
                  />
                  <View
                    className="-ml-4 h-11 w-11 rounded-full border-2 border-white"
                    style={{ backgroundColor: theme.colors.care }}
                  />
                </View>
                <View className="flex-1">
                  <Text className="text-lg font-semibold text-ink">
                    {theme.name}
                  </Text>
                  <Text className="text-sm text-muted">{theme.detail}</Text>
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
        {unsaved ? (
          <Text accessibilityRole="alert" className="text-sm text-ink">
            The theme is on now, but this device couldn’t save it. It may reset
            when you reopen the app.
          </Text>
        ) : null}
      </ScrollView>
    </Screen>
  );
}
