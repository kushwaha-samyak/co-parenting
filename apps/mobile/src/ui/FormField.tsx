import { Text, TextInput, View, type TextInputProps } from "react-native";

type Props = TextInputProps & { label: string; hint?: string };
export function FormField({ label, hint, ...props }: Props) {
  return (
    <View className="gap-2">
      <Text className="font-semibold text-ink">{label}</Text>
      {hint ? (
        <Text className="text-sm leading-5 text-muted">{hint}</Text>
      ) : null}
      <TextInput
        testID={`input-${label}`}
        accessibilityLabel={label}
        autoCorrect={false}
        className={`min-h-12 rounded-xl border border-gray-300 bg-white px-3 py-3 text-base text-ink ${props.multiline ? "min-h-28" : ""}`}
        textAlignVertical={props.multiline ? "top" : "center"}
        {...props}
      />
    </View>
  );
}
