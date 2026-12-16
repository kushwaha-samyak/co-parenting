import { useEffect, useRef, useState } from "react";
import { Text, View } from "react-native";
import type { components } from "@/api/openapi.gen";
import { Button } from "@/ui/Button";
import { Checkbox } from "@/ui/Checkbox";
import { Choice } from "@/ui/Choice";
import { FormField } from "@/ui/FormField";
import { FormScroll } from "@/ui/FormScroll";
import { useDiscardDraft } from "@/ui/useDiscardDraft";
import { reviewedTime } from "./careTime";
import { StatusText } from "@/ui/StatusText";
import { EventDateField, eventDateLabel } from "./EventDateField";
import { EventTimeField, EventDurationField } from "./EventTimeFields";
import { EventTimezoneField } from "./EventTimezoneField";
type Input = components["schemas"]["EventInput"];
type Review = components["schemas"]["EventReview"];
export const eventKinds: Input["kind"][] = [
  "School",
  "Reminder",
  "Health",
  "Travel",
  "Activities",
  "Handover",
  "Other",
];
export const participants = {
  alex: "Alex",
  jordan: "Jordan",
  both: "Both parents",
  child: "Child with school or carer",
};
const travelScopes = {
  within_state: "Within state",
  interstate: "Interstate",
  overseas: "Overseas",
};
type Props = {
  parentLabels?: Record<"alex" | "jordan", string>;
  otherParent?: { id: string; name: string };
  date: string;
  timezone: string;
  check: (input: Input, signal: AbortSignal) => Promise<Review>;
  save: (input: Input, key: string) => Promise<unknown>;
  makeCommandId: () => string;
  onSaved: () => void;
  onCancel: () => void;
};
export function EventEditor({
  date,
  timezone,
  otherParent,
  parentLabels = { alex: "Alex", jordan: "Jordan" },
  check,
  save,
  makeCommandId,
  onSaved,
  onCancel,
}: Props) {
  const participantLabels = { ...participants, ...parentLabels };
  const [input, setInput] = useState<Input>({
    kind: "School",
    title: "",
    date,
    endDate: date,
    time: "",
    timezone,
    participant: "both",
    notes: "",
    destination: "",
    travelScope: "",
    itineraryShared: false,
    confirmed: false,
    checkedDocumentId: "",
  });
  const [duration, setDuration] = useState(30);
  const [dateNotice, setDateNotice] = useState("");
  const [step, setStep] = useState(0),
    [review, setReview] = useState<Review>(),
    [confirmed, setConfirmed] = useState(false),
    [checking, setChecking] = useState(false),
    [saving, setSaving] = useState(false),
    [uncertain, setUncertain] = useState(false),
    [error, setError] = useState("");
  const controller = useRef<AbortController | undefined>(undefined);
  const command = useRef<{ input: Input; key: string } | undefined>(undefined);
  useEffect(() => () => controller.current?.abort(), []);
  function update(patch: Partial<Input>) {
    setInput((v) => ({ ...v, ...patch }));
    setReview(undefined);
    setConfirmed(false);
    setError("");
  }
  function kind(value: Input["kind"]) {
    update({
      kind: value,
      ...(value === "Travel"
        ? { time: "", durationMinutes: undefined, travelScope: "within_state" }
        : {
            destination: "",
            travelScope: "",
            itineraryShared: false,
            endDate: input.date,
          }),
    });
  }
  async function reviewEvent() {
    if (
      input.time &&
      (!Number.isInteger(input.durationMinutes) ||
        !input.durationMinutes ||
        input.durationMinutes < 1 ||
        input.durationMinutes > 1440)
    ) {
      setError("Add a duration between 1 and 1440 minutes.");
      return;
    }
    if (
      input.inviteParents &&
      (!otherParent || otherParent.id !== input.invitedParentId)
    ) {
      setError(
        "The invitation recipient changed. Reopen the event and review who to share it with.",
      );
      return;
    }
    if (!input.title.trim()) {
      setError("Add an event title.");
      return;
    }
    try {
      reviewedTime(input.date + " " + (input.time || "12:00"), input.timezone);
      reviewedTime(input.endDate + " 12:00", input.timezone);
      if (input.endDate < input.date) throw new Error();
    } catch {
      setError(
        "Choose a valid date and an unambiguous time in the event timezone. Daylight-saving changes can skip or repeat some times.",
      );
      return;
    }
    if (input.kind === "Travel" && !input.destination.trim()) {
      setError("Add the travel destination.");
      return;
    }
    controller.current?.abort();
    const attempt = new AbortController();
    controller.current = attempt;
    setStep(1);
    setChecking(true);
    setError("");
    setConfirmed(false);
    setReview(undefined);
    try {
      const result = await check(input, attempt.signal);
      if (!attempt.signal.aborted) setReview(result);
    } catch (error) {
      if (!attempt.signal.aborted)
        setError(
          error instanceof Error && "status" in error
            ? error.message
            : "Event review is unavailable. Your details are kept. Retry.",
        );
    } finally {
      if (!attempt.signal.aborted) setChecking(false);
    }
  }
  async function submit() {
    if (
      saving ||
      (!command.current &&
        (!review || (review.confirmationRequired && !confirmed)))
    )
      return;
    command.current ??= {
      input: {
        ...input,
        confirmed,
        checkedDocumentId: review?.documentId ?? "",
      },
      key: makeCommandId(),
    };
    setSaving(true);
    setError("");
    try {
      await save(command.current.input, command.current.key);
      onSaved();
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
        setStep(0);
        setReview(undefined);
        setError(
          error instanceof Error
            ? error.message
            : "Review the event details again.",
        );
      } else {
        setUncertain(true);
        setError(
          "The result is uncertain. Retry the same event to recover it.",
        );
      }
    } finally {
      setSaving(false);
    }
  }
  const locked = saving || uncertain;
  const discard = useDiscardDraft({
    locked,
    title: "Discard this event?",
    detail: "Your unsaved details will be lost.",
    onDiscard: onCancel,
  });
  return (
    <FormScroll step={step}>
      <Text
        accessibilityRole="header"
        className="text-2xl font-semibold text-ink"
      >
        {step === 0 ? "Event details" : "Review shared event"}
      </Text>
      {step === 0 ? (
        <>
          <Text className="leading-6 text-muted">
            This records a shared event. It does not change care or grant travel
            consent.
          </Text>
          <Text className="font-semibold text-ink">Event type</Text>
          <View className="flex-row flex-wrap gap-2">
            {eventKinds.map((value) => (
              <Choice
                key={value}
                label={value}
                selected={input.kind === value}
                onPress={() => kind(value)}
              />
            ))}
          </View>
          {input.kind === "Handover" ? (
            <Text className="leading-6 text-muted">
              This adds a calendar note. To change care, send a care swap
              request.
            </Text>
          ) : null}
          <FormField
            label="Event title"
            value={input.title}
            maxLength={200}
            onChangeText={(title) => update({ title })}
          />
          <EventDateField
            label={input.kind === "Travel" ? "Leaving date" : "Event date"}
            value={input.date}
            onChange={(date) => {
              const moveReturn =
                input.kind === "Travel" && input.endDate < date;
              setDateNotice(
                moveReturn
                  ? `Return date moved to ${eventDateLabel(date)} because it cannot be before the leaving date.`
                  : "",
              );
              update({
                date,
                ...(input.kind !== "Travel" || moveReturn
                  ? { endDate: date }
                  : {}),
              });
            }}
          />
          {dateNotice ? (
            <Text
              accessibilityLiveRegion="polite"
              className="text-base text-muted"
            >
              {dateNotice}
            </Text>
          ) : null}
          {input.kind === "Travel" ? (
            <EventDateField
              label="Return date"
              value={input.endDate}
              minimumDate={input.date}
              onChange={(endDate) => update({ endDate })}
            />
          ) : (
            <>
              <Checkbox
                label="All-day event"
                checked={!input.time}
                onChange={(allDay) =>
                  update({
                    time: allDay ? "" : "09:00",
                    durationMinutes: allDay ? undefined : duration,
                  })
                }
              />
              {input.time ? (
                <EventTimeField
                  value={input.time}
                  onChange={(time) => update({ time })}
                />
              ) : null}
            </>
          )}
          {input.time ? (
            <EventDurationField
              value={duration}
              onChange={(value) => {
                setDuration(value);
                update({ durationMinutes: value });
              }}
            />
          ) : null}
          {otherParent ? (
            <>
              <Checkbox
                label={`Share with ${otherParent.name}`}
                checked={input.inviteParents === true}
                onChange={(value) =>
                  update({
                    inviteParents: value || undefined,
                    invitedParentId: value ? otherParent.id : undefined,
                    invitationMode: value ? "app" : undefined,
                  })
                }
              />
              <Text className="leading-6 text-muted">
                They can accept or decline in Common Ground. Acceptance adds one
                copy to their connected calendar and schedules reminders they
                have enabled. Care and travel consent stay separate.
              </Text>
            </>
          ) : null}
          <EventTimezoneField
            value={input.timezone}
            onChange={(timezone) => update({ timezone })}
          />
          {input.kind === "Travel" ? (
            <>
              <FormField
                label="Destination"
                value={input.destination}
                maxLength={200}
                onChangeText={(destination) => update({ destination })}
              />
              <View className="flex-row flex-wrap gap-2">
                {(
                  Object.keys(travelScopes) as (keyof typeof travelScopes)[]
                ).map((value) => (
                  <Choice
                    key={value}
                    label={travelScopes[value]}
                    selected={input.travelScope === value}
                    onPress={() => update({ travelScope: value })}
                  />
                ))}
              </View>
              <Checkbox
                label="I have shared stay details and an itinerary"
                checked={input.itineraryShared}
                onChange={(itineraryShared) => update({ itineraryShared })}
              />
            </>
          ) : null}
          <Text className="font-semibold text-ink">Who is going?</Text>
          <View className="flex-row flex-wrap gap-2">
            {(Object.keys(participants) as Input["participant"][]).map(
              (value) => (
                <Choice
                  key={value}
                  label={participantLabels[value]}
                  selected={input.participant === value}
                  onPress={() => update({ participant: value })}
                />
              ),
            )}
          </View>
          <FormField
            label="Event notes"
            hint="Only include details the other parent needs."
            multiline
            value={input.notes}
            maxLength={4000}
            onChangeText={(notes) => update({ notes })}
          />
        </>
      ) : (
        <>
          <View className="gap-3 rounded-3xl bg-white p-5">
            <Text className="text-sm font-semibold text-forest">
              {input.kind}
            </Text>
            <Text className="text-xl font-semibold text-ink">
              {input.title}
            </Text>
            <Text className="leading-6 text-ink">
              {input.date}
              {input.endDate !== input.date
                ? " to " + input.endDate
                : ""} · {input.time || "All day"} · {input.timezone}
            </Text>
            <Text className="text-muted">
              {participantLabels[input.participant]}
            </Text>
            {input.durationMinutes ? (
              <Text>{input.durationMinutes} minutes</Text>
            ) : null}
            {input.inviteParents ? (
              <Text>
                Invitation: {otherParent?.name ?? "Recipient needs review"} ·
                accepts in Common Ground
              </Text>
            ) : null}
            {input.destination ? (
              <Text className="text-ink">{input.destination}</Text>
            ) : null}
            {input.notes ? (
              <Text className="leading-6 text-ink">{input.notes}</Text>
            ) : null}
          </View>
          {checking ? <StatusText>Checking event details…</StatusText> : null}
          {review?.concerns.map((concern) => (
            <Text key={concern} className="leading-6 text-ink">
              {concern}
            </Text>
          ))}
          {review?.confirmationRequired ? (
            <Checkbox
              label="I reviewed the event concerns"
              checked={confirmed}
              disabled={locked}
              onChange={setConfirmed}
            />
          ) : null}
          <Text className="text-sm leading-5 text-muted">
            This event is saved in the current family or records area. Google
            Calendar sync and app reminders depend on your choices in Calendar
            settings. Saving an event does not change care or travel consent.
          </Text>
        </>
      )}
      {error ? (
        <Text accessibilityRole="alert" className="leading-6 text-red-800">
          {error}
        </Text>
      ) : null}
      {step === 0 ? (
        <Button
          label="Review event"
          onPress={() => {
            void reviewEvent();
          }}
        />
      ) : (
        <>
          {!review && !checking ? (
            <Button
              secondary
              label="Retry event review"
              onPress={() => {
                void reviewEvent();
              }}
            />
          ) : null}
          <Button
            label={
              saving
                ? "Saving event…"
                : uncertain
                  ? "Retry same event"
                  : "Save shared event"
            }
            disabled={
              saving ||
              (!uncertain &&
                (!review || (review.confirmationRequired && !confirmed)))
            }
            onPress={() => {
              void submit();
            }}
          />
          <Button
            secondary
            label="Back to details"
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
        label="Discard event draft"
        disabled={locked}
        onPress={discard}
      />
    </FormScroll>
  );
}
