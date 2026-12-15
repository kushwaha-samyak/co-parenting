import { Children, useEffect, type ReactNode } from "react";
import { AccessibilityInfo, Platform, Text, type TextProps } from "react-native";

/**
 * A status line that screen readers announce when it appears or changes.
 * React Native only supports live regions on Android, so iPhone announces it here.
 */
export function StatusText({
  children,
  ...props
}: Omit<TextProps, "accessibilityLiveRegion"> & { children: ReactNode }) {
  const message = Children.toArray(children).join("").trim();
  useEffect(() => {
    if (Platform.OS === "ios" && message)
      AccessibilityInfo.announceForAccessibility(message);
  }, [message]);
  return (
    <Text accessibilityLiveRegion="polite" {...props}>
      {children}
    </Text>
  );
}
