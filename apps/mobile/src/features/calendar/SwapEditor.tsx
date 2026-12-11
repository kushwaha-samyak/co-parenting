import { useEffect, useRef, useState } from "react";
import { Alert, Text, View } from "react-native";
import type { components } from "@/api/openapi.gen";
import { Button } from "@/ui/Button";
import { Checkbox } from "@/ui/Checkbox";
import { FormField } from "@/ui/FormField";
import { FormScroll } from "@/ui/FormScroll";
import { reviewedTime } from "./careTime";
import { calendarActorLabel, careInstantLabel, parentNames } from "./labels";
type Input = components["schemas"]["SwapInput"];
type Preview = components["schemas"]["SwapPreview"];
type Props = {
  date: string;
  timezone: string;
  documentId: string;
  check: (input: Input, signal: AbortSignal) => Promise<Preview>;
  request: (input: Input, key: string) => Promise<unknown>;
  makeCommandId: () => string;
  onRequested: () => void;
  onCancel: () => void;
};
export function SwapEditor({
  date,
  timezone,
  documentId,
  check,
  request,
  makeCommandId,
  onRequested,
  onCancel,
}: Props) {
  const [selectedDate, setDate] = useState(date),
    [reason, setReason] = useState(""),
    [step, setStep] = useState(0),
    [preview, setPreview] = useState<Preview>(),
    [checking, setChecking] = useState(false),
    [confirmed, setConfirmed] = useState(false),
    [sending, setSending] = useState(false),
    [uncertain, setUncertain] = useState(false),
    [error, setError] = useState("");
  const controller = useRef<AbortController | undefined>(undefined);
  const command = useRef<{ input: Input; key: string } | undefined>(undefined);
  useEffect(() => () => controller.current?.abort(), []);
  async function review() {
    if (!reason.trim()) {
      setError("Add a short reason for the request.");
      return;
    }
    try {
      reviewedTime(selectedDate + " 17:00", timezone);
    } catch {
      setError("Choose a valid care date (YYYY-MM-DD).");
      return;
    }
    controller.current?.abort();
    const attempt = new AbortController();
    controller.current = attempt;
    setStep(1);
    setChecking(true);
    setPreview(undefined);
    setConfirmed(false);
    setError("");
    try {
      const result = await check(
        {
          date: selectedDate,
          reason,
          confirmed: false,
          checkedDocumentId: documentId,
        },
        attempt.signal,
      );
      if (!attempt.signal.aborted) setPreview(result);
    } catch (error) {
      if (!attempt.signal.aborted)
        setError(
          error instanceof Error && "status" in error
            ? error.message
            : "Your request could not be reviewed. Your text is still here. Retry.",
        );
    } finally {
      if (!attempt.signal.aborted) setChecking(false);
    }
  }
  async function submit() {
    if (
      sending ||
      (!command.current &&
        (!preview ||
          preview.check.blocked ||
          (preview.check.confirmationRequired && !confirmed)))
    )
      return;
    command.current ??= {
      input: {
        date: selectedDate,
        reason,
        confirmed,
        checkedDocumentId: preview?.check.documentId ?? documentId,
      },
      key: makeCommandId(),
    };
    setSending(true);
    setError("");
    try {
      await request(command.current.input, command.current.key);
      onRequested();
    } catch (error) {
      const definitive =
        error &&
        typeof error === "object" &&
        "status" in error &&
        typeof error.status === "number" &&
        error.status < 500;
      if (definitive) {
        command.current = undefined;
        setUncertain(false);
        setConfirmed(false);
        setPreview(undefined);
        setStep(0);
        setError(
          error instanceof Error ? error.message : "Review your request again.",
        );
      } else {
        setUncertain(true);
        setError(
          "The result is uncertain. Retry the same care request to recover it.",
        );
      }
    } finally {
      setSending(false);
    }
  }
  const locked = sending || uncertain;
  return (
    <FormScroll step={step}>
      <Text
        accessibilityRole="header"
        className="text-2xl font-semibold text-ink"
      >
        {step === 0 ? "Request a care swap" : "Review care request"}
      </Text>
      {step === 0 ? (
        <>
          <Text className="leading-6 text-muted">
            Choose the overnight care day you want to change. The proposed
            interval runs from 17:00 that day until 17:00 the next day, in{" "}
            {timezone}.
          </Text>
          <FormField
            label="Care request date"
            hint="YYYY-MM-DD"
            value={selectedDate}
            onChangeText={(value) => {
              setDate(value);
              setError("");
            }}
          />
          <FormField
            label="Reason for the care request"
            hint="Keep it brief and about your child."
            multiline
            value={reason}
            maxLength={4000}
            onChangeText={(value) => {
              setReason(value);
              setError("");
            }}
          />
          <Text className="leading-6 text-muted">
            Sending a request does not change care. The other parent must agree
            in writing.
          </Text>
        </>
      ) : (
        <>
          {checking ? (
            <Text accessibilityLiveRegion="polite">
              Checking the reviewed rules…
            </Text>
          ) : null}
          {preview ? (
            <>
              <View className="gap-3 rounded-3xl bg-white p-5">
                <Text className="text-xl font-semibold text-ink">
                  Overnight care: {parentNames[preview.from]} →{" "}
                  {parentNames[preview.to]}
                </Text>
                <Text className="leading-6 text-ink">
                  {careInstantLabel(preview.start, timezone)} until{" "}
                  {careInstantLabel(preview.end, timezone)}
                </Text>
                <Text className="text-sm text-muted">
                  {timezone} · reviewed notice: {preview.noticeHours} hours
                </Text>
                <Text className="leading-6 text-ink">{reason}</Text>
              </View>
              <Text className="leading-6 font-semibold text-forest">
                Care stays unchanged until {calendarActorLabel(preview.recipient)}{" "}
                agrees in writing.
              </Text>
              {preview.check.issues.map((issue) => (
                <Text key={issue.code} className="leading-6 text-ink">
                  {issue.reason}
                </Text>
              ))}
              {preview.check.blocked ? (
                <Text
                  accessibilityRole="alert"
                  className="font-semibold text-red-800"
                >
                  Reword this request before sending.
                </Text>
              ) : preview.check.confirmationRequired ? (
                <Checkbox
                  label="I reviewed the concerns for this request"
                  checked={confirmed}
                  disabled={locked}
                  onChange={setConfirmed}
                />
              ) : null}
            </>
          ) : null}
        </>
      )}
      {error ? (
        <Text accessibilityRole="alert" className="leading-6 text-red-800">
          {error}
        </Text>
      ) : null}
      {step === 0 ? (
        <Button
          label="Review care request"
          onPress={() => {
            void review();
          }}
        />
      ) : (
        <>
          {!preview && !checking ? (
            <Button
              secondary
              label="Retry care request review"
              onPress={() => {
                void review();
              }}
            />
          ) : null}
          <Button
            label={
              sending
                ? "Sending request…"
                : uncertain
                  ? "Retry same care request"
                  : "Send care request"
            }
            disabled={
              sending ||
              (!uncertain &&
                (!preview ||
                  preview.check.blocked ||
                  (preview.check.confirmationRequired && !confirmed)))
            }
            onPress={() => {
              void submit();
            }}
          />
          <Button
            secondary
            label="Back to request details"
            disabled={locked}
            onPress={() => {
              controller.current?.abort();
              setStep(0);
              setChecking(false);
              setConfirmed(false);
              setError("");
            }}
          />
        </>
      )}
      <Button
        secondary
        label="Discard care request draft"
        disabled={locked}
        onPress={() =>
          Alert.alert(
            "Discard this request?",
            "Your unsent request will be lost.",
            [
              { text: "Keep editing", style: "cancel" },
              {
                text: "Discard draft",
                style: "destructive",
                onPress: onCancel,
              },
            ],
          )
        }
      />
    </FormScroll>
  );
}
