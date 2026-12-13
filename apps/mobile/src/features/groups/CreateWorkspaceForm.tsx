import { useRef, useState } from "react";
import { Text, View } from "react-native";
import * as Crypto from "expo-crypto";
import type { components } from "@/api/openapi.gen";
import { APIError, createFamilySetup, createGroup } from "@/api/client";
import { Button } from "@/ui/Button";
import { Choice } from "@/ui/Choice";
import { FormField } from "@/ui/FormField";

export type CreationKind = "workspace" | "family_setup";
type Group = components["schemas"]["Group"];
export function CreateWorkspaceForm({
  initialKind,
  onCreated,
  onCancel,
}: {
  initialKind: CreationKind;
  onCreated: (group: Group) => void;
  onCancel: () => void;
}) {
  const [kind, setKind] = useState(initialKind),
    [name, setName] = useState("");
  const [key, setKey] = useState(() => Crypto.randomUUID());
  const [pending, setPending] = useState<{
    name: string;
    kind: CreationKind;
    key: string;
  } | null>(null);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const running = useRef(false);
  const subject =
    (pending?.kind ?? kind) === "family_setup" ? "family setup" : "workspace";
  async function submit() {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setError("");
    const command = pending ?? { name: name.trim(), kind, key };
    setPending(command);
    try {
      const create =
        command.kind === "family_setup" ? createFamilySetup : createGroup;
      const group = await create(command.name, command.key);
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
      <Choice
        label="Family (two parents)"
        selected={kind === "family_setup"}
        disabled={busy || !!pending}
        onPress={() => {
          setKind("family_setup");
          setKey(Crypto.randomUUID());
        }}
      />
      <Choice
        label="Workspace"
        selected={kind === "workspace"}
        disabled={busy || !!pending}
        onPress={() => {
          setKind("workspace");
          setKey(Crypto.randomUUID());
        }}
      />
      <Text>
        {kind === "family_setup"
          ? "Each parent uses their own account. Child profiles need a separate review; care remains unavailable. Joining does not verify legal or contact rights, and neither parent can remove the other."
          : "A workspace is for shared records. It does not establish a family or parental authority. Files stay private until explicitly shared."}
      </Text>
      <FormField
        label={`New ${subject} name`}
        hint={
          kind === "family_setup"
            ? "Choose a short name you will both recognise. Do not include a child’s name or address."
            : "Choose a short, recognisable name."
        }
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
