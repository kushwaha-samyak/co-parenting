import { Tabs } from "expo-router";
import { useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { TabButton } from "@/ui/TabButton";
import { SymbolView, type SymbolViewProps } from "expo-symbols";

const icons: Record<string, SymbolViewProps["name"]> = {
  index: { ios: "house.fill", android: "home", web: "home" },
  messages: {
    ios: "bubble.left.and.bubble.right.fill",
    android: "chat",
    web: "chat",
  },
  calendar: {
    ios: "calendar",
    android: "calendar_month",
    web: "calendar_month",
  },
  family: { ios: "person.2.fill", android: "group", web: "group" },
  support: { ios: "heart.fill", android: "favorite", web: "favorite" },
};

export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  const { fontScale } = useWindowDimensions();
  return (
    <Tabs
      screenOptions={({ route }) => ({
        tabBarIcon: ({ color, size }) => (
          <SymbolView
            name={icons[route.name] ?? icons.index}
            tintColor={color}
            size={size}
          />
        ),
        tabBarButton: (props) => <TabButton {...props} />,
        tabBarButtonTestID: `tab-${route.name}`,
        headerShown: false,
        tabBarActiveTintColor: "#1F4D40",
        tabBarInactiveTintColor: "#55605C",
        tabBarStyle: {
          height: 72 + Math.max(0, fontScale - 1) * 24 + insets.bottom,
          paddingTop: 8,
          paddingBottom: Math.max(insets.bottom, 8),
          paddingHorizontal: 10,
          backgroundColor: "#FFFFFF",
          borderTopColor: "#E0E6E0",
          elevation: 0,
        },
        tabBarLabelStyle: { fontSize: 11, fontWeight: "600", marginTop: 2 },
      })}
    >
      <Tabs.Screen name="index" options={{ title: "Today" }} />
      <Tabs.Screen name="messages" options={{ title: "Messages" }} />
      <Tabs.Screen name="calendar" options={{ title: "Calendar" }} />
      <Tabs.Screen name="family" options={{ title: "My family" }} />
      <Tabs.Screen name="support" options={{ title: "Support" }} />
    </Tabs>
  );
}
