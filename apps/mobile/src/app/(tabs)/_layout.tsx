import { Tabs } from "expo-router";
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
        tabBarButtonTestID: `tab-${route.name}`,
        headerShown: false,
        tabBarActiveTintColor: "#1F4D40",
        tabBarInactiveTintColor: "#55605C",
        tabBarStyle: { backgroundColor: "#FFFFFF" },
        tabBarLabelStyle: { fontSize: 12 },
      })}
    >
      <Tabs.Screen name="index" options={{ title: "Today" }} />
      <Tabs.Screen name="messages" options={{ title: "Messages" }} />
      <Tabs.Screen name="calendar" options={{ title: "Calendar" }} />
      <Tabs.Screen name="family" options={{ title: "Family" }} />
      <Tabs.Screen name="support" options={{ title: "Support" }} />
    </Tabs>
  );
}
