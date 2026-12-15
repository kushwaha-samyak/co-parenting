import { Linking, Text, View } from "react-native";
import type { components } from "@/api/openapi.gen";
import { connection } from "@/features/auth/runtime";
import { Button } from "@/ui/Button";
import { useState } from "react";

export function PolicyLinks() {
  return (
    <View className="gap-2">
      <Text className="text-sm leading-5 text-muted">
        Development preview · synthetic test information only. Review our
        notices before signing in. Country/state setup and explicit
        acknowledgement follow Google sign-in.
      </Text>
      <PolicyButtons />
    </View>
  );
}
export function PolicyButtons() {
  const [error, setError] = useState("");
  async function open(path: string) {
    try {
      await Linking.openURL(connection.baseURL + path);
      setError("");
    } catch {
      setError(
        "The notice could not open. Check your connection and try again.",
      );
    }
  }
  return (
    <View className="gap-2">
      <Button
        secondary
        label="Read Privacy Notice"
        onPress={() => {
          void open("/privacy");
        }}
      />
      <Button
        secondary
        label="Read Terms of Use"
        onPress={() => {
          void open("/terms");
        }}
      />
      {error ? <Text accessibilityRole="alert">{error}</Text> : null}
    </View>
  );
}
export function PolicyText({
  policy,
}: {
  policy: components["schemas"]["PolicyBundle"];
}) {
  return (
    <View className="gap-5">
      <Text className="text-sm text-muted">Version {policy.version}</Text>
      {[policy.privacy, policy.terms].map((doc) => (
        <View key={doc.title} className="gap-3">
          <Text
            accessibilityRole="header"
            className="text-2xl font-semibold text-ink"
          >
            {doc.title}
          </Text>
          {doc.sections.map((section) => (
            <View key={section.title} className="gap-1">
              <Text
                accessibilityRole="header"
                className="text-base font-semibold text-ink"
              >
                {section.title}
              </Text>
              <Text selectable className="text-base leading-6 text-ink">
                {section.text}
              </Text>
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}
