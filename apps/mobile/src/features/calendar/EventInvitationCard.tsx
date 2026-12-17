import { useRef, useState, type ReactNode } from "react";
import { Text, View } from "react-native";
import * as Crypto from "expo-crypto";
import { router } from "expo-router";
import type { components } from "@/api/openapi.gen";
import { Button } from "@/ui/Button";
import { EventCard } from "./EventCard";
import type { ParentLabels } from "./labels";
type Event = components["schemas"]["CalendarEvent"];
type Decision = components["schemas"]["EventInvitationDecisionInput"];
export function EventInvitationCard({
  event,
  exportState,
  decide,
  onResponded,
  onOpen,
  parentLabels,
  renderEvent,
}: {
  event: Event;
  exportState?: components["schemas"]["CalendarExport"]["state"];
  decide: (input: Decision, key: string) => Promise<Event>;
  onResponded: (event: Event) => void;
  onOpen?: () => void;
  parentLabels?: ParentLabels;
  /** Replaces the summary card while keeping the same response controls. */
  renderEvent?: (event: Event) => ReactNode;
}) {
  const [result, setResult] = useState<Event>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [uncertain, setUncertain] = useState<Decision["decision"]>();
  const command = useRef<{ input: Decision; key: string } | undefined>(
    undefined,
  );
  const current =
    result &&
    (result.invitation?.version ?? 0) >= (event.invitation?.version ?? 0)
      ? result
      : event;
  const pending = current.invitation?.state === "pending";
  async function respond(decision: Decision["decision"]) {
    if (busy || !pending) return;
    if (command.current && command.current.input.decision !== decision) return;
    command.current ??= {
      input: { decision, version: current.invitation!.version },
      key: Crypto.randomUUID(),
    };
    setBusy(true);
    setError("");
    try {
      const updated = await decide(command.current.input, command.current.key);
      setResult(updated);
      setUncertain(undefined);
      onResponded(updated);
    } catch (e) {
      const definitive =
        !!e &&
        typeof e === "object" &&
        "status" in e &&
        typeof e.status === "number" &&
        e.status < 500;
      if (definitive) {
        command.current = undefined;
        setUncertain(undefined);
        setError(
          "This invitation could not be changed. Refresh it before trying again.",
        );
      } else {
        setUncertain(decision);
        setError(
          "The response could not be confirmed. Retry the same response.",
        );
      }
    } finally {
      setBusy(false);
    }
  }
  return (
    <View className="gap-3">
      {renderEvent?.(current) ?? (
        <EventCard
          event={current}
          exportState={exportState}
          onOpen={onOpen}
          parentLabels={parentLabels}
        />
      )}
      {pending ? (
        <>
          <Text className="text-base leading-6 text-ink">
            Accept to add this event to your connected calendar and use your app
            reminder settings. This does not change care or travel consent.
          </Text>
          <Button
            label={
              busy
                ? "Saving response…"
                : uncertain === "accept"
                  ? "Retry acceptance"
                  : "Accept event"
            }
            disabled={busy || (!!uncertain && uncertain !== "accept")}
            onPress={() => void respond("accept")}
          />
          <Button
            secondary
            label={uncertain === "decline" ? "Retry decline" : "Decline event"}
            disabled={busy || (!!uncertain && uncertain !== "decline")}
            onPress={() => void respond("decline")}
          />
        </>
      ) : current.invitation?.state === "accepted" ? (
        <>
          <Text className="text-base leading-6 text-muted">
            Your calendar connection and app reminder choices control delivery.
            Connect your calendar and enable this phone if you have not already.
          </Text>
          <Button
            secondary
            label="Calendar settings"
            onPress={() => router.push("/calendar-connections")}
          />
        </>
      ) : null}
      {error && pending ? (
        <Text accessibilityRole="alert" className="text-red-800">
          {error}
        </Text>
      ) : null}
    </View>
  );
}
