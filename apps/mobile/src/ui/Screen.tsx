import { createContext, useContext, type ReactNode } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  Text,
  View,
} from "react-native";
import { SymbolView } from "expo-symbols";
import { SafeAreaView } from "react-native-safe-area-context";
import { hosted } from "@/features/auth/session";
import { Button } from "./Button";
import { NotificationBell } from "@/features/notifications/NotificationBell";
import { AccountMenu } from "@/features/profile/AccountMenu";

export const SafetyContext = createContext({ exit: () => {}, help: () => {} });

export function Screen({
  title,
  onBack,
  children,
}: {
  title: string;
  onBack?: () => void;
  children: ReactNode;
}) {
  const safety = useContext(SafetyContext);
  return (
    <SafeAreaView edges={["top", "left", "right"]} className="flex-1 bg-paper">
      <View className="gap-1 px-5 pb-3 pt-1">
        <View className="flex-row items-center justify-between gap-3">
          <Text className="text-sm font-semibold tracking-widest text-forest">
            COMMON GROUND
          </Text>
          <View className="flex-row items-center gap-2">
            <NotificationBell />
            <AccountMenu />
          </View>
        </View>
        <View className="flex-row gap-3">
          <View className="flex-1">
            <Button
              variant="text"
              label="Need help now"
              onPress={safety.help}
            />
          </View>
          <View className="flex-1">
            <Button variant="text" label="Quick exit" onPress={safety.exit} />
          </View>
        </View>
        <View className="flex-row items-center gap-2">
          {onBack ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Go back"
              onPress={onBack}
              className="-ml-2 h-11 w-11 items-center justify-center"
              style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
            >
              <SymbolView
                name={{
                  ios: "chevron.left",
                  android: "arrow_back",
                  web: "arrow_back",
                }}
                size={24}
                tintColor="#1F4D40"
              />
            </Pressable>
          ) : null}
          <Text
            accessibilityRole="header"
            className="flex-1 text-3xl font-semibold text-ink"
          >
            {title}
          </Text>
        </View>
        {!hosted ? (
          <Text className="text-xs text-muted">
            Local prototype · synthetic family · no authentication
          </Text>
        ) : null}
      </View>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        className="flex-1"
      >
        {children}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
