import { Platform, useWindowDimensions } from "react-native";
import { SymbolView, type SymbolViewProps } from "expo-symbols";

/** Keeps symbols inside their box: Android draws them as text, which grows with the system text size. */
export function Icon({
  name,
  size,
  color,
}: {
  name: SymbolViewProps["name"];
  size: number;
  color: SymbolViewProps["tintColor"];
}) {
  const { fontScale } = useWindowDimensions();
  return (
    <SymbolView
      name={name}
      size={Platform.OS === "android" ? size / fontScale : size}
      tintColor={color}
      style={{
        width: size,
        height: size,
        alignItems: "center",
        justifyContent: "center",
      }}
    />
  );
}
