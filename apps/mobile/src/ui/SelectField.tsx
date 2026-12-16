import { useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { FormField } from "./FormField";
import { Icon } from "./Icon";
import { useTheme } from "./theme";

const maxShown = 250;
const plain = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

/** A drop-down for choosing exactly one option, opened in place. */
export function SelectField<Value extends string>({
  label,
  value,
  options,
  onChange,
  placeholder = "Choose an option",
  searchable = false,
  alwaysShow,
}: {
  label: string;
  value: Value | "";
  options: readonly Value[];
  onChange: (value: Value) => void;
  placeholder?: string;
  /** Adds a search box for long lists. */
  searchable?: boolean;
  /** An extra last option that searching never hides. */
  alwaysShow?: Value;
}) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const wanted = plain(search.trim());
  const matches = open
    ? options.filter((option) => plain(option).includes(wanted))
    : [];
  const shown = matches.slice(0, maxShown);
  if (alwaysShow) shown.push(alwaysShow);
  return (
    <View className="gap-2">
      <Text className="font-semibold text-ink">{label}</Text>
      <View className="overflow-hidden rounded-2xl border border-gray-300 bg-white">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={label}
          accessibilityValue={{ text: value || placeholder }}
          accessibilityState={{ expanded: open }}
          onPress={() => {
            setSearch("");
            setOpen(!open);
          }}
          className="min-h-12 flex-row items-center justify-between gap-3 px-4 py-3"
          style={({ pressed }) => ({ opacity: pressed ? 0.65 : 1 })}
        >
          <Text
            className={`flex-1 text-base ${value ? "text-ink" : "text-muted"}`}
          >
            {value || placeholder}
          </Text>
          <Icon
            name={
              open
                ? {
                    ios: "chevron.up",
                    android: "expand_less",
                    web: "expand_less",
                  }
                : {
                    ios: "chevron.down",
                    android: "expand_more",
                    web: "expand_more",
                  }
            }
            size={20}
            color={colors.forest}
          />
        </Pressable>
        {open ? (
          <ScrollView
            accessibilityRole="radiogroup"
            accessibilityLabel={label}
            keyboardShouldPersistTaps="handled"
            nestedScrollEnabled
            className={searchable ? "max-h-96" : ""}
          >
            {searchable ? (
              <View className="border-t border-gray-200 p-3">
                <FormField
                  label={`Search ${label.toLowerCase()}`}
                  value={search}
                  onChangeText={setSearch}
                />
              </View>
            ) : null}
            {matches.length ? null : (
              <Text className="p-4 text-base text-muted">No matches.</Text>
            )}
            {matches.length > maxShown ? (
              <Text className="p-4 text-base text-muted">
                Showing the first {maxShown}. Search to find others.
              </Text>
            ) : null}
            {shown.map((option) => (
              <Pressable
                key={option}
                accessibilityRole="radio"
                accessibilityLabel={option}
                accessibilityState={{ checked: option === value }}
                onPress={() => {
                  setOpen(false);
                  if (option !== value) onChange(option);
                }}
                className="min-h-12 flex-row items-center justify-between gap-3 border-t border-gray-200 px-4 py-3"
                style={({ pressed }) => ({ opacity: pressed ? 0.65 : 1 })}
              >
                <Text
                  className={`flex-1 text-base ${option === value ? "font-semibold text-forest" : "text-ink"}`}
                >
                  {option}
                </Text>
                {option === value ? (
                  <Text className="text-base text-forest">✓</Text>
                ) : null}
              </Pressable>
            ))}
          </ScrollView>
        ) : null}
      </View>
    </View>
  );
}
