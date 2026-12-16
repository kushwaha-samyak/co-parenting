import { useState } from "react";
import { FlatList, Keyboard, Text, View } from "react-native";
import { Button } from "@/ui/Button";
import { Choice } from "@/ui/Choice";
import { FormField } from "@/ui/FormField";
import { EventPickerFrame } from "./EventPickerFrame";
import { eventTimezones } from "./eventTimezones";

function TimezonePicker({
  value,
  onSelect,
  onClose,
}: {
  value: string;
  onSelect: (value: string) => void;
  onClose: () => void;
}) {
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState(value);
  const zones = [...new Set([value, ...eventTimezones])].filter((zone) =>
    zone
      .replaceAll("_", " ")
      .toLowerCase()
      .includes(search.trim().replaceAll("_", " ").toLowerCase()),
  );
  return (
    <EventPickerFrame title="Choose event timezone" onClose={onClose}>
      <View className="gap-3 p-5">
        <Text className="text-base leading-6 text-muted">
          Starts in the applied plan timezone. Times stay local to the zone you
          choose.
        </Text>
        <FormField
          label="Search timezones"
          value={search}
          onChangeText={setSearch}
          autoCapitalize="none"
          maxLength={80}
        />
        <Button label="Done editing" variant="text" onPress={Keyboard.dismiss} />
        <Text className="text-base font-semibold text-ink">
          Selected: {selected}
        </Text>
      </View>
      <FlatList
        data={zones}
        keyExtractor={(zone) => zone}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingHorizontal: 20, gap: 8 }}
        renderItem={({ item }) => (
          <Choice
            label={item.replaceAll("_", " ")}
            accessibilityLabel={item}
            selected={selected === item}
            onPress={() => setSelected(item)}
          />
        )}
        ListEmptyComponent={
          <Text
            accessibilityLiveRegion="polite"
            className="text-base text-muted"
          >
            No matching timezones. Try a city or region.
          </Text>
        }
      />
      <View className="px-5 pt-3">
        <Button label="Use timezone" onPress={() => onSelect(selected)} />
      </View>
    </EventPickerFrame>
  );
}

export function EventTimezoneField({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        label={`Event timezone, ${value}`}
        secondary
        onPress={() => setOpen(true)}
      />
      {open ? (
        <TimezonePicker
          value={value}
          onClose={() => setOpen(false)}
          onSelect={(value) => {
            onChange(value);
            setOpen(false);
          }}
        />
      ) : null}
    </>
  );
}
