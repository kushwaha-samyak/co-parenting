import { useEffect, useRef, useState } from "react";
import { Text, View } from "react-native";
import type { components } from "@/api/openapi.gen";
import { Button } from "@/ui/Button";
import { Checkbox } from "@/ui/Checkbox";
import { calendarActorLabel, careInstantLabel, parentNames } from "./labels";
import { StatusText } from "@/ui/StatusText";
type Swap = components["schemas"]["CareSwap"];
type Decision = components["schemas"]["SwapDecisionInput"];
type Props = {
  swap: Swap;
  parent: string;
  timezone: string;
  documentId: string;
  now: Date;
  decide: (id: string, input: Decision, key: string) => Promise<unknown>;
  makeCommandId: () => string;
  onChanged: () => void;
  onRefresh: () => void;
  onLockChange: (id: string, locked: boolean) => void;
};
export function SwapCard({
  swap,
  parent,
  timezone,
  documentId,
  now,
  decide,
  makeCommandId,
  onChanged,
  onRefresh,
  onLockChange,
}: Props) {
  const [confirmation, setConfirmation] = useState(""),
    [busy, setBusy] = useState(false),
    [uncertain, setUncertain] = useState(false),
    [changed, setChanged] = useState(false),
    [finished, setFinished] = useState(false),
    [error, setError] = useState("");
  const command = useRef<{ input: Decision; key: string } | undefined>(
    undefined,
  );
  const confirmationKey = `${swap.id}:${swap.version}:${documentId}`;
  const confirmed = confirmation === confirmationKey;
  const canAgree =
    swap.documentId === documentId && Date.parse(swap.start) > now.getTime();
  const recipient = parent === swap.recipient;
  useEffect(() => () => onLockChange(swap.id, false), [onLockChange, swap.id]);
  async function submit(decision: Decision["decision"]) {
    if (
      busy ||
      finished ||
      (!command.current &&
        (!recipient ||
          swap.status !== "requested" ||
          (decision === "agreed" && (!confirmed || !canAgree))))
    )
      return;
    command.current ??= {
      input: { decision, expectedVersion: swap.version },
      key: makeCommandId(),
    };
    setBusy(true);
    setError("");
    onLockChange(swap.id, true);
    try {
      await decide(swap.id, command.current.input, command.current.key);
      setFinished(true);
      setUncertain(false);
      onLockChange(swap.id, false);
      onChanged();
    } catch (error) {
      const definitive =
        error &&
        typeof error === "object" &&
        "status" in error &&
        typeof error.status === "number" &&
        error.status < 500;
      if (definitive) {
        command.current = undefined;
        setChanged(true);
        setConfirmation("");
        onLockChange(swap.id, false);
        setError(
          error instanceof Error
            ? error.message
            : "This request changed. Reload the current decision.",
        );
      } else {
        setUncertain(true);
        setError(
          "The result is uncertain. Retry the same decision to recover it.",
        );
      }
    } finally {
      setBusy(false);
    }
  }
  return (
    <View className="gap-4 rounded-2xl border border-line bg-white p-4">
      <Text className="text-sm font-semibold text-forest">
        {swap.status === "requested"
          ? `Waiting for ${calendarActorLabel(swap.recipient)}`
          : swap.status === "agreed"
            ? "Agreed care swap"
            : "Declined care request"}
      </Text>
      <Text
        accessibilityRole="header"
        className="text-xl font-semibold text-ink"
      >
        Care request · {swap.date}
      </Text>
      <Text className="text-ink">
        Overnight care: {parentNames[swap.from]} → {parentNames[swap.to]}
      </Text>
      <Text className="leading-6 text-muted">
        {careInstantLabel(swap.start, timezone)} until{" "}
        {careInstantLabel(swap.end, timezone)} · {timezone}
      </Text>
      <Text className="leading-6 text-ink">{swap.reason}</Text>
      <Text className="text-sm text-muted">
        Requested by {calendarActorLabel(swap.requester)} · reviewed notice:{" "}
        {swap.noticeHours} hours
      </Text>
      {swap.decision ? (
        <Text className="text-sm text-muted">
          Decision recorded by {calendarActorLabel(swap.decision.by)} ·{" "}
          {careInstantLabel(swap.decision.at, timezone)}
        </Text>
      ) : null}
      {recipient && swap.status === "requested" && !finished ? (
        <>
          {uncertain ? (
            <Button
              label={busy ? "Recovering decision…" : "Retry same decision"}
              disabled={busy}
              onPress={() => {
                void submit(command.current?.input.decision ?? "agreed");
              }}
            />
          ) : changed ? (
            <Button
              secondary
              label="Reload current request"
              onPress={onRefresh}
            />
          ) : (
            <>
              {canAgree ? (
                <Checkbox
                  label="I agree to the care change shown above"
                  checked={confirmed}
                  disabled={busy}
                  onChange={(value) =>
                    setConfirmation(value ? confirmationKey : "")
                  }
                />
              ) : (
                <Text className="leading-6 text-muted">
                  The rules changed or this period has started. You can decline
                  this request; a future change needs a fresh request.
                </Text>
              )}
              <Button
                label={busy ? "Saving decision…" : "Agree to care swap"}
                disabled={busy || !confirmed || !canAgree}
                onPress={() => {
                  void submit("agreed");
                }}
              />
              <Button
                secondary
                label="Decline request"
                disabled={busy}
                onPress={() => {
                  void submit("declined");
                }}
              />
            </>
          )}
        </>
      ) : null}
      {finished ? (
        <StatusText
          className="font-semibold text-forest"
        >
          Decision saved. Refreshing the shared record…
        </StatusText>
      ) : null}
      {error ? (
        <Text accessibilityRole="alert" className="leading-6 text-red-800">
          {error}
        </Text>
      ) : null}
    </View>
  );
}
