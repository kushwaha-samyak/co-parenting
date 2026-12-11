import { createContext, useContext, type ReactNode } from "react";
import { KeyboardAvoidingView, Platform, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { hosted } from "@/features/auth/session";
import { Button } from "./Button";
import { NotificationBell } from "@/features/notifications/NotificationBell";
import { AccountMenu } from "@/features/profile/AccountMenu";

export const SafetyContext = createContext({ exit: () => {}, help: () => {} });

export function Screen({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  const safety = useContext(SafetyContext);
  return (
    <SafeAreaView edges={["top", "left", "right"]} className="flex-1 bg-paper">
      <View className="gap-3 px-5 pb-4 pt-3">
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
            <Button secondary label="Need help now" onPress={safety.help} />
          </View>
          <View className="flex-1">
            <Button secondary label="Quick exit" onPress={safety.exit} />
          </View>
        </View>
        <Text
          accessibilityRole="header"
          className="text-3xl font-semibold text-ink"
        >
          {title}
        </Text>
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
