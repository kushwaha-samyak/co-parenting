import { useContext, useState } from "react";
import { Linking, ScrollView, Text, View } from "react-native";
import { router } from "expo-router";
import { Button } from "@/ui/Button";
import { SafetyContext } from "@/ui/SafetyContext";
import { Screen } from "@/ui/Screen";
import { supportEmail } from "./contact";

export function ContactScreen() {
  const safety = useContext(SafetyContext);
  const [failed, setFailed] = useState(false);
  return (
    <Screen
      title="Contact us"
      onBack={() => (router.canGoBack() ? router.back() : router.replace("/"))}
    >
      <ScrollView contentContainerStyle={{ padding: 20, gap: 20 }}>
        <View className="gap-4 rounded-3xl bg-white p-5">
          <Text className="text-base leading-6 text-ink">
            Questions, problems or feedback about the app? Send us an email.
          </Text>
          <Text selectable className="text-base font-semibold text-ink">
            {supportEmail}
          </Text>
          <Button
            label="Email us"
            onPress={() => {
              setFailed(false);
              void Linking.openURL(`mailto:${supportEmail}`).catch(() =>
                setFailed(true),
              );
            }}
          />
          {failed ? (
            <Text accessibilityRole="alert" className="text-base text-ink">
              No email app opened. Copy the address above and email us from
              another app or device.
            </Text>
          ) : null}
          <Text className="text-sm leading-5 text-muted">
            Please leave out private details about your children or family.
          </Text>
        </View>
        <View className="gap-4 rounded-3xl bg-white p-5">
          <Text className="text-base leading-6 text-ink">
            Email is not for emergencies. If you need help now, use safety
            support.
          </Text>
          <Button
            secondary
            label="Open safety support"
            onPress={safety.help}
          />
        </View>
      </ScrollView>
    </Screen>
  );
}
