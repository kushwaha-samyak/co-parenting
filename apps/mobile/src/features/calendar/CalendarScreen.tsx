import { useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  ScrollView,
  Text,
  View,
} from "react-native";
import { useQuery } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import {
  getCareMonth,
  listDocuments,
  listEvents,
  getCalendarExports,
} from "@/api/client";
import { hosted } from "@/features/auth/session";
import { useAccount } from "@/features/auth/HostedGate";
import { Screen } from "@/ui/Screen";
import { Button } from "@/ui/Button";
import { Choice } from "@/ui/Choice";
import { CareCalendar } from "./CareCalendar";
import { EventCard } from "./EventCard";
import { eventKinds } from "./EventEditor";
import { familyDate, useFamilyNow } from "./familyClock";
import { routeDate } from "./routeDate";
export function CalendarScreen() {
  const account = useAccount();
  const exports = useQuery({
    queryKey: ["calendar-exports", account?.user.id, account?.group.id],
    enabled: hosted && !!account,
    queryFn: ({ signal }) => getCalendarExports(signal),
    retry: false,
    refetchInterval: (query) =>
      query.state.data?.items.some(
        (item) => item.state === "pending" || item.state === "leased",
      )
        ? 5000
        : false,
  });
  const params = useLocalSearchParams<{ date?: string | string[] }>();
  const now = useFamilyNow();
  const library = useQuery({
    queryKey: ["documents"],
    queryFn: ({ signal }) => listDocuments("alex", signal),
  });
  const timezone = library.data?.documents.find(
    (item) => item.id === library.data?.appliedDocumentId,
  )?.rules.timezone;
  const [chosenDate, setDate] = useState<string>(),
    [filter, setFilter] = useState<string>("All");
  const selectedDate =
      chosenDate ?? routeDate(params.date, familyDate(now, timezone)),
    month = selectedDate.slice(0, 7);
  const calendar = useQuery({
    queryKey: ["care", month],
    enabled: library.isSuccess,
    queryFn: ({ signal }) => getCareMonth("alex", month, signal),
  });
  const events = useQuery({
    queryKey: ["events", month],
    queryFn: ({ signal }) => listEvents("alex", month, signal),
  });
  const failed =
    library.isError ||
    calendar.isError ||
    (!!calendar.data &&
      !!library.data &&
      calendar.data.documentId !== library.data.appliedDocumentId);
  const filtered = events.isError
    ? []
    : (events.data ?? []).filter(
        (event) => filter === "All" || event.details.kind === filter,
      );
  const selectedEvents = filtered.filter(
    (event) =>
      event.details.date <= selectedDate &&
      event.details.endDate >= selectedDate,
  );
  function move(delta: number) {
    const date = new Date(`${month}-01T12:00:00Z`);
    date.setUTCMonth(date.getUTCMonth() + delta);
    setDate(date.toISOString().slice(0, 10));
  }
  return (
    <Screen title="Calendar">
      <FlatList
        data={selectedEvents}
        keyExtractor={(event) => event.id}
        contentContainerStyle={{ padding: 20, gap: 16 }}
        ListHeaderComponent={
          <View className="gap-4">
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
              onPress={() => setDate(familyDate(new Date(), timezone))}
            />
            <View className="flex-row gap-3">
              <View className="flex-1">
                <Button
                  label="Add event"
                  disabled={!events.isSuccess || !library.isSuccess}
                  onPress={() =>
                    router.push({
                      pathname: "/event",
                      params: { date: selectedDate },
                    })
                  }
                />
              </View>
              <View className="flex-1">
                <Button
                  secondary
                  label="Care requests"
                  onPress={() =>
                    router.push({
                      pathname: "/swaps",
                      params: { date: selectedDate },
                    })
                  }
                />
              </View>
            </View>
            {!failed && (library.isPending || calendar.isPending) ? (
              <ActivityIndicator
                accessibilityLabel="Loading care calendar"
                color="#2E6B5A"
              />
            ) : null}
            {failed ? (
              <View className="gap-3">
                <Text accessibilityRole="alert">
                  Care could not be loaded. Retry to see the current applied
                  rules.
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
                onSelect={setDate}
                events={filtered}
              />
            ) : null}
            <Text
              accessibilityRole="header"
              className="text-xl font-semibold text-ink"
            >
              Shared events · {selectedDate}
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator
              contentContainerStyle={{ gap: 8 }}
            >
              {["All", ...eventKinds].map((kind) => (
                <Choice
                  key={kind}
                  label={kind === "All" ? "All events" : `${kind} events`}
                  selected={filter === kind}
                  onPress={() => setFilter(kind)}
                />
              ))}
            </ScrollView>
            {events.isPending ? (
              <Text>Loading shared events…</Text>
            ) : events.isError ? (
              <View className="gap-3">
                <Text accessibilityRole="alert">
                  Shared events could not be loaded. Care is shown separately
                  above.
                </Text>
                <Button
                  secondary
                  label="Retry shared events"
                  onPress={() => {
                    void events.refetch();
                  }}
                />
              </View>
            ) : null}
          </View>
        }
        ListEmptyComponent={
          !events.isPending && !events.isError ? (
            <Text className="leading-6 text-muted">
              No {filter === "All" ? "shared" : filter.toLowerCase()} events on
              this day.
            </Text>
          ) : null
        }
        renderItem={({ item }) => (
          <EventCard
            event={item}
            exportState={
              exports.data?.items.find((value) => value.eventId === item.id)
                ?.state
            }
          />
        )}
        ListFooterComponent={
          <View className="gap-3">
            {hosted && exports.isError ? (
              <Text>
                Calendar sync status could not be loaded. Your shared events
                remain saved in the app.
              </Text>
            ) : null}
            <Button
              secondary
              label="Calendar connections and reminders"
              onPress={() => router.push("/calendar-connections")}
            />
            <Button
              secondary
              label="Review parenting documents"
              onPress={() => router.push("/documents")}
            />
          </View>
        }
      />
    </Screen>
  );
}
