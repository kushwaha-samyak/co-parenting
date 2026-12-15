import { useTheme } from "@/ui/theme";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Keyboard,
  Pressable,
  Text,
  TextInput,
  View,
} from "react-native";
import type { components } from "@/api/openapi.gen";
import { Button } from "@/ui/Button";
import type { MessageRecovery, PendingMessage } from "./recovery";
import { StatusText } from "@/ui/StatusText";

type Draft = components["schemas"]["Draft"];
type Check = components["schemas"]["CheckResult"];
type Props = {
  check: (
    input: components["schemas"]["CheckInput"],
    signal: AbortSignal,
  ) => Promise<Check>;
  send: (input: Draft, commandId: string) => Promise<void>;
  makeCommandId: () => string;
  recovery?: MessageRecovery;
};

export function Composer({ check, send, makeCommandId, recovery }: Props) {
  const { colors } = useTheme();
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
  const command = useRef<PendingMessage | undefined>(undefined);
  const busy = useRef(false);
  const active = useRef(true);
  const [ready, setReady] = useState(!recovery);
  const [recoveryError, setRecoveryError] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const draftKey = JSON.stringify([subject, body]);
  const result = preview?.key === draftKey ? preview.result : undefined;

  useEffect(() => {
    active.current = true;
    let current = true;
    if (recovery) {
      recovery.load().then((saved) => {
        if (!current) return;
        if (saved) {
          command.current = saved;
          setSubject(saved.draft.subject);
          setBody(saved.draft.body);
          setConfirmed(saved.draft.confirmed);
          setLocked(true);
        }
        setReady(true);
      }, () => {
        if (current) setRecoveryError(true);
      });
    }
    return () => { current = false; active.current = false; };
  }, [recovery, loadAttempt]);

  useEffect(() => {
    const controller = new AbortController();
    if (!ready || locked || !body.trim()) return () => controller.abort();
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
  }, [body, subject, draftKey, check, checkingAttempt, ready, locked]);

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
      !ready || busy.current || sending ||
      (!command.current &&
        (!result ||
          result.blocked ||
          (result.confirmationRequired && !confirmed)))
    )
      return;
    busy.current = true;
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
      if (recovery) {
        try { await recovery.save(command.current); }
        catch { throw new Error("Protected recovery storage is unavailable. No send was started. Retry the same message."); }
      }
      if (!active.current) return;
      await send(command.current.draft, command.current.id);
      try { await recovery?.clear(); }
      catch { throw new Error("Message was accepted, but protected recovery could not be cleared. Retry the same message safely."); }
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
        error.status < 500 &&
        (!recovery || ("code" in error && ["stale_plan", "confirmation_required", "message_blocked", "invalid_input"].includes(String(error.code))))
      ) {
        try { await recovery?.clear(); }
        catch {
          setSendError("The server rejected this message, but protected recovery could not be cleared. Retry the same message.");
          return;
        }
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
      busy.current = false;
      setSending(false);
    }
  }

  if (!ready) return (
    <View className="gap-3 rounded-3xl bg-white p-5">
      <Text accessibilityRole={recoveryError ? "alert" : undefined}>
        {recoveryError
          ? "Protected message recovery could not be loaded. Retry before writing another message."
          : "Checking protected message recovery…"}
      </Text>
      {recoveryError ? <Button label="Retry message recovery" onPress={() => { setRecoveryError(false); setLoadAttempt((value) => value + 1); }} /> : <ActivityIndicator />}
    </View>
  );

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
      {recovery ? <Text className="text-sm leading-5 text-muted">
        Approved sends are protected on this device until their outcome is resolved. An unresolved send is kept across app restarts; retry it before writing another.
      </Text> : null}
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
      {!locked ? <Button secondary label="Done editing" onPress={Keyboard.dismiss} /> : null}
      {body.trim() && !result && !checkError && !locked ? (
        <View className="flex-row items-center gap-3">
          <ActivityIndicator color={colors.forest} />
          <StatusText>Checking your message…</StatusText>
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
          <StatusText
            className="font-semibold text-ink"
          >
            {result.blocked
              ? "Cannot send this wording"
              : result.issues.length
                ? "Review before sending"
                : "Calm and clear"}
          </StatusText>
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
        <StatusText
          className="font-semibold text-forest"
        >
          Message sent
        </StatusText>
      ) : null}
    </View>
  );
}
