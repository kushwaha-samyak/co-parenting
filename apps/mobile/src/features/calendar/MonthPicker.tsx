import { useContext, useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { Button } from "@/ui/Button";
import { Choice } from "@/ui/Choice";
import { ModalFrame } from "@/ui/ModalFrame";
import { SafetyActions } from "@/ui/SafetyActions";
import { SafetyContext } from "@/ui/SafetyContext";

const months = Array.from({ length: 12 }, (_, index) =>
  new Intl.DateTimeFormat("en-AU", { month: "short", timeZone: "UTC" }).format(
    new Date(Date.UTC(2026, index, 1)),
  ),
);

export function MonthPicker({
  month,
  onSelect,
  onClose,
}: {
  month: string;
  onSelect: (date: string) => void;
  onClose: () => void;
}) {
  const safety = useContext(SafetyContext);
  const [year, setYear] = useState(Number(month.slice(0, 4)));
  const [selectedMonth, setSelectedMonth] = useState(Number(month.slice(5, 7)));
  const [choosingYear, setChoosingYear] = useState(false);
  const [firstYear, setFirstYear] = useState(
    1900 + Math.floor((year - 1900) / 12) * 12,
  );
  const lastYear = Math.min(firstYear + 11, 2200);
  return (
    <ModalFrame visible onClose={onClose}>
      <View className="px-6 pt-3">
        <SafetyActions
          onHelp={() => {
            onClose();
            safety.help();
          }}
          onExit={() => {
            onClose();
            safety.exit();
          }}
        />
      </View>
      <ScrollView contentContainerStyle={{ padding: 24, gap: 24, flexGrow: 1 }}>
        <View className="gap-2">
          <Text
            accessibilityRole="header"
            className="text-3xl font-semibold text-ink"
          >
            Jump to a month
          </Text>
          <Text className="text-base leading-6 text-muted">
            Find a past date or plan ahead.
          </Text>
        </View>
        <View className="gap-5 rounded-3xl bg-white p-4">
          <Button
            label={`Choose year, ${year}`}
            variant="secondary"
            accessibilityState={{ expanded: choosingYear }}
            onPress={() => {
              setFirstYear(1900 + Math.floor((year - 1900) / 12) * 12);
              setChoosingYear(!choosingYear);
            }}
          />
          {choosingYear ? (
            <>
              <View className="flex-row flex-wrap items-center justify-between gap-2">
                <Button
                  label="Earlier years"
                  variant="text"
                  disabled={firstYear === 1900}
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
                className="text-center text-base font-semibold text-muted"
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
                  <View key={value} style={{ width: "31%", flexGrow: 1 }}>
                    <Choice
                      label={String(value)}
                      selected={year === value}
                      onPress={() => {
                        setYear(value);
                        setChoosingYear(false);
                      }}
                    />
                  </View>
                ))}
              </View>
            </>
          ) : (
            <View
              accessibilityRole="radiogroup"
              accessibilityLabel={`Month in ${year}`}
              className="flex-row flex-wrap gap-2"
            >
              {months.map((label, index) => (
                <View key={label} style={{ width: "31%", flexGrow: 1 }}>
                  <Choice
                    label={label}
                    selected={selectedMonth === index + 1}
                    onPress={() => setSelectedMonth(index + 1)}
                  />
                </View>
              ))}
            </View>
          )}
        </View>
        <Text
          accessibilityLiveRegion="polite"
          className="text-center text-xl font-semibold text-ink"
        >
          {months[selectedMonth - 1]} {year}
        </Text>
        <View className="gap-3">
          <Button
            label="Show month"
            onPress={() =>
              onSelect(`${year}-${String(selectedMonth).padStart(2, "0")}-01`)
            }
          />
          <Button label="Cancel" variant="text" onPress={onClose} />
        </View>
      </ScrollView>
    </ModalFrame>
  );
}
