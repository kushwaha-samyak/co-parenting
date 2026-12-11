import "../global.css";
import {
  QueryClient,
  QueryClientProvider,
  focusManager,
} from "@tanstack/react-query";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { AppState, Linking, Modal, Text } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { SafetyContext } from "@/ui/Screen";
import { Button } from "@/ui/Button";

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
      <QueryClientProvider client={client}>
        <StatusBar style="dark" />
        {exited ? (
          <SafeAreaView className="flex-1 justify-center gap-5 bg-white p-8">
            <Text className="text-3xl">Notes</Text>
            <Text className="text-base">Take a moment.</Text>
            <Button
              secondary
              label="Open Common Ground"
              onPress={() => setExited(false)}
            />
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
            <Stack screenOptions={{ headerShown: false }} />
          </SafetyContext.Provider>
        )}
        <Modal
          visible={help}
          animationType="slide"
          onRequestClose={() => setHelp(false)}
        >
          <SafeAreaView className="flex-1 gap-5 bg-paper p-6">
            <Text
              accessibilityRole="header"
              className="text-3xl font-semibold text-ink"
            >
              Need help now
            </Text>
            <Text className="text-base leading-6 text-ink">
              If you are in immediate danger in Australia, call 000. Use a safe
              device if someone may be monitoring yours.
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
          </SafeAreaView>
        </Modal>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
