import { useEffect, useState } from "react";
import { Platform, Pressable, StyleSheet, View } from "react-native";
import type { BottomTabBarButtonProps } from "expo-router/tabs";
import Animated, {
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";

export function TabButton({
  children,
  style,
  onPress,
  onLongPress,
  testID,
  ...props
}: BottomTabBarButtonProps) {
  const selected = props["aria-selected"] === true;
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [pressed, setPressed] = useState(false);
  const scale = useSharedValue(selected ? 1.035 : 1);
  useEffect(() => {
    scale.value = withSpring(
      pressed ? 1.055 : selected || hovered || focused ? 1.035 : 1,
      {
        damping: 20,
        stiffness: 260,
        reduceMotion: ReduceMotion.System,
      },
    );
  }, [selected, hovered, focused, pressed, scale]);
  const animation = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <Animated.View style={[style, styles.item, animation]}>
      <Pressable
        accessibilityRole={Platform.OS === "ios" ? "button" : "tab"}
        accessibilityLabel={
          props["aria-label"] ??
          props.accessibilityLabel ??
          props.accessibilityLargeContentTitle
        }
        accessibilityState={{ selected, disabled: props.disabled ?? false }}
        accessibilityHint={selected ? "Current screen" : "Open this screen"}
        testID={testID}
        disabled={props.disabled}
        onPress={onPress}
        onLongPress={onLongPress}
        onHoverIn={() => setHovered(true)}
        onHoverOut={() => setHovered(false)}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onPressIn={() => setPressed(true)}
        onPressOut={() => setPressed(false)}
        style={[
          styles.button,
          selected
            ? styles.selected
            : hovered || focused || pressed
              ? styles.hovered
              : undefined,
          focused && styles.focused,
        ]}
      >
        {children}
        {selected ? (
          <View pointerEvents="none" style={styles.indicator} />
        ) : null}
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  item: { marginHorizontal: 3, padding: 0, borderRadius: 20 },
  button: {
    flex: 1,
    alignSelf: "stretch",
    minHeight: 52,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 7,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: "transparent",
  },
  selected: { backgroundColor: "#DFEDE4" },
  hovered: { backgroundColor: "#EDF2EA" },
  focused: { borderColor: "#2E6B5A" },
  indicator: {
    position: "absolute",
    bottom: 2,
    height: 3,
    width: 14,
    borderRadius: 2,
    backgroundColor: "#2E6B5A",
  },
});
