import { useEffect, useRef, useState } from "react";
import { Alert, Text, View } from "react-native";
import type { components } from "@/api/openapi.gen";
import { Button } from "@/ui/Button";
import { Checkbox } from "@/ui/Checkbox";
import { Choice } from "@/ui/Choice";
import { FormField } from "@/ui/FormField";
import { FormScroll } from "@/ui/FormScroll";
import { reviewedTime } from "./careTime";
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
  otherParent?: { id: string; name: string; email: string };
  inviteAvailable?: boolean;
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
  inviteAvailable = false,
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
  const [duration, setDuration] = useState("30");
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
      (!inviteAvailable ||
        !otherParent ||
        otherParent.id !== input.invitedParentId ||
        otherParent.email !== input.invitedParentEmail)
    ) {
      setError(
        "The parent or calendar connection changed. Reopen the event and review the invitation again.",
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
        "Check the dates, 24-hour time and timezone. The end date must not be earlier than the start.",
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
          <FormField
            label={input.kind === "Travel" ? "Leaving date" : "Event date"}
            hint="YYYY-MM-DD"
            value={input.date}
            onChangeText={(date) =>
              update({
                date,
                ...(input.kind !== "Travel" ? { endDate: date } : {}),
              })
            }
          />
          {input.kind === "Travel" ? (
            <FormField
              label="Return date"
              hint="YYYY-MM-DD, included in the trip"
              value={input.endDate}
              onChangeText={(endDate) => update({ endDate })}
            />
          ) : (
            <FormField
              label="Event time"
              hint="24-hour HH:MM, or leave blank for all day"
              value={input.time}
              onChangeText={(time) =>
                update({
                  time,
                  durationMinutes: time ? Number(duration) : undefined,
                })
              }
            />
          )}
          {input.time ? (
            <FormField
              label="Event duration in minutes"
              hint="Elapsed duration, including any daylight-saving change"
              value={duration}
              keyboardType="number-pad"
              onChangeText={(value) => {
                setDuration(value);
                update({ durationMinutes: Number(value) });
              }}
            />
          ) : null}
          {otherParent && inviteAvailable ? (
            <>
              <Checkbox
                label={`Send a calendar invitation to ${otherParent.name} (${otherParent.email})`}
                checked={input.inviteParents === true}
                onChange={(value) =>
                  update({
                    inviteParents: value || undefined,
                    invitedParentId: value ? otherParent.id : undefined,
                    invitedParentEmail: value ? otherParent.email : undefined,
                  })
                }
              />
              <Text className="leading-6 text-muted">
                This sends an invitation from your Google calendar to this
                parent’s email. Both parents can view the shared event in Common
                Ground. Their calendar app may require them to accept the
                invitation. It does not approve care changes or travel.
              </Text>
            </>
          ) : null}
          <FormField
            label="Event timezone"
            hint="Use the family timezone, for example Australia/Melbourne"
            value={input.timezone}
            autoCapitalize="none"
            onChangeText={(timezone) => update({ timezone })}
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
              <Text>Calendar invitation: {input.invitedParentEmail}</Text>
            ) : null}
            {input.destination ? (
              <Text className="text-ink">{input.destination}</Text>
            ) : null}
            {input.notes ? (
              <Text className="leading-6 text-ink">{input.notes}</Text>
            ) : null}
          </View>
          {checking ? (
            <Text accessibilityLiveRegion="polite">
              Checking event details…
            </Text>
          ) : null}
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
        onPress={() =>
          Alert.alert(
            "Discard this event?",
            "Your unsaved details will be lost.",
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
