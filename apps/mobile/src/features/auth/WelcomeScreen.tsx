import { useState, type ReactNode } from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { themes } from "@/ui/theme";

const c = themes.blue.colors;
const green = c.forest;
const edge = "#D1D5DB";
type Props = {
  busy: boolean;
  error: string;
  onGoogle: () => void;
  children?: ReactNode;
};

export function WelcomeScreen({ busy, error, onGoogle, children }: Props) {
  const [pressed, setPressed] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const { width } = useWindowDimensions();
  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView
        contentContainerStyle={[styles.page, { width: Math.min(width, 480) }]}
        bounces={false}
      >
        <View style={styles.brand}>
          <View
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={styles.mark}
          >
            <View style={styles.leafLeft} />
            <View style={styles.leafRight} />
          </View>
          <Text style={styles.wordmark}>common ground</Text>
        </View>
        <View style={styles.hero}>
          <Text style={styles.eyebrow}>A LITTLE MORE CALM, EVERY DAY</Text>
          <Text accessibilityRole="header" style={styles.headline}>
            Shared care.{"\n"}A calmer day.
          </Text>
          <Text style={styles.subtitle}>
            Keep family plans, messages and reminders together.
          </Text>
        </View>
        <View style={styles.auth}>
          <View style={styles.dividerRow}>
            <View style={styles.divider} />
            <Text style={styles.authHeading}>Sign in or create an account</Text>
            <View style={styles.divider} />
          </View>
          <View style={styles.providers}>
            <View style={styles.provider}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Continue with Google"
                accessibilityHint="Securely sign in or create your Common Ground account with Google"
                accessibilityState={{ disabled: busy, busy }}
                disabled={busy}
                onPress={onGoogle}
                onHoverIn={() => setHovered(true)}
                onHoverOut={() => setHovered(false)}
                onFocus={() => setFocused(true)}
                onBlur={() => setFocused(false)}
                onPressIn={() => setPressed(true)}
                onPressOut={() => setPressed(false)}
                style={{
                  ...styles.google,
                  backgroundColor: hovered || focused ? c["forest-soft"] : "#FFFFFF",
                  borderColor: focused ? c.ink : edge,
                  opacity: busy ? 0.65 : pressed ? 0.75 : 1,
                }}
              >
                {busy ? (
                  <ActivityIndicator
                    color={green}
                    accessibilityLabel="Signing in with Google"
                  />
                ) : (
                  <Image
                    source={require("../../../assets/images/google-g.png")}
                    style={styles.googleIcon}
                    accessibilityIgnoresInvertColors
                  />
                )}
                <Text style={styles.googleLabel}>
                  {busy ? "Signing in…" : "Continue with Google"}
                </Text>
              </Pressable>
            </View>
          </View>
          {error ? (
            <Text accessibilityRole="alert" style={styles.error}>
              {error}
            </Text>
          ) : null}
          <Text style={styles.note}>
            One account. No extra password to remember.
          </Text>
          {children}
        </View>
        <View style={styles.footer}>
          <View style={styles.privacyDot} />
          <Text style={styles.footerText}>
            Your space starts private. You choose what to share.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: c.paper },
  page: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingTop: 22,
    paddingBottom: 22,
    gap: 24,
    justifyContent: "flex-start",
    alignSelf: "center",
  },
  brand: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  mark: { width: 25, height: 26, position: "relative" },
  leafLeft: {
    position: "absolute",
    width: 11,
    height: 20,
    borderTopLeftRadius: 12,
    borderBottomRightRadius: 12,
    backgroundColor: green,
    top: 2,
    left: 1,
    transform: [{ rotate: "-18deg" }],
  },
  leafRight: {
    position: "absolute",
    width: 11,
    height: 20,
    borderTopRightRadius: 12,
    borderBottomLeftRadius: 12,
    backgroundColor: "#8FA3EE",
    top: 6,
    left: 13,
    transform: [{ rotate: "18deg" }],
  },
  wordmark: {
    fontSize: 22,
    fontWeight: "600",
    letterSpacing: -0.7,
    color: c.ink,
  },
  hero: { alignItems: "center", gap: 14 },
  eyebrow: {
    fontSize: 10,
    letterSpacing: 1.8,
    fontWeight: "600",
    color: c.muted,
    textAlign: "center",
  },
  headline: {
    fontSize: 34,
    lineHeight: 38,
    fontWeight: "700",
    letterSpacing: -0.7,
    color: c.ink,
    textAlign: "center",
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 22,
    color: c.muted,
    textAlign: "center",
  },
  auth: { gap: 18, borderRadius: 20, backgroundColor: c["forest-soft"], padding: 20 },
  dividerRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  divider: { flex: 1, height: 1, backgroundColor: "#CBD3F5" },
  authHeading: { fontSize: 12, color: c.muted, fontWeight: "500" },
  providers: { flexDirection: "row", gap: 28, justifyContent: "center" },
  provider: { flex: 1 },
  google: {
    minHeight: 52,
    flexDirection: "row",
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 12,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  googleIcon: { width: 24, height: 24 },
  googleLabel: { flexShrink: 1, fontSize: 16, fontWeight: "600", color: c.ink },
  note: { fontSize: 11, color: c.muted, textAlign: "center", lineHeight: 18 },
  error: {
    fontSize: 13,
    lineHeight: 20,
    color: "#9B1C1C",
    textAlign: "center",
  },
  footer: {
    paddingHorizontal: 8,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  privacyDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: c.forest,
  },
  footerText: {
    fontSize: 10,
    color: c.muted,
    flexShrink: 1,
    textAlign: "center",
    lineHeight: 16,
  },
});
