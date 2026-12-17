import { useTheme } from "@/ui/theme";
import { useState } from "react";
import {
  FlatList,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import {
  getCareMonth,
  listDocuments,
  listEvents,
  decideEventInvitation,
} from "@/api/client";
import { hosted } from "@/features/auth/session";
import { useAccount } from "@/features/auth/HostedGate";
import { Screen } from "@/ui/Screen";
import { Icon } from "@/ui/Icon";
import { Button } from "@/ui/Button";
import { Choice } from "@/ui/Choice";
import { CareCalendar } from "./CareCalendar";
import { EventInvitationCard } from "./EventInvitationCard";
import { useCalendarExports } from "./useCalendarExports";
import { useEventInvitations } from "./useEventInvitations";
import { EventCard } from "./EventCard";
import { eventKinds } from "./EventEditor";
import { familyDate, useFamilyNow } from "./familyClock";
import { routeDate } from "./routeDate";
import { useCareParentLabels } from "./useCareParentLabels";
import { MonthPicker } from "./MonthPicker";
export function CalendarScreen() {
  const { colors } = useTheme();
  const account = useAccount();
  const { invitations, onResponded } = useEventInvitations();
  const invitationCount = invitations.data?.filter(
    (item) => item.invitation?.state === "pending",
  ).length;
  const parentLabels = useCareParentLabels();
  const exports = useCalendarExports();
  const params = useLocalSearchParams<{
    date?: string | string[];
    opened?: string;
  }>();
  const request = `${params.date ?? ""}:${params.opened ?? ""}`;
  const now = useFamilyNow();
  const library = useQuery({
    queryKey: ["documents"],
    queryFn: ({ signal }) => listDocuments("alex", signal),
  });
  const timezone = library.data?.documents.find(
    (item) => item.id === library.data?.appliedDocumentId,
  )?.rules.timezone;
  const [chosen, setChosen] = useState<{ request: string; date: string }>(),
    [filter, setFilter] = useState<string>("All");
  const [pickingMonth, setPickingMonth] = useState(false);
  const setDate = (date: string) => setChosen({ request, date });
  const selectedDate =
      (chosen?.request === request ? chosen.date : undefined) ??
      routeDate(params.date, familyDate(now, timezone)),
    month = selectedDate.slice(0, 7);
  const monthLabel = new Intl.DateTimeFormat("en-AU", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${month}-01T12:00:00Z`));
  const calendar = useQuery({
    queryKey: ["care", month],
    enabled: library.isSuccess,
    placeholderData: keepPreviousData,
    queryFn: ({ signal }) => getCareMonth("alex", month, signal),
  });
  const events = useQuery({
    queryKey: ["events", month],
    placeholderData: keepPreviousData,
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
  function openEvent(id: string) {
    router.push({
      pathname: "/event-details",
      params: { id, date: selectedDate },
    });
  }
  return (
    <Screen title="Calendar">
      {pickingMonth ? (
        <MonthPicker
          key={month}
          month={month}
          onClose={() => setPickingMonth(false)}
          onSelect={(date) => {
            setDate(date);
            setPickingMonth(false);
          }}
        />
      ) : null}
      <FlatList
        data={selectedEvents}
        keyExtractor={(event) => event.id}
        contentContainerStyle={{ padding: 20, gap: 16 }}
        ListHeaderComponent={
          <View className="gap-4">
            <View className="flex-row items-center gap-1">
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Previous month"
                accessibilityState={{ disabled: month === "1900-01" }}
                disabled={month === "1900-01"}
                onPress={() => move(-1)}
                className="h-11 w-11 items-center justify-center rounded-full bg-white"
                style={({ pressed }) => ({
                  opacity: month === "1900-01" ? 0.4 : pressed ? 0.6 : 1,
                })}
              >
                <Icon
                  name={{
                    ios: "chevron.left",
                    android: "chevron_left",
                    web: "chevron_left",
                  }}
                  size={22}
                  color={colors.forest}
                />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Choose month and year, ${monthLabel}`}
                accessibilityHint="Opens the month and year picker"
                accessibilityState={{ expanded: pickingMonth }}
                onPress={() => setPickingMonth(true)}
                className="min-h-11 flex-1 flex-row items-center justify-center gap-1 rounded-2xl px-2 py-2"
                style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
              >
                <Text className="shrink text-center text-lg font-semibold text-ink">
                  {monthLabel}
                </Text>
                <Icon
                  name={{
                    ios: "chevron.down",
                    android: "expand_more",
                    web: "expand_more",
                  }}
                  size={18}
                  color={colors.forest}
                />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Next month"
                accessibilityState={{ disabled: month === "2200-12" }}
                disabled={month === "2200-12"}
                onPress={() => move(1)}
                className="h-11 w-11 items-center justify-center rounded-full bg-white"
                style={({ pressed }) => ({
                  opacity: month === "2200-12" ? 0.4 : pressed ? 0.6 : 1,
                })}
              >
                <Icon
                  name={{
                    ios: "chevron.right",
                    android: "chevron_right",
                    web: "chevron_right",
                  }}
                  size={22}
                  color={colors.forest}
                />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Go to today"
                onPress={() => setDate(familyDate(new Date(), timezone))}
                className="min-h-11 items-center justify-center px-2"
                style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
              >
                <Text className="text-sm font-semibold text-forest">Today</Text>
              </Pressable>
            </View>
            <View className="flex-row items-center gap-3">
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
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Care requests"
                onPress={() =>
                  router.push({
                    pathname: "/swaps",
                    params: { date: selectedDate },
                  })
                }
                className="min-h-12 items-center justify-center gap-1 px-1"
                style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
              >
                <Icon
                  name={{
                    ios: "arrow.left.arrow.right",
                    android: "swap_horiz",
                    web: "swap_horiz",
                  }}
                  size={20}
                  color={colors.forest}
                />
                <Text className="text-xs font-semibold text-forest">
                  Care requests
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Calendar settings"
                onPress={() => router.push("/calendar-connections")}
                className="min-h-12 items-center justify-center gap-1 px-1"
                style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
              >
                <Icon
                  name={{
                    ios: "gearshape",
                    android: "settings",
                    web: "settings",
                  }}
                  size={20}
                  color={colors.forest}
                />
                <Text className="text-xs font-semibold text-forest">
                  Settings
                </Text>
              </Pressable>
            </View>
            {!failed && (library.isPending || calendar.isPending) ? (
              <View
                accessible
                accessibilityLabel="Loading care calendar"
                accessibilityRole="progressbar"
                className="h-[390px] rounded-2xl bg-forest-soft opacity-60"
              />
            ) : null}
            {failed ? (
              <View className="gap-3">
                <Text accessibilityRole="alert">
                  Care could not be loaded. Retry to see the current applied
                  rules.
                </Text>
                <Button
                  variant="text"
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
                parentLabels={parentLabels}
              />
            ) : null}
            {hosted && account ? (
              <Button
                secondary
                label={
                  invitationCount
                    ? `Invitations (${invitationCount})`
                    : "Invitations"
                }
                onPress={() => router.push("/event-invitations")}
              />
            ) : null}
            <Text
              accessibilityRole="header"
              className="text-xl font-semibold text-ink"
            >
              Events · {selectedDate}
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
              <View
                accessible
                accessibilityLabel="Loading shared events"
                accessibilityRole="progressbar"
                className="h-40 rounded-2xl bg-forest-soft opacity-60"
              />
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
        renderItem={({ item }) =>
          item.invitation &&
          item.details.invitedParentId === account?.user.id ? (
            <EventInvitationCard
              event={item}
              parentLabels={parentLabels}
              exportState={exports.stateOf(item.id)}
              onOpen={() => openEvent(item.id)}
              decide={(input, key) =>
                decideEventInvitation("alex", item.id, input, key)
              }
              onResponded={onResponded}
            />
          ) : (
            <EventCard
              event={item}
              parentLabels={parentLabels}
              exportState={exports.stateOf(item.id)}
              onOpen={() => openEvent(item.id)}
            />
          )
        }
        ListFooterComponent={
          <View className="gap-3">
            {hosted && exports.failed ? (
              <Text>
                Calendar sync status could not be loaded. Your shared events
                remain saved in the app.
              </Text>
            ) : null}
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
