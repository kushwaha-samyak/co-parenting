import { useRef, useState } from "react";
import { Text, View } from "react-native";
import * as Crypto from "expo-crypto";
import type { components } from "@/api/openapi.gen";
import { APIError, createFamilySetup } from "@/api/client";
import { Button } from "@/ui/Button";
import { FormField } from "@/ui/FormField";

type Group = components["schemas"]["Group"];
export function CreateFamilyForm({
  onCreated,
  onCancel,
}: {
  onCreated: (group: Group) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState("");
  const [key, setKey] = useState(() => Crypto.randomUUID());
  const [pending, setPending] = useState<{
    name: string;
    key: string;
  } | null>(null);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const running = useRef(false);
  const subject = "family setup";
  async function submit() {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setError("");
    const command = pending ?? { name: name.trim(), key };
    setPending(command);
    try {
      const group = await createFamilySetup(command.name, command.key);
      setPending(null);
      onCreated(group);
    } catch (e) {
      if (
        !pending &&
        e instanceof APIError &&
        [400, 401, 403, 404, 413, 422].includes(e.status)
      )
        setPending(null);
      setError(
        e instanceof Error
          ? e.message
          : "Creation could not be confirmed. Retry the same request.",
      );
    } finally {
      running.current = false;
      setBusy(false);
    }
  }
  return (
    <View className="gap-4">
      <Text accessibilityRole="header" className="text-xl font-semibold">
        Create your {subject}
      </Text>
      <Text>
        Each parent uses their own account. Child profiles need a separate
        review; care remains unavailable. Joining does not verify legal or
        contact rights, and neither parent can remove the other.
      </Text>
      <FormField
        label={`New ${subject} name`}
        hint="Choose a short name you will both recognise. Do not include a child’s name or address."
        value={name}
        editable={!busy && !pending}
        maxLength={120}
        onChangeText={(value) => {
          if (pending) return;
          setName(value);
          setKey(Crypto.randomUUID());
        }}
      />
      {error ? <Text accessibilityRole="alert">{error}</Text> : null}
      {pending ? (
        <Text accessibilityRole="alert">
          Creation of {pending.name} is not yet confirmed. Retry before leaving
          this screen to recover the original result. It may already exist;
          starting another request could create a duplicate.
        </Text>
      ) : null}
      <Button
        label={pending ? `Retry ${subject} creation` : `Create ${subject}`}
        disabled={busy || !name.trim()}
        onPress={() => {
          void submit();
        }}
      />
      <Button
        secondary
        label="Cancel creation"
        disabled={busy || !!pending}
        onPress={onCancel}
      />
    </View>
  );
}
