import { useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { Button } from "@/ui/Button";
import { Choice } from "@/ui/Choice";
import { EventPickerFrame } from "./EventPickerFrame";

export function eventDateLabel(value: string) {
  return new Intl.DateTimeFormat("en-AU", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${value}T12:00:00Z`));
}

const months = Array.from({ length: 12 }, (_, index) =>
  new Intl.DateTimeFormat("en-AU", { month: "long", timeZone: "UTC" }).format(
    new Date(Date.UTC(2026, index, 1)),
  ),
);

function DatePicker({
  value,
  minimumDate,
  onSelect,
  onClose,
}: {
  value: string;
  minimumDate?: string;
  onSelect: (value: string) => void;
  onClose: () => void;
}) {
  const [selected, setSelected] = useState(value);
  const [month, setMonth] = useState(value.slice(0, 7));
  const [mode, setMode] = useState<"days" | "months" | "years">("days");
  const year = Number(month.slice(0, 4));
  const [firstYear, setFirstYear] = useState(
    1900 + Math.floor((year - 1900) / 12) * 12,
  );
  const lastYear = Math.min(firstYear + 11, 2200);
  const offset = (new Date(`${month}-01T12:00:00Z`).getUTCDay() + 6) % 7;
  const count = new Date(
    Date.UTC(year, Number(month.slice(5, 7)), 0),
  ).getUTCDate();
  const minimumMonth = minimumDate?.slice(0, 7) ?? "1900-01";
  const monthLabel = `${months[Number(month.slice(5, 7)) - 1]} ${year}`;
  function move(delta: number) {
    const next = new Date(`${month}-01T12:00:00Z`);
    next.setUTCMonth(next.getUTCMonth() + delta);
    setMonth(next.toISOString().slice(0, 7));
  }
  return (
    <EventPickerFrame title="Choose a date" onClose={onClose}>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 16 }}>
        {minimumDate ? (
          <Text className="text-base text-muted">
            Return on or after {eventDateLabel(minimumDate)}.
          </Text>
        ) : null}
        <View className="flex-row flex-wrap items-center gap-2">
          <Button
            label="Previous month"
            variant="text"
            disabled={month <= minimumMonth}
            onPress={() => move(-1)}
          />
          <Button
            label="Next month"
            variant="text"
            disabled={month === "2200-12"}
            onPress={() => move(1)}
          />
        </View>
        <Button
          label={`Choose month and year, ${monthLabel}`}
          secondary
          onPress={() => setMode(mode === "days" ? "months" : "days")}
        />
        {mode !== "days" ? (
          <Button
            label={`Choose year, ${year}`}
            secondary
            onPress={() => {
              setFirstYear(1900 + Math.floor((year - 1900) / 12) * 12);
              setMode(mode === "years" ? "months" : "years");
            }}
          />
        ) : null}
        {mode === "years" ? (
          <>
            <View className="flex-row flex-wrap justify-between gap-2">
              <Button
                label="Earlier years"
                variant="text"
                disabled={firstYear <= Number(minimumMonth.slice(0, 4))}
                onPress={() => setFirstYear(firstYear - 12)}
              />
              <Button
                label="Later years"
                variant="text"
                disabled={lastYear === 2200}
                onPress={() => setFirstYear(firstYear + 12)}
              />
            </View>
            <Text
              accessibilityRole="header"
              className="text-center text-base font-semibold text-ink"
            >
              {firstYear}–{lastYear}
            </Text>
            <View
              accessibilityRole="radiogroup"
              accessibilityLabel="Year"
              className="flex-row flex-wrap gap-2"
            >
              {Array.from(
                { length: lastYear - firstYear + 1 },
                (_, i) => firstYear + i,
              ).map((value) => (
                <View key={value} style={{ width: "30%", flexGrow: 1 }}>
                  <Choice
                    label={String(value)}
                    selected={value === year}
                    disabled={value < Number(minimumMonth.slice(0, 4))}
                    onPress={() => {
                      setMonth(`${value}-${month.slice(5, 7)}`);
                      setMode("months");
                    }}
                  />
                </View>
              ))}
            </View>
          </>
        ) : mode === "months" ? (
          <View
            accessibilityRole="radiogroup"
            accessibilityLabel="Month"
            className="flex-row flex-wrap gap-2"
          >
            {months.map((label, i) => (
              <View key={label} style={{ width: "45%", flexGrow: 1 }}>
                <Choice
                  label={label}
                  selected={Number(month.slice(5, 7)) === i + 1}
                  disabled={
                    `${year}-${String(i + 1).padStart(2, "0")}` < minimumMonth
                  }
                  onPress={() => {
                    setMonth(`${year}-${String(i + 1).padStart(2, "0")}`);
                    setMode("days");
                  }}
                />
              </View>
            ))}
          </View>
        ) : (
          <View className="gap-2 rounded-3xl bg-white p-2">
            <View className="flex-row">
              {["M", "T", "W", "T", "F", "S", "S"].map((day, i) => (
                <Text
                  key={i}
                  className="flex-1 py-2 text-center text-sm text-muted"
                >
                  {day}
                </Text>
              ))}
            </View>
            {Array.from(
              { length: Math.ceil((offset + count) / 7) },
              (_, week) => (
                <View key={week} className="flex-row gap-1">
                  {Array.from({ length: 7 }, (_, weekday) => {
                    const day = week * 7 + weekday - offset + 1;
                    if (day < 1 || day > count)
                      return <View key={weekday} className="flex-1" />;
                    const date = `${month}-${String(day).padStart(2, "0")}`;
                    return (
                      <Day
                        key={weekday}
                        label={String(day)}
                        date={date}
                        selected={selected === date}
                        disabled={!!minimumDate && date < minimumDate}
                        onPress={() => setSelected(date)}
                      />
                    );
                  })}
                </View>
              ),
            )}
          </View>
        )}
        <Text
          accessibilityLiveRegion="polite"
          className="text-center text-lg font-semibold text-ink"
        >
          {eventDateLabel(selected)}
        </Text>
        <Button label="Use date" onPress={() => onSelect(selected)} />
      </ScrollView>
    </EventPickerFrame>
  );
}

function Day({
  label,
  date,
  selected,
  disabled,
  onPress,
}: {
  label: string;
  date: string;
  selected: boolean;
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={eventDateLabel(date)}
      accessibilityState={{ checked: selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      className={`min-h-12 flex-1 items-center justify-center rounded-xl py-3 ${selected ? "bg-forest" : "bg-paper"}`}
      style={({ pressed }) => ({ opacity: disabled ? 0.3 : pressed ? 0.6 : 1 })}
    >
      <Text
        className={`text-base font-semibold ${selected ? "text-white" : "text-ink"}`}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function EventDateField({
  label,
  value,
  minimumDate,
  onChange,
}: {
  label: string;
  value: string;
  minimumDate?: string;
  onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        label={`${label}, ${eventDateLabel(value)}`}
        secondary
        onPress={() => setOpen(true)}
      />
      {open ? (
        <DatePicker
          value={value}
          minimumDate={minimumDate}
          onClose={() => setOpen(false)}
          onSelect={(date) => {
            onChange(date);
            setOpen(false);
          }}
        />
      ) : null}
    </>
  );
}
