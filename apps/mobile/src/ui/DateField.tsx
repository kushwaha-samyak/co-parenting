import { useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { Button } from "@/ui/Button";
import { Choice } from "@/ui/Choice";
import { PickerFrame } from "./PickerFrame";

/** Reads a YYYY-MM-DD value as "18 December 2026". */
export function dateLabel(value: string) {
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

function today() {
  const now = new Date();
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()]
    .map((part) => String(part).padStart(2, "0"))
    .join("-");
}

function limits(minimumDate?: string, maximumDate?: string) {
  if (minimumDate && maximumDate)
    return `Choose a date from ${dateLabel(minimumDate)} to ${dateLabel(maximumDate)}.`;
  if (minimumDate) return `Choose ${dateLabel(minimumDate)} or later.`;
  return maximumDate ? `Choose ${dateLabel(maximumDate)} or earlier.` : "";
}

function DatePicker({
  value,
  minimumDate,
  maximumDate,
  clearable,
  onSelect,
  onClose,
}: {
  value: string;
  minimumDate?: string;
  maximumDate?: string;
  clearable?: boolean;
  onSelect: (value: string) => void;
  onClose: () => void;
}) {
  const [selected, setSelected] = useState(value);
  const [month, setMonth] = useState(() => {
    let start = value || today();
    if (maximumDate && start > maximumDate) start = maximumDate;
    if (minimumDate && start < minimumDate) start = minimumDate;
    return start.slice(0, 7);
  });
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
  const maximumMonth = maximumDate?.slice(0, 7) ?? "2200-12";
  const outside = (date: string) =>
    (!!minimumDate && date < minimumDate) ||
    (!!maximumDate && date > maximumDate);
  const note = limits(minimumDate, maximumDate);
  const monthLabel = `${months[Number(month.slice(5, 7)) - 1]} ${year}`;
  function move(delta: number) {
    const next = new Date(`${month}-01T12:00:00Z`);
    next.setUTCMonth(next.getUTCMonth() + delta);
    setMonth(next.toISOString().slice(0, 7));
  }
  return (
    <PickerFrame title="Choose a date" onClose={onClose}>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 16 }}>
        {note ? <Text className="text-base text-muted">{note}</Text> : null}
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
            disabled={month >= maximumMonth}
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
                disabled={lastYear >= Number(maximumMonth.slice(0, 4))}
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
                    disabled={
                      value < Number(minimumMonth.slice(0, 4)) ||
                      value > Number(maximumMonth.slice(0, 4))
                    }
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
            {months.map((label, i) => {
              const option = `${year}-${String(i + 1).padStart(2, "0")}`;
              return (
                <View key={label} style={{ width: "45%", flexGrow: 1 }}>
                  <Choice
                    label={label}
                    selected={month === option}
                    disabled={option < minimumMonth || option > maximumMonth}
                    onPress={() => {
                      setMonth(option);
                      setMode("days");
                    }}
                  />
                </View>
              );
            })}
          </View>
        ) : (
          <View className="gap-2 rounded-2xl border border-line bg-white p-2">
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
                        disabled={outside(date)}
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
          {selected ? dateLabel(selected) : "No date chosen"}
        </Text>
        <Button
          label="Use date"
          disabled={!selected || outside(selected)}
          onPress={() => onSelect(selected)}
        />
        {clearable && value ? (
          <Button
            label="Clear date"
            variant="text"
            onPress={() => onSelect("")}
          />
        ) : null}
      </ScrollView>
    </PickerFrame>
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
      accessibilityLabel={dateLabel(date)}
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

/** Every date in the app is chosen here. An empty value means not chosen yet. */
export function DateField({
  label,
  value,
  minimumDate,
  maximumDate,
  clearable,
  disabled,
  onChange,
}: {
  label: string;
  value: string;
  minimumDate?: string;
  maximumDate?: string;
  clearable?: boolean;
  disabled?: boolean;
  onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        label={`${label}, ${value ? dateLabel(value) : "not chosen"}`}
        secondary
        disabled={disabled}
        onPress={() => setOpen(true)}
      />
      {open ? (
        <DatePicker
          value={value}
          minimumDate={minimumDate}
          maximumDate={maximumDate}
          clearable={clearable}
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
