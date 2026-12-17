import { useTheme } from "@/ui/theme";
import { Tabs } from "expo-router";
import { Text, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { TabButton } from "@/ui/TabButton";
import type { SymbolViewProps } from "expo-symbols";
import { Icon } from "@/ui/Icon";

const icons: Record<string, SymbolViewProps["name"]> = {
  index: { ios: "house", android: "home", web: "home" },
  messages: {
    ios: "bubble.left.and.bubble.right",
    android: "chat",
    web: "chat",
  },
  calendar: {
    ios: "calendar",
    android: "calendar_month",
    web: "calendar_month",
  },
  family: { ios: "person.2", android: "group", web: "group" },
  support: { ios: "heart", android: "favorite", web: "favorite" },
};

export default function TabsLayout() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { fontScale } = useWindowDimensions();
  return (
    <Tabs
      screenOptions={({ route }) => ({
        tabBarIcon: ({ color, size, focused }) => (
          <Icon
            name={icons[route.name] ?? icons.index}
            color={color}
            size={size}
            weight={focused ? "semibold" : "regular"}
          />
        ),
        tabBarButton: (props) => <TabButton {...props} />,
        tabBarButtonTestID: `tab-${route.name}`,
        headerShown: false,
        tabBarActiveTintColor: colors.ink,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: {
          height: 72 + Math.max(0, fontScale - 1) * 24 + insets.bottom,
          paddingTop: 8,
          paddingBottom: Math.max(insets.bottom, 8),
          paddingHorizontal: 4,
          backgroundColor: "#FFFFFF",
          borderTopColor: colors.line,
          elevation: 0,
          shadowOpacity: 0,
          borderTopWidth: 1,
        },
        tabBarLabel: ({ color, children }) => (
          <Text
            maxFontSizeMultiplier={1.15}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.8}
            style={{
              color,
              fontWeight: "500",
              fontSize: 11,
              marginTop: 2,
            }}
          >
            {children}
          </Text>
        ),
      })}
    >
      <Tabs.Screen name="index" options={{ title: "Today" }} />
      <Tabs.Screen name="messages" options={{ title: "Messages" }} />
      <Tabs.Screen name="calendar" options={{ title: "Calendar" }} />
      <Tabs.Screen name="family" options={{ title: "Co-parenting" }} />
      <Tabs.Screen name="support" options={{ title: "Support" }} />
    </Tabs>
  );
}
