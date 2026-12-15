import { ReminderRuntime } from "@/features/notifications/ReminderRuntime";
import "../global.css";
import { HostedGate } from "@/features/auth/HostedGate";
import {
  QueryClient,
  QueryClientProvider,
  focusManager,
} from "@tanstack/react-query";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { AppState, Linking, ScrollView, Text } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { PrivacyCover } from "@/features/safety/PrivacyCover";
import { SafetyContext } from "@/ui/Screen";
import { ModalFrame } from "@/ui/ModalFrame";
import { Button } from "@/ui/Button";
import { ThemeProvider } from "@/ui/theme";

export default function RootLayout() {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { retry: false, staleTime: 15000 },
          mutations: { retry: false },
        },
      }),
  );
  const [exited, setExited] = useState(false);
  const [help, setHelp] = useState(false);
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) =>
      focusManager.setFocused(state === "active"),
    );
    return () => subscription.remove();
  }, []);
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <QueryClientProvider client={client}>
          <StatusBar style="dark" />
          {exited ? (
            <SafeAreaView className="flex-1 bg-white">
              <PrivacyCover onReturn={() => setExited(false)} />
            </SafeAreaView>
          ) : (
            <SafetyContext.Provider
              value={{
                exit: () => {
                  setHelp(false);
                  setExited(true);
                  client.clear();
                },
                help: () => setHelp(true),
              }}
            >
              <HostedGate>
                <ReminderRuntime />
                <Stack screenOptions={{ headerShown: false }} />
              </HostedGate>
            </SafetyContext.Provider>
          )}
          <ModalFrame visible={help} onClose={() => setHelp(false)}>
            <ScrollView contentContainerStyle={{ padding: 24, gap: 20 }}>
              <Text
                accessibilityRole="header"
                className="text-3xl font-semibold text-ink"
              >
                Need help now
              </Text>
              <Text className="text-base leading-6 text-ink">
                If you are in immediate danger in Australia, call 000. Use a
                safe device if someone may be monitoring yours.
              </Text>
              <Button
                label="Call emergency services · 000"
                onPress={() => {
                  void Linking.openURL("tel:000");
                }}
              />
              <Button
                secondary
                label="Visit 1800RESPECT"
                onPress={() => {
                  void Linking.openURL("https://www.1800respect.org.au/");
                }}
              />
              <Text className="text-base leading-6 text-muted">
                Quick exit hides app content. It does not erase device, call or
                browser history.
              </Text>
              <Button
                secondary
                label="Close help"
                onPress={() => setHelp(false)}
              />
              <Button
                secondary
                label="Quick exit"
                onPress={() => {
                  setHelp(false);
                  setExited(true);
                  client.clear();
                }}
              />
            </ScrollView>
          </ModalFrame>
        </QueryClientProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
