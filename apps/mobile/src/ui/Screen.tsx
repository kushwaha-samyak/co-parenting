import { useTheme } from "@/ui/theme";
import { useState, type ReactNode } from "react";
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
import { NotificationBell } from "@/features/notifications/NotificationBell";
import { AccountMenu } from "@/features/profile/AccountMenu";
import { DraftExitContext, type DraftExit } from "./useDiscardDraft";

export { SafetyContext } from "./SafetyContext";

export function Screen({
  title,
  onBack,
  children,
}: {
  title: string;
  onBack?: () => void;
  /** Kept for existing callers; every screen is white in the design system. */
  plain?: boolean;
  children: ReactNode;
}) {
  const { colors } = useTheme();
  const [draft, setDraft] = useState<DraftExit>();
  const back = draft ? draft.leave : onBack;
  return (
    <SafeAreaView
      edges={["top", "left", "right"]}
      className="flex-1 bg-paper"
    >
      <View className="gap-1 px-5 pb-3 pt-1">
        <View className="flex-row items-center justify-end gap-3">
          <View className="flex-row items-center gap-1">
            <NotificationBell />
            <AccountMenu />
          </View>
        </View>
        <View className="flex-row items-center gap-2">
          {back ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Go back"
              accessibilityState={{ disabled: !!draft?.locked }}
              disabled={draft?.locked}
              onPress={back}
              className="-ml-2 h-11 w-11 items-center justify-center"
              style={({ pressed }) => ({
                opacity: draft?.locked ? 0.4 : pressed ? 0.6 : 1,
              })}
            >
              <SymbolView
                name={{
                  ios: "chevron.left",
                  android: "arrow_back",
                  web: "arrow_back",
                }}
                size={24}
                tintColor={colors.forest}
              />
            </Pressable>
          ) : null}
          <Text
            accessibilityRole="header"
            className="flex-1 font-bold text-[34px] leading-[38px] tracking-tight text-ink"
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
        <DraftExitContext.Provider value={setDraft}>
          {children}
        </DraftExitContext.Provider>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
