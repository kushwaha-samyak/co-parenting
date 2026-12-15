import { useTheme } from "@/ui/theme";
import { useCallback, useEffect, useRef, type ReactNode } from "react";
import { RefreshControl, ScrollView, Text, View } from "react-native";
import { useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { router, useFocusEffect } from "expo-router";
import { Icon } from "@/ui/Icon";
import {
  getCareMonth,
  listDocuments,
  listEvents,
  listGroupMembers,
  listInvitations,
  listMessages,
  listSwaps,
  type LocalParent,
} from "@/api/client";
import { useAccount, useSignedInParent } from "@/features/auth/HostedGate";
import { connection } from "@/features/auth/runtime";
import { familyDate, useFamilyNow } from "@/features/calendar/familyClock";
import { usePersonLabel } from "@/features/groups/usePersonLabel";
import {
  newestFirst,
  receivedSince,
  useReadMarker,
} from "@/features/messages/readMarker";
import { Screen } from "@/ui/Screen";
import { Button } from "@/ui/Button";
import { AttentionRow } from "./AttentionRow";
import { Card } from "./Card";
import { QuickActions } from "./QuickActions";
import { UpcomingEvent } from "./UpcomingEvent";
import { TodayCare } from "./TodayCare";
import { weekDates, WeekPlan } from "./WeekPlan";
import { useParentTitles } from "@/features/profile/parentTitles";
import { useCareParentLabels } from "@/features/calendar/useCareParentLabels";
import {
  daysAfter,
  pendingCareRequests,
  pendingInvitations,
  upcomingEvents,
} from "./overview";

function Notice({
  children,
  retry,
}: {
  children: ReactNode;
  retry: () => void;
}) {
  return (
    <View className="gap-3">
      <Text accessibilityRole="alert" className="text-muted">
        {children}
      </Text>
      <Button secondary label="Try again" onPress={retry} />
    </View>
  );
}
export function TodayScreen() {
  const account = useAccount();
  const parent = useSignedInParent();
  if (connection.authRequired && (!account || !parent))
    return (
      <Screen title="Today" plain>
        <Text accessibilityRole="alert" className="p-5 text-ink">
          Your session is unavailable. Sign in again to load your day.
        </Text>
      </Screen>
    );
  return (
    <Dashboard
      key={`${account?.user.id ?? "local"}:${account?.group.id ?? "local"}`}
      parent={parent ?? "alex"}
    />
  );
}
function Dashboard({ parent }: { parent: LocalParent }) {
  const { colors } = useTheme();
  const account = useAccount();
  const now = useFamilyNow();
  const client = useQueryClient();
  const scope = [account?.user.id ?? "local", account?.group.id ?? "local"];
  const library = useQuery({
    queryKey: ["documents", ...scope],
    queryFn: ({ signal }) => listDocuments(parent, signal),
  });
  const applied = library.data?.documents.find(
    (doc) => doc.id === library.data?.appliedDocumentId,
  );
  const timezone = applied?.rules.timezone;
  const date = familyDate(now, timezone);
  const months = [
    ...new Set([date.slice(0, 7), daysAfter(date, 14).slice(0, 7)]),
  ];
  const care = useQuery({
    queryKey: ["care", date.slice(0, 7), ...scope],
    queryFn: ({ signal }) => getCareMonth(parent, date.slice(0, 7), signal),
    enabled: !!applied,
  });
  const week = weekDates(date);
  const otherMonth = [week[0], week[6]]
    .map((day) => day.slice(0, 7))
    .find((month) => month !== date.slice(0, 7));
  const otherCare = useQuery({
    queryKey: ["care", otherMonth ?? "", ...scope],
    queryFn: ({ signal }) => getCareMonth(parent, otherMonth!, signal),
    enabled: !!applied && !!otherMonth,
  });
  const events = useQueries({
    queries: months.map((month) => ({
      queryKey: ["events", month, ...scope],
      queryFn: ({ signal }: { signal: AbortSignal }) =>
        listEvents(parent, month, signal),
      refetchInterval: 60000,
    })),
  });
  const members = useQuery({
    queryKey: [
      "group-members",
      account?.group.id ?? "",
      account?.user.id ?? "local",
    ],
    queryFn: ({ signal }) => listGroupMembers(account!.group.id, signal),
    enabled: !!account,
  });
  const swapsEnabled =
    !account || (members.isSuccess && members.data.length === 2);
  const swaps = useQueries({
    queries: months.map((month) => ({
      queryKey: ["swaps", month, parent, ...scope],
      queryFn: ({ signal }: { signal: AbortSignal }) =>
        listSwaps(parent, month, signal),
      enabled: swapsEnabled,
      refetchInterval: 60000,
    })),
  });
  const invitations = useQuery({
    queryKey: ["invitations", ...scope],
    queryFn: ({ signal }) => listInvitations(signal),
    enabled: !!account,
    refetchInterval: 60000,
  });
  const messages = useQuery({
    queryKey: ["messages", parent, account?.user.id, account?.group.id],
    queryFn: ({ signal }) => listMessages(parent, signal),
    refetchInterval: 60000,
  });
  const readMarker = useReadMarker();
  const personLabel = usePersonLabel();
  const allQueries = [
    library,
    messages,
    ...events,
    ...swaps,
    ...(account ? [invitations, members] : []),
    ...(applied ? [care] : []),
    ...(applied && otherMonth ? [otherCare] : []),
  ];
  const { titles, chosen: titlesChosen, reload } = useParentTitles();
  const reloadTitles = useRef(reload);
  useEffect(() => {
    reloadTitles.current = reload;
  });
  const refresh = useCallback(() => {
    reloadTitles.current();
    [
      "documents",
      "care",
      "events",
      "swaps",
      "invitations",
      "messages",
      "group-members",
    ].forEach((key) => {
      void client.refetchQueries({ queryKey: [key], type: "active" });
    });
  }, [client]);
  useFocusEffect(refresh);
  const eventsFailed = events.some((query) => query.isError);
  const eventsLoading = events.some((query) => query.isPending);
  const upcoming = upcomingEvents(
    events.flatMap((query) => query.data ?? []),
    now,
  );
  const me = account?.user.id ?? parent;
  const requests = pendingCareRequests(
    swapsEnabled ? swaps.flatMap((query) => query.data ?? []) : [],
    me,
    now,
  ).sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  // Without a readable marker, "new" cannot be claimed; only the latest is shown.
  const received = newestFirst(
    receivedSince(messages.data ?? [], me, readMarker.readAt),
  );
  const unread = readMarker.unavailable ? received.slice(0, 1) : received;
  const showMessages =
    !messages.isError && !readMarker.loading && unread.length > 0;
  const invites = pendingInvitations(invitations.data ?? [], now);
  const attentionFailed =
    messages.isError ||
    (swapsEnabled && swaps.some((query) => query.isError)) ||
    (!!account && (invitations.isError || members.isError));
  const attentionLoading =
    messages.isPending ||
    readMarker.loading ||
    (swapsEnabled && swaps.some((query) => query.isPending)) ||
    (!!account && (invitations.isPending || members.isPending));
  const connected =
    !account ||
    (account.group.kind === "family_setup" &&
      members.isSuccess &&
      members.data.length > 1);
  const attention = requests.length + invites.length + unread.length;
  const careLabels = useCareParentLabels();
  const parentLabels = account
    ? careLabels
    : { ...careLabels, [parent]: "You" };
  const careMismatch = !!care.data && care.data.documentId !== applied?.id;
  // Only days from the plan that is applied now; anything else stays unset.
  const weekDays = [care, otherCare].flatMap((query) =>
    applied && !query.isError && query.data?.documentId === applied.id
      ? query.data.days
      : [],
  );
  const weekReady =
    library.isSuccess &&
    (!applied || (care.isSuccess && !careMismatch)) &&
    !(applied && otherMonth && otherCare.isPending);
  const dateLabel = new Intl.DateTimeFormat("en-AU", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: timezone,
  }).format(now);
  const openCalendar = () => router.push("/calendar");
  return (
    <Screen title="Today" plain>
      <ScrollView
        contentContainerStyle={{
          padding: 20,
          paddingTop: 4,
          gap: 18,
          paddingBottom: 32,
        }}
        refreshControl={
          <RefreshControl
            refreshing={allQueries.some((query) => query.isRefetching)}
            onRefresh={refresh}
            tintColor={colors.forest}
          />
        }
      >
        <Text className="text-sm text-muted">
          {account ? `${dateLabel} · ${account.group.name}` : dateLabel}
        </Text>
        {account && members.isSuccess && !connected ? (
          <Card label="Your records start private">
            <Text className="text-sm text-muted">
              To coordinate with your co-parent, create a family connection or
              review an invitation. You each use your own account.
            </Text>
            <Button
              label="Set up my family"
              onPress={() => router.push("/groups")}
            />
          </Card>
        ) : null}
        {library.isSuccess && !applied ? null : care.data &&
          !care.isError &&
          !careMismatch &&
          !library.isError ? (
          <TodayCare
            month={care.data}
            date={date}
            now={now}
            parentLabels={parentLabels}
          />
        ) : (
          <Card label="Your care plan">
            {library.isError ? (
              <Notice retry={refresh}>
                Your parenting plan could not be loaded. No care arrangement has
                been assumed.
              </Notice>
            ) : care.isError || careMismatch ? (
              <Notice retry={refresh}>
                Care is unavailable or the reviewed plan changed. Refresh to
                check the current arrangement.
              </Notice>
            ) : (
              <Text className="text-sm text-muted">Loading your plan…</Text>
            )}
          </Card>
        )}
        {weekReady ? (
          <Card
            label="This week’s plan"
            action={{
              label: titlesChosen ? "Change names" : "Set Mum & Dad",
              onPress: () => router.push("/parent-titles"),
            }}
          >
            <WeekPlan
              today={date}
              days={weekDays}
              parentLabels={parentLabels}
              titles={titles}
            />
          </Card>
        ) : null}
        {attentionLoading || attentionFailed ? (
          <Card label="Needs your attention">
            {attentionLoading ? (
              <Text className="text-sm text-muted">
                Checking messages, invitations and care requests…
              </Text>
            ) : null}
            {attentionFailed ? (
              <Notice retry={refresh}>
                Some attention items could not be checked. Available items are
                shown below; try again for the rest.
              </Notice>
            ) : null}
          </Card>
        ) : attention === 0 ? (
          <View className="min-h-[68px] flex-row items-center gap-3 rounded-3xl bg-paper px-4 py-3">
            <Icon
              name={{ ios: "checkmark", android: "check", web: "check" }}
              size={24}
              color={colors.forest}
            />
            <View className="flex-1">
              <Text className="font-bold text-base text-ink">
                You’re all caught up
              </Text>
              <Text className="text-sm text-muted">
                No new messages, and nothing needs your answer.
              </Text>
            </View>
          </View>
        ) : null}
        {showMessages ? (
          <AttentionRow
            title={
              readMarker.unavailable
                ? `Latest message from ${personLabel(unread[0].sender)}`
                : unread.length === 1
                  ? `New message from ${personLabel(unread[0].sender)}`
                  : `${unread.length} new messages`
            }
            detail={`${unread.length > 1 ? `${personLabel(unread[0].sender)}: ` : ""}${unread[0].subject || "General update"} · ${new Intl.DateTimeFormat(
              "en-AU",
              {
                weekday: "short",
                day: "numeric",
                month: "short",
                hour: "numeric",
                minute: "2-digit",
              },
            ).format(new Date(unread[0].sentAt))}`}
            icon={{
              ios: "bubble.left",
              android: "chat_bubble_outline",
              web: "chat_bubble_outline",
            }}
            onPress={() => router.push("/messages")}
          />
        ) : null}
        {invitations.isSuccess && invites.length > 0 ? (
          <AttentionRow
            title={
              invites.length === 1
                ? "An invitation is waiting"
                : `${invites.length} invitations are waiting`
            }
            detail="Nothing is shared until you accept"
            icon={{ ios: "envelope", android: "mail", web: "mail" }}
            onPress={() => router.push("/groups")}
          />
        ) : null}
        {!swaps.some((query) => query.isError || query.isPending) &&
        requests.length > 0 ? (
          <AttentionRow
            title={`${requests.length} care ${requests.length === 1 ? "request needs" : "requests need"} your review`}
            detail={`${requests.length > 1 ? "Latest from" : "From"} ${personLabel(requests[0].requester)}, for ${new Intl.DateTimeFormat(
              "en-AU",
              {
                weekday: "short",
                day: "numeric",
                month: "short",
                timeZone: "UTC",
              },
            ).format(
              new Date(`${requests[0].date}T12:00:00Z`),
            )}. Nothing changes until you decide`}
            icon={{
              ios: "arrow.left.arrow.right",
              android: "swap_horiz",
              web: "swap_horiz",
            }}
            onPress={() =>
              router.push({
                pathname: "/swaps",
                params: { date: requests[0].date },
              })
            }
          />
        ) : null}
        <QuickActions signedIn={!!account} />
        <Card
          label="Coming up"
          action={{ label: "Open calendar", onPress: openCalendar }}
        >
          {eventsLoading ? (
            <Text className="text-sm text-muted">Loading upcoming events…</Text>
          ) : eventsFailed ? (
            <Notice retry={refresh}>
              Upcoming events are unavailable. Your calendar has not been
              confirmed empty.
            </Notice>
          ) : upcoming.length === 0 ? (
            <Text className="text-sm text-muted">
              Nothing scheduled in the next 14 days.
            </Text>
          ) : (
            upcoming
              .slice(0, 3)
              .map((event, index) => (
                <UpcomingEvent
                  key={event.id}
                  first={index === 0}
                  event={event}
                  now={now}
                  timezone={
                    timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone
                  }
                />
              ))
          )}
        </Card>
      </ScrollView>
    </Screen>
  );
}
