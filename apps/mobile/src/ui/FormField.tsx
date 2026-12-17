import { useState } from "react";
import { Text, TextInput, View, type TextInputProps } from "react-native";

type Props = TextInputProps & { label: string; hint?: string };
export function FormField({ label, hint, onFocus, onBlur, ...props }: Props) {
  const [focused, setFocused] = useState(false);
  return (
    <View className="gap-2">
      <Text className="text-sm font-medium text-ink">{label}</Text>
      {hint ? (
        <Text className="text-sm leading-5 text-muted">{hint}</Text>
      ) : null}
      <TextInput
        testID={`input-${label}`}
        accessibilityLabel={label}
        autoCorrect={false}
        className={`min-h-12 rounded-xl border bg-white px-3 py-3 text-base text-ink ${focused ? "border-2 border-ink" : "border-gray-300"} ${props.multiline ? "min-h-28" : ""}`}
        onFocus={(event) => {
          setFocused(true);
          onFocus?.(event);
        }}
        onBlur={(event) => {
          setFocused(false);
          onBlur?.(event);
        }}
        textAlignVertical={props.multiline ? "top" : "center"}
        {...props}
      />
    </View>
  );
}
