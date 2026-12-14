import { useState } from "react";
import { FlatList, Modal, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import type { components } from "@/api/openapi.gen";
import { ActionRow } from "@/ui/ActionRow";
import { Button } from "@/ui/Button";
import { Choice } from "@/ui/Choice";
import { FormField } from "@/ui/FormField";
import { Checkbox } from "@/ui/Checkbox";

type Schemas = components["schemas"];
export function LocationField({
  label,
  value,
  onChange,
  catalogue,
  disabled,
}: {
  label: string;
  value: Schemas["GovernanceLocation"];
  onChange: (value: Schemas["GovernanceLocation"]) => void;
  catalogue: Schemas["LocationCatalogue"];
  disabled: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const country = catalogue.countries.find((c) => c.code === value.countryCode);
  return (
    <View className="gap-4">
      <Text className="font-semibold text-ink">{label} country (required)</Text>
      <ActionRow
        label={country?.name ?? "Choose a country"}
        accessibilityLabel={`${label} country`}
        disabled={disabled}
        onPress={() => {
          setSearch("");
          setOpen(true);
        }}
      />
      {value.countryCode === "AU" ? (
        <View
          className="gap-2"
          accessibilityRole="radiogroup"
          accessibilityLabel={`${label} state or territory (required)`}
        >
          <Text className="font-semibold text-ink">
            State or territory (required)
          </Text>
          <View className="flex-row flex-wrap gap-2">
          {catalogue.australianSubdivisions.map((state) => (
            <Choice
              key={state.code}
              label={state.name}
              selected={value.subdivision === state.code}
              disabled={disabled}
              onPress={() => onChange({ ...value, subdivision: state.code })}
            />
          ))}
          </View>
        </View>
      ) : value.countryCode ? (
        <>
          <FormField
            label={`${label} state or region (required)`}
            hint="Enter the usual state/region. Foreign regions are self-declared, not legally verified."
            value={
              value.subdivision === "not_applicable" ? "" : value.subdivision
            }
            editable={!disabled && value.subdivision !== "not_applicable"}
            maxLength={80}
            onChangeText={(subdivision) => onChange({ ...value, subdivision })}
          />
          <Checkbox
            label="This country has no applicable state or region"
            checked={value.subdivision === "not_applicable"}
            disabled={disabled}
            onChange={(checked) =>
              onChange({
                ...value,
                subdivision: checked ? "not_applicable" : "",
              })
            }
          />
        </>
      ) : null}
      <Modal
        visible={open}
        animationType="slide"
        onRequestClose={() => setOpen(false)}
      >
        <SafeAreaView
          className="flex-1 gap-4 bg-paper p-5"
          accessibilityViewIsModal
        >
          <Text
            accessibilityRole="header"
            className="text-2xl font-semibold text-ink"
          >
            Choose {label.toLowerCase()} country
          </Text>
          <FormField
            label="Search countries"
            value={search}
            onChangeText={setSearch}
            autoCapitalize="none"
          />
          <FlatList
            keyboardShouldPersistTaps="handled"
            data={catalogue.countries.filter(
              (c) =>
                c.name.toLowerCase().includes(search.toLowerCase()) ||
                c.code.toLowerCase() === search.toLowerCase(),
            )}
            keyExtractor={(item) => item.code}
            ListEmptyComponent={<Text>No matching country.</Text>}
            renderItem={({ item }) => (
              <View className="py-1">
                <Choice
                  label={item.name}
                  selected={item.code === value.countryCode}
                  onPress={() => {
                    onChange({ countryCode: item.code, subdivision: "" });
                    setOpen(false);
                  }}
                />
              </View>
            )}
          />
          <Button
            secondary
            label="Close country list"
            onPress={() => setOpen(false)}
          />
        </SafeAreaView>
      </Modal>
    </View>
  );
}
