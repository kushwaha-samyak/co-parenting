import { useState } from "react";
import { Text, View } from "react-native";
import type { components } from "@/api/openapi.gen";
import { Button } from "@/ui/Button";
import { Checkbox } from "@/ui/Checkbox";
import { Choice } from "@/ui/Choice";
import { FormField } from "@/ui/FormField";
import { FormScroll } from "@/ui/FormScroll";
import { StatusText } from "@/ui/StatusText";
type Connection = components["schemas"]["CalendarConnection"];
type Preferences = components["schemas"]["CalendarPreferences"];
const reminderChoices = [
  [-1, "Off"],
  [0, "At the event time"],
  [15, "15 minutes before"],
  [30, "30 minutes before"],
  [60, "1 hour before"],
  [1440, "1 day before"],
] as const;
const stateLabels = {
  disconnected: "Google Calendar is not connected",
  authorizing: "Google permission needs to be completed",
  connected: "Google Calendar is connected",
  reconnect_required: "Google Calendar needs permission again",
};
export function CalendarConnectionPanel({
  connection,
  exports,
  busy,
  error,
  message,
  onConnect,
  onDisconnect,
  onSave,
  onEnableNotifications,
  onRefresh,
}: {
  connection: Connection;
  exports: components["schemas"]["CalendarExport"][];
  busy: boolean;
  error: string;
  message: string;
  onConnect: () => Promise<void>;
  onDisconnect: () => Promise<void>;
  onSave: (preferences: Preferences) => Promise<void>;
  onEnableNotifications: () => Promise<void>;
  onRefresh: () => void;
}) {
  const [confirmed, setConfirmed] = useState(false);
  const [showPreferences, setShowPreferences] = useState(false);
  const [showApple, setShowApple] = useState(false);
  const [showManagement, setShowManagement] = useState(false);
  const [preferences, setPreferences] = useState(connection.preferences);
  const change = <K extends keyof Preferences>(key: K, value: Preferences[K]) =>
    setPreferences((old) => ({ ...old, [key]: value }));
  const pending = exports.filter(
    (e) => e.state === "pending" || e.state === "leased",
  ).length;
  const attention = exports.filter(
    (e) => e.state === "attention" || e.state === "failed",
  ).length;
  const synced = exports.filter((e) => e.state === "done").length;
  return (
    <FormScroll step={0}>
      <View className="gap-5">
        <Text className="text-base leading-6 text-ink">
          Connect once to automatically add new events to your Google primary
          calendar, even when Common Ground is closed. Sync can take a minute or
          longer; status updates automatically.
        </Text>
        <Text accessibilityRole="header" className="text-lg font-semibold">
          {stateLabels[connection.state]}
        </Text>
        {!connection.available ? (
          <Text accessibilityRole="alert">
            Calendar connections are not configured for this environment. Your
            shared events remain available in Common Ground.
          </Text>
        ) : null}
        {connection.state !== "connected" || showManagement ? (
          <View className="gap-3">
            <Text className="leading-6 text-muted">
              Only dates, times and a generic title are copied by default.
              Anyone sharing your Google calendar may see them. Google asks for
              access to events on calendars you own; Common Ground uses it for
              its exports. Existing ordinary events are not copied. Accepted future
              invitations are included when you connect.
            </Text>
            <Checkbox
              label="I understand that new group events will be copied to my Google calendar"
              checked={confirmed}
              disabled={busy}
              onChange={setConfirmed}
            />
            <Button
              label={
                busy
                  ? "Connecting…"
                  : connection.state === "connected"
                    ? "Reconnect Google Calendar"
                    : "Connect Google Calendar"
              }
              disabled={busy || !confirmed || !connection.available}
              onPress={() => void onConnect()}
            />
          </View>
        ) : null}
        {error ? (
          <Text accessibilityRole="alert" className="text-red-800">
            {error}
          </Text>
        ) : null}
        {message ? (
          <StatusText>{message}</StatusText>
        ) : null}
        {synced ? (
          <StatusText>
            {synced} {synced === 1 ? "event synced" : "events synced"} to Google
            Calendar
          </StatusText>
        ) : null}
        {pending ? (
          <Text>
            {pending} {pending === 1 ? "event syncing" : "events syncing"} to
            Google Calendar
          </Text>
        ) : null}
        {attention ? (
          <Text accessibilityRole="alert">
            {attention} {attention === 1 ? "event needs" : "events need"}{" "}
            calendar review. Check Google permission and the event before
            creating another copy.
          </Text>
        ) : null}
        <Button
          variant="text"
          label="Use with Apple Calendar"
          accessibilityState={{ expanded: showApple }}
          onPress={() => setShowApple(!showApple)}
        />
        {showApple ? (
          <Text className="leading-6 text-muted">
            Add the same Google account to Apple Calendar in iPhone Settings,
            enable Calendars, then select that calendar. Both apps show the same
            event, without a second iCloud copy. Refresh timing depends on Apple
            and Google. Calendar-app alerts are managed in those apps.
          </Text>
        ) : null}
        <Button
          secondary
          label="Reminders and privacy"
          accessibilityState={{ expanded: showPreferences }}
          onPress={() => setShowPreferences(!showPreferences)}
        />
        {showPreferences ? (
          <View className="gap-4">
            <Text accessibilityRole="header" className="text-lg font-semibold">
              Privacy and Common Ground reminders
            </Text>
            <Checkbox
              label="Include event titles in new Google calendar exports"
              checked={preferences.includeTitle}
              disabled={busy}
              onChange={(v) => change("includeTitle", v)}
            />
            <Text className="leading-6 text-muted">
              This phone can receive discreet app reminders for each of your
              groups with reminders enabled. Google Calendar and Apple Calendar
              alert settings are separate; enabling alerts in both calendar apps
              can produce two alerts for one event. Quiet hours below apply to
              Common Ground reminders.
            </Text>
            <View accessibilityRole="radiogroup" className="gap-2">
              {reminderChoices.map(([value, label]) => (
                <Choice
                  key={value}
                  label={label}
                  selected={preferences.reminderMinutes === value}
                  disabled={busy}
                  onPress={() => change("reminderMinutes", value)}
                />
              ))}
            </View>
            <FormField
              label="All-day reminder time"
              value={preferences.allDayTime}
              placeholder="09:00"
              editable={!busy}
              onChangeText={(v) => change("allDayTime", v)}
            />
            <FormField
              label="Quiet hours start (optional)"
              value={preferences.quietStart}
              placeholder="21:00"
              editable={!busy}
              onChangeText={(v) => change("quietStart", v)}
            />
            <FormField
              label="Quiet hours end (optional)"
              value={preferences.quietEnd}
              placeholder="08:00"
              editable={!busy}
              onChangeText={(v) => change("quietEnd", v)}
            />
            <Text className="leading-6 text-muted">
              Times use each event’s timezone. Reminders that would arrive more
              than 15 minutes after the event are skipped. Set both quiet-hour
              fields, or leave both empty.
            </Text>
            <Button
              label="Save reminder and privacy choices"
              disabled={busy || !connection.available}
              onPress={() => void onSave(preferences)}
            />
            <Button
              secondary
              label="Enable reminders on this phone"
              disabled={busy || !connection.available}
              onPress={() => void onEnableNotifications()}
            />
            <Text className="leading-6 text-muted">
              Reminder times apply to new events. Save a reminder choice and
              enable this phone before creating an event. Phone settings, Focus
              and connectivity affect delivery. Sign out removes this phone’s
              registration when online; do not rely on notifications as an
              emergency alarm.
            </Text>
          </View>
        ) : null}
        <Button
          variant="text"
          label="Manage connection"
          accessibilityState={{ expanded: showManagement }}
          onPress={() => setShowManagement(!showManagement)}
        />
        {showManagement ? (
          <View className="gap-3">
            <Button
              secondary
              label="Refresh calendar connection"
              disabled={busy}
              onPress={onRefresh}
            />
            {connection.state !== "disconnected" ? (
              <>
                <Text className="leading-6 text-muted">
                  Disconnect stops new exports. Existing copies and invitations
                  remain. You can also remove permission in your Google Account.
                </Text>
                <Button
                  secondary
                  label="Disconnect Google Calendar"
                  disabled={busy}
                  onPress={() => void onDisconnect()}
                />
              </>
            ) : null}
          </View>
        ) : null}
      </View>
    </FormScroll>
  );
}
