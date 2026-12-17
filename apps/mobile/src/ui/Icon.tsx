import { Platform, useWindowDimensions } from "react-native";
import { SymbolView, type SymbolViewProps } from "expo-symbols";

/** Keeps symbols inside their box: Android draws them as text, which grows with the system text size. */
export function Icon({
  name,
  size,
  color,
  weight,
}: {
  name: SymbolViewProps["name"];
  size: number;
  color: SymbolViewProps["tintColor"];
  /** iOS only; Android symbols use their own weight. */
  weight?: SymbolViewProps["weight"];
}) {
  const { fontScale } = useWindowDimensions();
  return (
    <SymbolView
      name={name}
      size={Platform.OS === "android" ? size / fontScale : size}
      tintColor={color}
      weight={Platform.OS === "ios" ? weight : undefined}
      style={{
        width: size,
        height: size,
        alignItems: "center",
        justifyContent: "center",
      }}
    />
  );
}
