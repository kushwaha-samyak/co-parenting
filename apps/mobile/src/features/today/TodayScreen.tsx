import { useCallback, type ReactNode } from "react";
import {
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from "react-native";
import { useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { router, useFocusEffect, type Href } from "expo-router";
import { SymbolView } from "expo-symbols";
import {
  getCareMonth,
  listDocuments,
  listEvents,
  listGroupMembers,
  listInvitations,
  listSwaps,
  type LocalParent,
} from "@/api/client";
import { useAccount, useSignedInParent } from "@/features/auth/HostedGate";
import { connection } from "@/features/auth/runtime";
import { familyDate, useFamilyNow } from "@/features/calendar/familyClock";
import { Screen } from "@/ui/Screen";
import { Button } from "@/ui/Button";
import { TodayCare } from "./TodayCare";
import {
  daysAfter,
  pendingCareRequests,
  pendingInvitations,
  upcomingEvents,
} from "./overview";

function Section({
  title,
  eyebrow,
  children,
}: {
  title: string;
  eyebrow?: string;
  children: ReactNode;
}) {
  return (
    <View className="gap-4 rounded-3xl border border-forest/10 bg-white p-5">
      {eyebrow ? (
        <Text className="text-xs font-semibold tracking-widest text-forest">
          {eyebrow}
        </Text>
      ) : null}
      <Text
        accessibilityRole="header"
        className="text-xl font-semibold text-ink"
      >
        {title}
      </Text>
      {children}
    </View>
  );
}
function Notice({
  children,
  retry,
}: {
  children: ReactNode;
  retry: () => void;
}) {
  return (
    <View className="gap-3">
      <Text accessibilityRole="alert" className="leading-6 text-muted">
        {children}
      </Text>
      <Button secondary label="Try again" onPress={retry} />
    </View>
  );
}
const actionIcons = {
  message: {
    ios: "bubble.left",
    android: "chat_bubble_outline",
    web: "chat_bubble_outline",
  },
  calendar: {
    ios: "calendar",
    android: "calendar_month",
    web: "calendar_month",
  },
  documents: { ios: "doc.text", android: "description", web: "description" },
  workspace: { ios: "person.2", android: "group", web: "group" },
} as const;
function QuickAction({
  label,
  detail,
  icon,
  href,
}: {
  label: string;
  detail: string;
  icon: keyof typeof actionIcons;
  href: Href;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => router.push(href)}
      className="flex-1 gap-2 rounded-3xl border border-forest/10 bg-white p-4"
      style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1, minHeight: 112 })}
    >
      <SymbolView name={actionIcons[icon]} size={23} tintColor="#2E6B5A" />
      <Text className="text-base font-semibold text-ink">{label}</Text>
      <Text className="text-sm leading-5 text-muted">{detail}</Text>
    </Pressable>
  );
}
export function TodayScreen() {
  const account = useAccount();
  const parent = useSignedInParent();
  if (connection.authRequired && (!account || !parent))
    return (
      <Screen title="Today">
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
  const allQueries = [
    library,
    ...events,
    ...swaps,
    ...(account ? [invitations, members] : []),
    ...(applied ? [care] : []),
  ];
  const refresh = useCallback(() => {
    [
      "documents",
      "care",
      "events",
      "swaps",
      "invitations",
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
  const requests = pendingCareRequests(
    swapsEnabled ? swaps.flatMap((query) => query.data ?? []) : [],
    account?.user.id ?? parent,
    now,
  );
  const invites = pendingInvitations(invitations.data ?? [], now);
  const attentionFailed =
    (swapsEnabled && swaps.some((query) => query.isError)) ||
    (!!account && (invitations.isError || members.isError));
  const attentionLoading =
    (swapsEnabled && swaps.some((query) => query.isPending)) ||
    (!!account && (invitations.isPending || members.isPending));
  const connected =
    !account ||
    (account.group.kind === "family_setup" &&
      members.isSuccess &&
      members.data.length > 1);
  const attention = requests.length + invites.length;
  const parentLabels = account
    ? {
        alex: members.data?.find(
          (member) => member.id === account.group.ownerId,
        ),
        jordan: members.data?.find(
          (member) => member.id !== account.group.ownerId,
        ),
      }
    : undefined;
  const personName = (person: { id: string; email: string } | undefined) =>
    person
      ? person.id === account?.user.id
        ? "you"
        : person.email
      : "Parent name unavailable";
  const careMismatch = !!care.data && care.data.documentId !== applied?.id;
  const dateLabel = new Intl.DateTimeFormat("en-AU", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: timezone,
  }).format(now);
  return (
    <Screen title="Today">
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
            tintColor="#2E6B5A"
          />
        }
      >
        <View className="gap-2">
          <Text className="text-sm font-medium text-forest">{dateLabel}</Text>
          <Text className="text-sm text-muted">
            {account?.group.name ?? "Your shared day"} · pull down to refresh
          </Text>
        </View>
        <View className="gap-3 rounded-3xl bg-forest p-6">
          <Text className="text-xs font-semibold tracking-widest text-white/80">
            ONE DAY AT A TIME
          </Text>
          <Text
            accessibilityRole="header"
            className="text-2xl font-semibold text-white"
          >
            A little clarity for today.
          </Text>
          <Text className="text-base leading-6 text-white/90">
            Your care, reminders and next steps, in one calm place.
          </Text>
        </View>
        <Section title="Needs your attention" eyebrow="CHECK IN">
          <Text className="text-sm leading-5 text-muted">
            Invitations and care requests for the next 14 days.
          </Text>
          {attentionLoading ? (
            <Text className="text-muted">
              Checking invitations and care requests…
            </Text>
          ) : null}
          {attentionFailed ? (
            <Notice retry={refresh}>
              Some attention items could not be checked. Available items are
              shown below; try again for the rest.
            </Notice>
          ) : null}
          <>
            {!attentionLoading && !attentionFailed && attention === 0 ? (
              <Text className="leading-6 text-muted">
                No invitations or care requests need your response.
              </Text>
            ) : null}
            {invitations.isSuccess && invites.length > 0 ? (
              <View className="gap-2">
                <Text className="font-semibold text-ink">
                  {invites.length === 1
                    ? "An invitation is waiting"
                    : `${invites.length} invitations are waiting`}
                </Text>
                <Text className="leading-6 text-muted">
                  Review who invited you before joining. Nothing is shared until
                  you accept.
                </Text>
                <Button
                  secondary
                  label="Review invitations"
                  onPress={() => router.push("/family")}
                />
              </View>
            ) : null}
            {!swaps.some((query) => query.isError || query.isPending) &&
            requests.length > 0 ? (
              <View className="gap-2">
                <Text className="font-semibold text-ink">
                  {requests.length} care{" "}
                  {requests.length === 1 ? "request needs" : "requests need"}{" "}
                  your review
                </Text>
                <Text className="leading-6 text-muted">
                  A request does not change the care plan. Review the details
                  before deciding.
                </Text>
                <Button
                  secondary
                  label="Review care requests"
                  onPress={() =>
                    router.push({
                      pathname: "/swaps",
                      params: { date: requests[0].date },
                    })
                  }
                />
              </View>
            ) : null}
          </>
        </Section>
        <Section title="Coming up" eyebrow="YOUR NEXT 14 DAYS">
          <Text className="text-sm leading-5 text-muted">
            Shared events and reminders. Times follow each event’s timezone.
          </Text>
          {eventsLoading ? (
            <Text className="text-muted">Loading upcoming events…</Text>
          ) : eventsFailed ? (
            <Notice retry={refresh}>
              Upcoming events are unavailable. Your calendar has not been
              confirmed empty.
            </Notice>
          ) : upcoming.length === 0 ? (
            <View className="gap-2">
              <Text className="font-semibold text-ink">
                Nothing scheduled in the next 14 days.
              </Text>
              <Text className="leading-6 text-muted">
                Add a school date, appointment or a reminder so there’s less to
                keep in your head.
              </Text>
            </View>
          ) : (
            <View className="gap-4">
              {upcoming.slice(0, 3).map((event) => {
                const item = event.details;
                const today = familyDate(now, item.timezone);
                const label =
                  item.date < today
                    ? "Ongoing"
                    : item.date === today
                      ? "Today"
                      : new Intl.DateTimeFormat("en-AU", {
                          day: "numeric",
                          month: "short",
                          timeZone: "UTC",
                        }).format(new Date(`${item.date}T12:00:00Z`));
                return (
                  <View
                    key={event.id}
                    className="flex-row gap-3 border-t border-forest/10 pt-4"
                  >
                    <View className="w-1 rounded-full bg-forest/30" />
                    <View className="flex-1 gap-1">
                      <Text className="text-xs font-semibold text-forest">
                        {item.kind.toUpperCase()} · {label}
                      </Text>
                      <Text className="text-base font-semibold text-ink">
                        {item.title}
                      </Text>
                      <Text className="text-sm leading-5 text-muted">
                        {item.time || "All day"} · {item.timezone}
                        {item.endDate !== item.date
                          ? ` · until ${item.endDate}`
                          : ""}
                      </Text>
                    </View>
                  </View>
                );
              })}
            </View>
          )}
          <Button
            label="Add event or reminder"
            onPress={() => router.push("/event")}
          />
          <Button
            secondary
            label="View full calendar"
            onPress={() => router.push("/calendar")}
          />
        </Section>
        {library.isPending ? (
          <Section title="Your care plan">
            <Text className="text-muted">Loading your plan…</Text>
          </Section>
        ) : library.isError ? (
          <Section title="Your care plan">
            <Notice retry={refresh}>
              Your parenting plan could not be loaded. No care arrangement has
              been assumed.
            </Notice>
          </Section>
        ) : applied ? (
          <Section title="Care at a glance">
            {care.isError || careMismatch ? (
              <Notice retry={refresh}>
                Care is unavailable or the reviewed plan changed. Refresh to
                check the current arrangement.
              </Notice>
            ) : care.isPending ? (
              <Text className="text-muted">Loading today’s care…</Text>
            ) : care.data ? (
              <TodayCare
                month={care.data}
                date={date}
                now={now}
                parentLabels={
                  parentLabels
                    ? {
                        alex: personName(parentLabels.alex),
                        jordan: personName(parentLabels.jordan),
                      }
                    : undefined
                }
              />
            ) : null}
            <Button
              secondary
              label="View care calendar"
              onPress={() => router.push("/calendar")}
            />
          </Section>
        ) : (
          <Section title="Build your shared routine" eyebrow="GET STARTED">
            <View className="gap-2">
              <Text className="font-semibold text-ink">
                No parenting plan applied
              </Text>
              <Text className="leading-6 text-muted">
                Review your parenting document when you’re ready. We won’t
                assume a schedule or handover.
              </Text>
            </View>
            <Button
              secondary
              label="Review parenting documents"
              onPress={() => router.push("/documents")}
            />
            {account && !connected ? (
              <View className="gap-3 border-t border-forest/10 pt-4">
                {members.isError ? (
                  <Notice
                    retry={() => {
                      void members.refetch();
                    }}
                  >
                    Your connection could not be checked.
                  </Notice>
                ) : members.isPending ? (
                  <Text className="text-muted">Checking your connection…</Text>
                ) : (
                  <>
                    <Text className="font-semibold text-ink">
                      Start with your co-parent
                    </Text>
                    <Text className="leading-6 text-muted">
                      Create a family connection. They’ll use their own account
                      and choose whether to join.
                    </Text>
                    <Button
                      secondary
                      label="Connect your co-parent"
                      onPress={() => router.push("/family")}
                    />
                  </>
                )}
              </View>
            ) : null}
          </Section>
        )}
        <View className="gap-3">
          <Text
            accessibilityRole="header"
            className="text-xl font-semibold text-ink"
          >
            Make a little progress
          </Text>
          <View className="flex-row gap-3">
            <QuickAction
              label="Write a message"
              detail="Keep things clear and calm"
              icon="message"
              href="/messages"
            />
            <QuickAction
              label="Open calendar"
              detail="See the bigger picture"
              icon="calendar"
              href="/calendar"
            />
          </View>
          <View className="flex-row gap-3">
            <QuickAction
              label="Documents"
              detail="Review your shared rules"
              icon="documents"
              href="/documents"
            />
            <QuickAction
              label="My family"
              detail="Family connections and invitations"
              icon="workspace"
              href="/family"
            />
          </View>
        </View>
      </ScrollView>
    </Screen>
  );
}
