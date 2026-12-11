import { useEffect, useRef, useState } from "react";
import { Alert, Keyboard, ScrollView, Text, View } from "react-native";
import type { components } from "@/api/openapi.gen";
import { Button } from "@/ui/Button";
import { Checkbox } from "@/ui/Checkbox";
import { FormField } from "@/ui/FormField";
import { localCareTime, reviewedTime } from "./careTime";
import { RulesSummary, kindLabels, weekdays } from "./RulesSummary";

type Input = components["schemas"]["DocumentInput"];
type Rules = Input["rules"];
type Props = {
  initial?: Input;
  revision: number;
  ordersExist?: boolean;
  save: (input: Input, commandId: string) => Promise<unknown>;
  makeCommandId: () => string;
  onCancel: () => void;
  onSaved: () => void;
  onRefresh: () => Promise<unknown>;
};
const empty: Input = {
  kind: "plan",
  title: "",
  signedDate: "",
  sourceText: "",
  confirmed: false,
  apply: false,
  expectedRevision: 0,
  rules: {
    anchorDate: "",
    anchorParent: "alex",
    timezone: "Australia/Melbourne",
    handoverTime: "",
    handoverLocation: "",
    noticeHours: NaN,
    callDays: [],
    callTime: "",
    travelNoticeDays: NaN,
    informationNoticeDays: NaN,
    interstateItineraryRequired: false,
    overseasConsentRequired: false,
    noChildMessenger: false,
    overrides: [],
  },
};
function validDate(value: string) {
  const parsed = new Date(`${value}T00:00:00Z`);
  return (
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    Number.isFinite(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === value &&
    value >= "1900-01-01" &&
    value <= "2200-12-31"
  );
}
function sourceTime(value: string, timezone: string) {
  return value.includes("T") ? value : reviewedTime(value, timezone);
}
function reviewedRules(rules: Rules): Rules {
  return {
    ...rules,
    overrides: rules.overrides.map((item) => ({
      ...item,
      start: sourceTime(item.start, rules.timezone),
      end: sourceTime(item.end, rules.timezone),
    })),
  };
}
function displayedTime(value: string, timezone: string) {
  if (!value.includes("T")) return value;
  try {
    return localCareTime(value, timezone);
  } catch {
    return value;
  }
}
function stageError(step: number, input: Input) {
  if (
    step === 0 &&
    (!input.title.trim() ||
      !input.sourceText.trim() ||
      !validDate(input.signedDate))
  )
    return "Add a title, source text and a valid signed date (YYYY-MM-DD).";
  const r = input.rules;
  if (
    step === 1 &&
    (!validDate(r.anchorDate) ||
      !/^([01]\d|2[0-3]):[0-5]\d$/.test(r.handoverTime) ||
      !r.handoverLocation.trim() ||
      !r.timezone.trim())
  )
    return "Check the start date, handover time (HH:MM), location and timezone.";
  if (step === 2) {
    if (
      !Number.isInteger(r.noticeHours) ||
      r.noticeHours < 1 ||
      r.noticeHours > 720 ||
      !Number.isInteger(r.travelNoticeDays) ||
      r.travelNoticeDays < 0 ||
      r.travelNoticeDays > 365 ||
      !Number.isInteger(r.informationNoticeDays) ||
      r.informationNoticeDays < 0 ||
      r.informationNoticeDays > 365
    )
      return "Enter whole notice periods: changes 1–720 hours; travel and information 0–365 days.";
    if (r.callDays.length && !/^([01]\d|2[0-3]):[0-5]\d$/.test(r.callTime))
      return "Add a valid call time (HH:MM) for the selected days.";
    try {
      const intervals = reviewedRules(r).overrides;
      if (
        intervals.some(
          (item) =>
            !item.title.trim() ||
            !Number.isFinite(Date.parse(item.start)) ||
            !Number.isFinite(Date.parse(item.end)) ||
            Date.parse(item.end) <= Date.parse(item.start),
        )
      )
        return "Each special care period needs a title, a valid start and a later end.";
      const ordered = intervals
        .slice()
        .sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
      if (
        ordered.some(
          (item, i) =>
            i > 0 && Date.parse(item.start) < Date.parse(ordered[i - 1].end),
        )
      )
        return "Special care periods must not overlap.";
    } catch {
      return "Choose a valid, unambiguous time in the family timezone.";
    }
  }
  return "";
}
export function DocumentEditor({
  initial,
  revision,
  save,
  makeCommandId,
  onCancel,
  onSaved,
  onRefresh,
  ordersExist = false,
}: Props) {
  const [input, setInput] = useState<Input>(() => initial ?? empty);
  const [step, setStep] = useState(0);
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  useEffect(() => {
    const show = Keyboard.addListener("keyboardDidShow", () =>
      setKeyboardOpen(true),
    );
    const hide = Keyboard.addListener("keyboardDidHide", () =>
      setKeyboardOpen(false),
    );
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  const scroll = useRef<ScrollView>(null);
  useEffect(() => {
    scroll.current?.scrollTo({ y: 0, animated: false });
  }, [step]);
  const [confirmedRevision, setConfirmedRevision] = useState<number>();
  const confirmed = confirmedRevision === revision;
  const setConfirmed = (value: boolean) =>
    setConfirmedRevision(value ? revision : undefined);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [stale, setStale] = useState(false);
  const [reloading, setReloading] = useState(false);
  const [uncertain, setUncertain] = useState(false);
  const command = useRef<{ input: Input; id: string } | undefined>(undefined);
  const update = (patch: Partial<Input>) => {
    setInput((v) => ({ ...v, ...patch }));
    setConfirmed(false);
    setError("");
  };
  const rule = (patch: Partial<Rules>) =>
    update({ rules: { ...input.rules, ...patch } });
  function next() {
    const error = stageError(step, input);
    setError(error);
    if (!error) {
      if (step === 2) rule(reviewedRules(input.rules));
      setStep(step + 1);
    }
  }
  async function reload() {
    if (reloading) return;
    setReloading(true);
    try {
      await onRefresh();
      setStale(false);
      setStep(0);
      setError("");
    } catch {
      setError(
        "The document library could not be refreshed. Keep your review and try again.",
      );
    } finally {
      setReloading(false);
    }
  }
  async function submit() {
    if (busy || (!command.current && (!confirmed || stale))) return;
    command.current ??= {
      input: { ...input, confirmed: true, expectedRevision: revision },
      id: makeCommandId(),
    };
    setBusy(true);
    setError("");
    try {
      await save(command.current.input, command.current.id);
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
      } else setUncertain(true);
      const changed =
        definitive && "code" in error && error.code === "library_changed";
      setStale(!!changed);
      setError(
        changed
          ? "The document library changed. Refresh it, then review your draft again."
          : definitive && error instanceof Error
            ? error.message
            : "The save result is uncertain. Retry the same save to recover its result.",
      );
    } finally {
      setBusy(false);
    }
  }
  const numeric = (
    label: string,
    key: "noticeHours" | "travelNoticeDays" | "informationNoticeDays",
    hint: string,
  ) => (
    <FormField
      label={label}
      hint={hint}
      keyboardType="number-pad"
      value={Number.isFinite(input.rules[key]) ? String(input.rules[key]) : ""}
      onChangeText={(value) =>
        rule({ [key]: value.trim() ? Number(value) : NaN })
      }
    />
  );
  return (
    <View className="flex-1">
      <ScrollView
        className="flex-1"
        ref={scroll}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: 20, gap: 20 }}
      >
        <Text
          accessibilityRole="header"
          className="text-2xl font-semibold text-ink"
        >
          {
            [
              "Document source",
              "Care pattern",
              "Other terms",
              "Review and save",
            ][step]
          }
        </Text>
        <Text className="text-sm text-muted">
          Step {step + 1} of 4 · {kindLabels[input.kind]}
        </Text>
        {step === 0 ? (
          <>
            <Text className="leading-6 text-muted">
              Copy the relevant text from your document, then enter and review
              its rules. File upload and automatic extraction are still in
              development.
            </Text>
            <View className="gap-2">
              {(Object.keys(kindLabels) as Input["kind"][]).map((kind) => (
                <Checkbox
                  key={kind}
                  label={kindLabels[kind]}
                  checked={input.kind === kind}
                  onChange={() => update({ kind })}
                />
              ))}
            </View>
            <FormField
              label="Document title"
              value={input.title}
              maxLength={200}
              onChangeText={(title) => update({ title })}
            />
            <FormField
              label="Signed date"
              hint="YYYY-MM-DD"
              value={input.signedDate}
              onChangeText={(signedDate) => update({ signedDate })}
              autoCapitalize="none"
            />
            <FormField
              label="Source text"
              hint="Use synthetic details while testing locally."
              value={input.sourceText}
              maxLength={32000}
              multiline
              onChangeText={(sourceText) => update({ sourceText })}
            />
          </>
        ) : null}
        {step === 1 ? (
          <>
            <Text className="leading-6 text-muted">
              Week-about care alternates every seven days from this start.
              Choose the parent whose week starts at that handover. Other
              recurring patterns are not supported yet.
            </Text>
            <FormField
              label="Care start date"
              hint="YYYY-MM-DD"
              value={input.rules.anchorDate}
              onChangeText={(anchorDate) => rule({ anchorDate })}
              autoCapitalize="none"
            />
            <Checkbox
              label="Alex starts this week"
              checked={input.rules.anchorParent === "alex"}
              onChange={() => rule({ anchorParent: "alex" })}
            />
            <Checkbox
              label="Jordan starts this week"
              checked={input.rules.anchorParent === "jordan"}
              onChange={() => rule({ anchorParent: "jordan" })}
            />
            <FormField
              label="Family timezone"
              hint="IANA name, for example Australia/Melbourne"
              value={input.rules.timezone}
              onChangeText={(timezone) => rule({ timezone })}
              autoCapitalize="none"
            />
            <FormField
              label="Handover time"
              hint="24-hour HH:MM, for example 15:15"
              value={input.rules.handoverTime}
              onChangeText={(handoverTime) => rule({ handoverTime })}
            />
            <FormField
              label="Handover location"
              value={input.rules.handoverLocation}
              maxLength={200}
              onChangeText={(handoverLocation) => rule({ handoverLocation })}
            />
          </>
        ) : null}
        {step === 2 ? (
          <>
            {numeric(
              "Change notice (hours)",
              "noticeHours",
              "1–720 hours, exactly as reviewed",
            )}
            {numeric(
              "Travel notice (days)",
              "travelNoticeDays",
              "0–365 days; 0 means no advance notice in these rules",
            )}
            {numeric(
              "Information notice (days)",
              "informationNoticeDays",
              "0–365 days",
            )}
            <Text className="font-semibold text-ink">
              Calls with the parent without care
            </Text>
            <Text className="text-sm text-muted">
              Leave all days unchecked if no calls are specified.
            </Text>
            {weekdays.map((day, i) => (
              <Checkbox
                key={day}
                label={day}
                checked={input.rules.callDays.includes(i)}
                onChange={(checked) =>
                  rule({
                    callDays: checked
                      ? [...input.rules.callDays, i].sort()
                      : input.rules.callDays.filter((d) => d !== i),
                    ...(!checked && input.rules.callDays.length === 1
                      ? { callTime: "" }
                      : {}),
                  })
                }
              />
            ))}
            {input.rules.callDays.length ? (
              <FormField
                label="Call time"
                hint="24-hour HH:MM"
                value={input.rules.callTime}
                onChangeText={(callTime) => rule({ callTime })}
              />
            ) : null}
            <Checkbox
              label="Interstate travel requires an itinerary"
              checked={input.rules.interstateItineraryRequired}
              onChange={(interstateItineraryRequired) =>
                rule({ interstateItineraryRequired })
              }
            />
            <Checkbox
              label="Overseas travel requires written consent"
              checked={input.rules.overseasConsentRequired}
              onChange={(overseasConsentRequired) =>
                rule({ overseasConsentRequired })
              }
            />
            <Checkbox
              label="Children must not carry messages"
              checked={input.rules.noChildMessenger}
              onChange={(noChildMessenger) => rule({ noChildMessenger })}
            />
            <Text className="font-semibold text-ink">
              Holiday or special care periods
            </Text>
            {input.rules.overrides.map((item, i) => {
              const change = (patch: Partial<typeof item>) =>
                rule({
                  overrides: input.rules.overrides.map((old, j) =>
                    j === i ? { ...old, ...patch } : old,
                  ),
                });
              return (
                <View key={i} className="gap-3 rounded-2xl bg-paper p-4">
                  <FormField
                    label={`Period ${i + 1} title`}
                    value={item.title}
                    maxLength={120}
                    onChangeText={(title) => change({ title })}
                  />
                  <FormField
                    label={`Period ${i + 1} start`}
                    hint={`Date and 24-hour time in ${input.rules.timezone}, e.g. 2026-12-24 15:00`}
                    value={displayedTime(item.start, input.rules.timezone)}
                    onChangeText={(start) => change({ start })}
                    autoCapitalize="none"
                  />
                  <FormField
                    label={`Period ${i + 1} end`}
                    hint="YYYY-MM-DD HH:MM"
                    value={displayedTime(item.end, input.rules.timezone)}
                    onChangeText={(end) => change({ end })}
                    autoCapitalize="none"
                  />
                  <Checkbox
                    label={`Alex has care in period ${i + 1}`}
                    checked={item.parent === "alex"}
                    onChange={() => change({ parent: "alex" })}
                  />
                  <Checkbox
                    label={`Jordan has care in period ${i + 1}`}
                    checked={item.parent === "jordan"}
                    onChange={() => change({ parent: "jordan" })}
                  />
                  <Button
                    secondary
                    label={`Remove period ${i + 1}`}
                    onPress={() =>
                      rule({
                        overrides: input.rules.overrides.filter(
                          (_, j) => j !== i,
                        ),
                      })
                    }
                  />
                </View>
              );
            })}
            <Button
              secondary
              label="Add special care period"
              disabled={input.rules.overrides.length >= 100}
              onPress={() =>
                rule({
                  overrides: [
                    ...input.rules.overrides,
                    { title: "", start: "", end: "", parent: "alex" },
                  ],
                })
              }
            />
          </>
        ) : null}
        {step === 3 ? (
          <>
            <Text className="text-xl font-semibold text-ink">
              {input.title}
            </Text>
            <Text className="text-muted">Signed {input.signedDate}</Text>
            <Text className="leading-6 text-ink">{input.sourceText}</Text>
            <RulesSummary rules={input.rules} />
            {ordersExist && input.kind !== "orders" && input.apply ? (
              <Text
                accessibilityRole="alert"
                className="leading-6 text-red-800"
              >
                Court orders are saved in this library. Check any conflicting
                terms before applying a different document. The app cannot
                determine legal precedence.
              </Text>
            ) : null}
            <Checkbox
              label="Apply this document to care and message checks"
              checked={input.apply}
              disabled={busy || uncertain || reloading}
              onChange={(apply) => update({ apply })}
            />
            <Text className="leading-6 text-muted">
              {input.apply
                ? "This replaces the currently applied rules and recalculates care. Previous document versions remain in the library."
                : "Reference only. Your current care and message checks will stay as they are."}
            </Text>
            <Checkbox
              label="I checked these rules against the source"
              checked={confirmed}
              disabled={busy || uncertain || stale}
              onChange={setConfirmed}
            />
          </>
        ) : null}
        {error ? (
          <Text accessibilityRole="alert" className="leading-6 text-red-800">
            {error}
          </Text>
        ) : null}
        {stale ? (
          <Button
            secondary
            label={
              reloading
                ? "Refreshing library…"
                : "Refresh library and review again"
            }
            disabled={reloading}
            onPress={() => {
              void reload();
            }}
          />
        ) : null}
        {step < 3 ? (
          <Button
            label={
              [
                "Continue to care pattern",
                "Continue to other terms",
                "Review document",
              ][step]
            }
            onPress={next}
          />
        ) : (
          <Button
            label={
              busy
                ? "Saving document…"
                : uncertain
                  ? "Retry same save"
                  : input.apply
                    ? "Save and apply document"
                    : "Save reference document"
            }
            disabled={busy || (!uncertain && (!confirmed || stale))}
            onPress={() => {
              void submit();
            }}
          />
        )}
        {step > 0 ? (
          <Button
            secondary
            label="Back to edit"
            disabled={busy || uncertain || reloading}
            onPress={() => {
              setStep(step - 1);
              setConfirmed(false);
              setError("");
            }}
          />
        ) : null}
        <Button
          secondary
          label="Discard draft"
          disabled={busy || uncertain || reloading}
          onPress={() =>
            Alert.alert(
              "Discard this draft?",
              "Your unsaved document and rules will be lost.",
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
      </ScrollView>
      {keyboardOpen ? (
        <View className="items-end border-t border-gray-200 bg-paper px-5 py-2">
          <Button secondary label="Done editing" onPress={Keyboard.dismiss} />
        </View>
      ) : null}
    </View>
  );
}
