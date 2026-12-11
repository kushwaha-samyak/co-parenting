import { useState, type ReactNode } from "react";
import {
  ActivityIndicator,
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { SymbolView } from "expo-symbols";

const green = "#285C4C";
type Props = {
  busy: boolean;
  error: string;
  onGoogle: () => void;
  children?: ReactNode;
};

export function WelcomeScreen({ busy, error, onGoogle, children }: Props) {
  const [pressed, setPressed] = useState(false);
  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.page} bounces={false}>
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
          <View
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={styles.art}
          >
            <View style={styles.archBack} />
            <View style={styles.archFront} />
            <View style={styles.sun} />
            <View style={styles.plan}>
              <View style={styles.planHeader}>
                <View style={styles.planDot} />
                <Text style={styles.planTitle}>A little more clarity</Text>
              </View>
              <View style={styles.planRule} />
              <View style={styles.planRow}>
                <View style={styles.check}>
                  <Text style={styles.checkText}>✓</Text>
                </View>
                <View style={styles.lineLong} />
              </View>
              <View style={styles.planRow}>
                <View style={styles.check}>
                  <Text style={styles.checkText}>✓</Text>
                </View>
                <View style={styles.lineShort} />
              </View>
            </View>
            <View style={styles.care}>
              <Text style={styles.careHeart}>♡</Text>
              <Text style={styles.careText}>Care comes first</Text>
            </View>
          </View>
          <Text style={styles.eyebrow}>A LITTLE MORE CALM, EVERY DAY</Text>
          <Text accessibilityRole="header" style={styles.headline}>
            Shared care.{"\n"}A calmer day.
          </Text>
          <Text style={styles.subtitle}>
            A thoughtful space for your plans,{"\n"}your conversations, and what
            matters most.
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
                onPressIn={() => setPressed(true)}
                onPressOut={() => setPressed(false)}
                style={{
                  ...styles.google,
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
              </Pressable>
              <Text style={styles.providerLabel}>Google</Text>
            </View>
            <View style={styles.provider}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Continue with Apple, coming soon"
                accessibilityState={{ disabled: true }}
                disabled
                style={styles.apple}
              >
                <SymbolView
                  name="apple.logo"
                  tintColor="#80877B"
                  size={28}
                  fallback={<Text style={styles.appleFallback}>Apple</Text>}
                />
              </Pressable>
              <Text style={styles.appleLabel}>Apple · soon</Text>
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
  safe: { flex: 1, backgroundColor: "#F8F7F2" },
  page: {
    flexGrow: 1,
    paddingHorizontal: 28,
    paddingTop: 22,
    paddingBottom: 22,
    gap: 24,
    justifyContent: "space-between",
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
    backgroundColor: "#A7BA99",
    top: 6,
    left: 13,
    transform: [{ rotate: "18deg" }],
  },
  wordmark: {
    fontSize: 22,
    fontWeight: "600",
    letterSpacing: -0.7,
    color: green,
  },
  hero: { alignItems: "center", gap: 14 },
  art: { width: 300, height: 205, position: "relative", marginBottom: 6 },
  archBack: {
    position: "absolute",
    width: 157,
    height: 174,
    borderTopLeftRadius: 90,
    borderTopRightRadius: 90,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
    backgroundColor: "#E3E9DA",
    left: 35,
    top: 18,
    transform: [{ rotate: "-10deg" }],
  },
  archFront: {
    position: "absolute",
    width: 139,
    height: 161,
    borderTopLeftRadius: 80,
    borderTopRightRadius: 80,
    borderBottomLeftRadius: 25,
    borderBottomRightRadius: 25,
    backgroundColor: "#CAD8C0",
    right: 28,
    top: 34,
    transform: [{ rotate: "13deg" }],
  },
  sun: {
    position: "absolute",
    width: 31,
    height: 31,
    borderRadius: 16,
    backgroundColor: "#E9C987",
    right: 43,
    top: 1,
  },
  plan: {
    position: "absolute",
    top: 51,
    left: 45,
    width: 202,
    borderRadius: 18,
    padding: 17,
    gap: 12,
    backgroundColor: "#FFFEFA",
    transform: [{ rotate: "-5deg" }],
    boxShadow: "0 8px 24px rgba(34,65,45,0.10)",
  },
  planHeader: { flexDirection: "row", alignItems: "center", gap: 7 },
  planDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: green },
  planTitle: { color: green, fontSize: 12, fontWeight: "600" },
  planRule: { height: 1, backgroundColor: "#E8EAE2" },
  planRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  check: {
    width: 20,
    height: 20,
    borderRadius: 7,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#E9F0E5",
  },
  checkText: { fontSize: 12, color: green, fontWeight: "700" },
  lineLong: {
    height: 5,
    width: 108,
    backgroundColor: "#E2E5DC",
    borderRadius: 3,
  },
  lineShort: {
    height: 5,
    width: 80,
    backgroundColor: "#E2E5DC",
    borderRadius: 3,
  },
  care: {
    position: "absolute",
    bottom: 0,
    right: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 16,
    backgroundColor: green,
    transform: [{ rotate: "4deg" }],
    boxShadow: "0 5px 15px rgba(34,65,45,0.12)",
  },
  careHeart: { fontSize: 21, color: "#E9CE91" },
  careText: { fontSize: 11, fontWeight: "600", color: "#FFFFFF" },
  eyebrow: {
    fontSize: 10,
    letterSpacing: 1.8,
    fontWeight: "600",
    color: "#61735E",
    textAlign: "center",
  },
  headline: {
    fontFamily: Platform.OS === "ios" ? "Georgia" : "serif",
    fontSize: 46,
    lineHeight: 52,
    letterSpacing: -1.9,
    color: "#264B3D",
    textAlign: "center",
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 22,
    color: "#657061",
    textAlign: "center",
  },
  auth: { gap: 18 },
  dividerRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  divider: { flex: 1, height: 1, backgroundColor: "#DBDFD3" },
  authHeading: { fontSize: 12, color: "#56624F", fontWeight: "500" },
  providers: { flexDirection: "row", gap: 22, justifyContent: "center" },
  provider: { alignItems: "center", gap: 9 },
  google: {
    width: 88,
    height: 62,
    borderRadius: 18,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#D6DCCF",
    alignItems: "center",
    justifyContent: "center",
    boxShadow: "0 3px 8px rgba(34,65,45,0.04)",
  },
  googleIcon: { width: 25, height: 25 },
  apple: {
    width: 88,
    height: 62,
    borderRadius: 18,
    backgroundColor: "#E9ECE3",
    borderWidth: 1,
    borderColor: "#E0E4D9",
    alignItems: "center",
    justifyContent: "center",
  },
  appleFallback: { fontSize: 12, color: "#80877B" },
  providerLabel: { fontSize: 11, fontWeight: "500", color: "#465341" },
  appleLabel: { fontSize: 11, color: "#727B6C" },
  note: { fontSize: 11, color: "#6F7868", textAlign: "center", lineHeight: 18 },
  error: {
    fontSize: 13,
    lineHeight: 20,
    color: "#9C3D2F",
    textAlign: "center",
  },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  privacyDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: "#8AA27A",
  },
  footerText: {
    fontSize: 10,
    color: "#697660",
    flexShrink: 1,
    textAlign: "center",
    lineHeight: 16,
  },
});
