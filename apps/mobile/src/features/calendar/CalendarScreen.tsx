import { useState } from "react";
import { ActivityIndicator, ScrollView, Text, View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { getCareMonth, listDocuments } from "@/api/client";
import { Screen } from "@/ui/Screen";
import { Button } from "@/ui/Button";
import { CareCalendar } from "./CareCalendar";
import { familyDate, useFamilyNow } from "./familyClock";
export function CalendarScreen() {
  const now = useFamilyNow();
  const library = useQuery({
    queryKey: ["documents"],
    queryFn: ({ signal }) => listDocuments("alex", signal),
  });
  const timezone = library.data?.documents.find(
    (item) => item.id === library.data?.appliedDocumentId,
  )?.rules.timezone;
  const [chosenDate, setSelectedDate] = useState<string>();
  const selectedDate = chosenDate ?? familyDate(now, timezone);
  const month = selectedDate.slice(0, 7);
  const calendar = useQuery({
    queryKey: ["care", month],
    enabled: library.isSuccess,
    queryFn: ({ signal }) => getCareMonth("alex", month, signal),
  });
  const failed =
    library.isError ||
    calendar.isError ||
    (!!calendar.data &&
      !!library.data &&
      calendar.data.documentId !== library.data.appliedDocumentId);
  function move(delta: number) {
    const date = new Date(`${month}-01T12:00:00Z`);
    date.setUTCMonth(date.getUTCMonth() + delta);
    setSelectedDate(date.toISOString().slice(0, 10));
  }
  return (
    <Screen title="Calendar">
      <ScrollView contentContainerStyle={{ padding: 20, gap: 16 }}>
        <Text
          accessibilityRole="header"
          className="text-2xl font-semibold text-ink"
        >
          {new Intl.DateTimeFormat("en-AU", {
            month: "long",
            year: "numeric",
            timeZone: "UTC",
          }).format(new Date(`${month}-01T12:00:00Z`))}
        </Text>
        <View className="flex-row gap-3">
          <View className="flex-1">
            <Button
              secondary
              label="Previous month"
              disabled={month === "1900-01"}
              onPress={() => move(-1)}
            />
          </View>
          <View className="flex-1">
            <Button
              secondary
              label="Next month"
              disabled={month === "2200-12"}
              onPress={() => move(1)}
            />
          </View>
        </View>
        <Button
          secondary
          label="Go to today"
          onPress={() => setSelectedDate(familyDate(new Date(), timezone))}
        />
        {!failed && (library.isPending || calendar.isPending) ? (
          <ActivityIndicator
            accessibilityLabel="Loading care calendar"
            color="#2E6B5A"
          />
        ) : null}
        {failed ? (
          <View className="gap-3">
            <Text accessibilityRole="alert">
              Care could not be loaded. Retry to see the current applied rules.
            </Text>
            <Button
              label="Retry care calendar"
              onPress={() => {
                void library.refetch();
                void calendar.refetch();
              }}
            />
          </View>
        ) : calendar.data ? (
          <CareCalendar
            month={calendar.data}
            selectedDate={selectedDate}
            onSelect={setSelectedDate}
          />
        ) : null}
        <Button
          secondary
          label="Review parenting documents"
          onPress={() => router.push("/documents")}
        />
        <Text className="text-sm leading-5 text-muted">
          Ordinary events and care swap requests are still in development.
        </Text>
      </ScrollView>
    </Screen>
  );
}
