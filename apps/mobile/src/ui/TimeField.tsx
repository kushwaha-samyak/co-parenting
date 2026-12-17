import { useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { Button } from "@/ui/Button";
import { Choice } from "@/ui/Choice";
import { PickerFrame } from "./PickerFrame";

function clock(minutes: number) {
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

function HoursMinutesPicker({
  value,
  minimum,
  maximum,
  title,
  note,
  confirmLabel,
  onSelect,
  onClose,
}: {
  value: number;
  minimum: number;
  maximum: number;
  title: string;
  note: string;
  confirmLabel: string;
  onSelect: (value: number) => void;
  onClose: () => void;
}) {
  const [hours, setHours] = useState(Math.floor(value / 60));
  const [minutes, setMinutes] = useState(value % 60);
  const total = hours * 60 + minutes;
  const valid = total >= minimum && total <= maximum;
  return (
    <PickerFrame title={title} onClose={onClose}>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 16 }}>
        <Text
          accessibilityLiveRegion="polite"
          className="text-center text-3xl font-semibold text-ink"
        >
          {clock(total)}
        </Text>
        <Text className="text-base leading-6 text-muted">
          {note}
        </Text>
        <Text
          accessibilityRole="header"
          className="text-lg font-semibold text-ink"
        >
          Hours
        </Text>
        <View
          accessibilityRole="radiogroup"
          accessibilityLabel="Hours"
          className="flex-row flex-wrap gap-2"
        >
          {Array.from({ length: Math.floor(maximum / 60) + 1 }, (_, n) => (
            <View key={n} style={{ width: "20%", flexGrow: 1 }}>
              <Choice
                label={String(n).padStart(2, "0")}
                accessibilityLabel={`Hour ${n}`}
                selected={hours === n}
                onPress={() => {
                  setHours(n);
                  if (n * 60 + minutes > maximum) setMinutes(0);
                }}
              />
            </View>
          ))}
        </View>
        <Text
          accessibilityRole="header"
          className="text-lg font-semibold text-ink"
        >
          Minutes
        </Text>
        <View
          accessibilityRole="radiogroup"
          accessibilityLabel="Minutes"
          className="flex-row flex-wrap gap-2"
        >
          {Array.from({ length: 60 }, (_, n) => (
            <View key={n} style={{ width: "20%", flexGrow: 1 }}>
              <Choice
                label={String(n).padStart(2, "0")}
                accessibilityLabel={`Minute ${n}`}
                selected={minutes === n}
                disabled={hours * 60 + n > maximum}
                onPress={() => setMinutes(n)}
              />
            </View>
          ))}
        </View>
        {!valid ? (
          <Text accessibilityRole="alert" className="text-base text-red-800">
            Choose a duration from 1 minute to 24 hours.
          </Text>
        ) : null}
        <Button
          label={confirmLabel}
          disabled={!valid}
          onPress={() => onSelect(total)}
        />
      </ScrollView>
    </PickerFrame>
  );
}

/** An empty value means not chosen yet; the clock then opens at 09:00. */
export function TimeField({
  label,
  zone,
  value,
  disabled,
  onChange,
}: {
  label: string;
  /** Where the time applies, for example "UTC". */
  zone: string;
  value: string;
  disabled?: boolean;
  onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [hours, minutes] = (value || "09:00").split(":").map(Number);
  return (
    <>
      <Button
        label={`${label}, ${value || "not chosen"}`}
        secondary
        disabled={disabled}
        onPress={() => setOpen(true)}
      />
      {open ? (
        <HoursMinutesPicker
          value={hours * 60 + minutes}
          minimum={0}
          maximum={1439}
          title="Choose a time"
          note={`24-hour time in ${zone}.`}
          confirmLabel="Use time"
          onClose={() => setOpen(false)}
          onSelect={(value) => {
            onChange(clock(value));
            setOpen(false);
          }}
        />
      ) : null}
    </>
  );
}

export function DurationField({
  value,
  onChange,
}: {
  value: number;
  onChange: (value: number) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Text
        accessibilityRole="header"
        className="text-lg font-semibold text-ink"
      >
        Duration
      </Text>
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel="Duration presets"
        className="flex-row flex-wrap gap-2"
      >
        {[15, 30, 45, 60, 90, 120].map((minutes) => (
          <Choice
            key={minutes}
            label={`${minutes} minutes`}
            selected={value === minutes}
            onPress={() => onChange(minutes)}
          />
        ))}
      </View>
      <Button
        label={`Event duration, ${value} minutes`}
        secondary
        onPress={() => setOpen(true)}
      />
      {open ? (
        <HoursMinutesPicker
          value={value}
          minimum={1}
          maximum={1440}
          title="Choose duration"
          note="Elapsed duration in hours and minutes, including any daylight-saving change."
          confirmLabel="Use duration"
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
