import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  Text,
  TextInput,
  View,
} from "react-native";
import type { components } from "@/api/openapi.gen";
import { Button } from "@/ui/Button";

type Draft = components["schemas"]["Draft"];
type Check = components["schemas"]["CheckResult"];
type Props = {
  check: (
    input: components["schemas"]["CheckInput"],
    signal: AbortSignal,
  ) => Promise<Check>;
  send: (input: Draft, commandId: string) => Promise<void>;
  makeCommandId: () => string;
};

export function Composer({ check, send, makeCommandId }: Props) {
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [preview, setPreview] = useState<{ key: string; result: Check }>();
  const [checkError, setCheckError] = useState("");
  const [sendError, setSendError] = useState("");
  const [checkingAttempt, setCheckingAttempt] = useState(0);
  const [confirmed, setConfirmed] = useState(false);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [locked, setLocked] = useState(false);
  const command = useRef<{ id: string; draft: Draft } | undefined>(undefined);
  const draftKey = JSON.stringify([subject, body]);
  const result = preview?.key === draftKey ? preview.result : undefined;

  useEffect(() => {
    const controller = new AbortController();
    if (!body.trim()) return () => controller.abort();
    const timer = setTimeout(() => {
      check({ subject, body }, controller.signal).then(
        (result) => {
          if (!controller.signal.aborted) setPreview({ key: draftKey, result });
        },
        () => {
          if (!controller.signal.aborted)
            setCheckError(
              "Message check unavailable. Keep your draft and retry.",
            );
        },
      );
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [body, subject, draftKey, check, checkingAttempt]);

  function updateSubject(value: string) {
    setSubject(value);
    setSent(false);
    setSendError("");
    setCheckError("");
    setConfirmed(false);
  }
  function updateBody(value: string) {
    setBody(value);
    setSent(false);
    setSendError("");
    setCheckError("");
    setConfirmed(false);
  }

  async function submit() {
    if (
      sending ||
      (!command.current &&
        (!result ||
          result.blocked ||
          (result.confirmationRequired && !confirmed)))
    )
      return;
    command.current ??= {
      id: makeCommandId(),
      draft: {
        subject,
        body,
        confirmed,
        ...(result?.documentId ? { checkedDocumentId: result.documentId } : {}),
      },
    };
    setSending(true);
    setLocked(true);
    setSendError("");
    setSent(false);
    try {
      await send(command.current.draft, command.current.id);
      command.current = undefined;
      setSubject("");
      setBody("");
      setConfirmed(false);
      setLocked(false);
      setSent(true);
    } catch (error) {
      setSendError(
        error instanceof Error
          ? error.message
          : "Connection interrupted. Retry the same message.",
      );
      if (
        error &&
        typeof error === "object" &&
        "status" in error &&
        typeof error.status === "number" &&
        error.status < 500
      ) {
        command.current = undefined;
        setLocked(false);
        if ("code" in error && error.code === "stale_plan") {
          setConfirmed(false);
          setPreview(undefined);
          setCheckError("");
          setCheckingAttempt((value) => value + 1);
        }
      }
    } finally {
      setSending(false);
    }
  }

  return (
    <View className="gap-4 rounded-3xl bg-white p-5">
      <Text
        accessibilityRole="header"
        className="text-xl font-semibold text-ink"
      >
        New message
      </Text>
      <Text className="text-sm leading-5 text-muted">
        Keep it brief, about your child, and make one clear request.
      </Text>
      <View className="gap-2">
        <Text className="font-semibold text-ink">Subject</Text>
        <TextInput
          testID="message-subject"
          accessibilityLabel="Subject"
          value={subject}
          onChangeText={updateSubject}
          editable={!locked}
          maxLength={200}
          placeholder="What is this about?"
          className="min-h-12 rounded-xl border border-gray-300 px-3 text-base text-ink"
        />
      </View>
      <View className="gap-2">
        <Text className="font-semibold text-ink">Message</Text>
        <TextInput
          testID="message-body"
          accessibilityLabel="Message"
          value={body}
          onChangeText={updateBody}
          editable={!locked}
          maxLength={8000}
          multiline
          textAlignVertical="top"
          placeholder="Write your message…"
          className="min-h-32 rounded-xl border border-gray-300 p-3 text-base text-ink"
        />
      </View>
      {body.trim() && !result && !checkError ? (
        <View className="flex-row items-center gap-3">
          <ActivityIndicator color="#2E6B5A" />
          <Text accessibilityLiveRegion="polite">Checking your message…</Text>
        </View>
      ) : null}
      {checkError ? (
        <View className="gap-3">
          <Text accessibilityRole="alert">{checkError}</Text>
          <Button
            secondary
            label="Retry message check"
            onPress={() => {
              setCheckError("");
              setCheckingAttempt((value) => value + 1);
            }}
          />
        </View>
      ) : null}
      {result ? (
        <View className="gap-3 rounded-2xl bg-paper p-4">
          <Text
            accessibilityLiveRegion="polite"
            className="font-semibold text-ink"
          >
            {result.blocked
              ? "Cannot send this wording"
              : result.issues.length
                ? "Review before sending"
                : "Calm and clear"}
          </Text>
          {result.issues.map((issue) => (
            <View key={issue.code}>
              <Text className="font-semibold text-ink">{issue.category}</Text>
              <Text className="leading-5 text-muted">{issue.reason}</Text>
            </View>
          ))}
          {result.suggestion ? (
            <View className="gap-3">
              <Text className="font-semibold text-ink">
                Co-parenting version
              </Text>
              <Text className="leading-6 text-ink">{result.suggestion}</Text>
              <Button
                secondary
                label="Use suggested message"
                disabled={locked}
                onPress={() => updateBody(result.suggestion)}
              />
            </View>
          ) : null}
          {result.leftOut.length ? (
            <Text className="text-sm leading-5 text-muted">
              Left out: {result.leftOut.join(" ")}
            </Text>
          ) : null}
          {result.confirmationRequired && !result.blocked ? (
            <Pressable
              accessibilityRole="checkbox"
              accessibilityLabel="I have reviewed the concerns"
              accessibilityState={{ checked: confirmed, disabled: locked }}
              disabled={locked}
              onPress={() => setConfirmed(!confirmed)}
              className="min-h-12 flex-row items-center gap-3 py-2"
            >
              <Text className="text-xl text-forest">
                {confirmed ? "☑" : "☐"}
              </Text>
              <Text className="flex-1 text-base text-ink">
                I have reviewed the concerns and want to send this wording.
              </Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
      {sendError ? (
        <Text accessibilityRole="alert" className="text-base text-red-800">
          {sendError}
        </Text>
      ) : null}
      {locked && !sending ? (
        <Text className="text-sm text-muted">
          The result is uncertain. Retry the same message to check its original
          command safely.
        </Text>
      ) : null}
      <Button
        label={
          sending ? "Sending…" : locked ? "Retry same message" : "Send message"
        }
        onPress={submit}
        disabled={
          sending ||
          (!locked &&
            (!result ||
              result.blocked ||
              (result.confirmationRequired && !confirmed)))
        }
      />
      {sent ? (
        <Text
          accessibilityLiveRegion="polite"
          className="font-semibold text-forest"
        >
          Message sent
        </Text>
      ) : null}
    </View>
  );
}
