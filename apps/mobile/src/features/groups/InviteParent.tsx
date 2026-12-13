import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import * as Crypto from "expo-crypto";
import { APIError, inviteParent, searchParents } from "@/api/client";
import type { components } from "@/api/openapi.gen";
import { Button } from "@/ui/Button";
import { Checkbox } from "@/ui/Checkbox";
import { FormField } from "@/ui/FormField";

type Match = components["schemas"]["ParentMatch"];
type Input = components["schemas"]["InvitationInput"];
type Invitation = components["schemas"]["Invitation"];
export function InviteParent({
  groupId,
  groupName,
  onInvited,
  onCancel,
}: {
  groupId: string;
  groupName: string;
  onCancel: () => void;
  onInvited: (invitation: Invitation) => void | Promise<void>;
}) {
  const [query, setQuery] = useState("");
  const [debounced, setDebounced] = useState("");
  const [selected, setSelected] = useState<Match | null>(null);
  const [sendEmail, setSendEmail] = useState(true);
  const [attempted, setAttempted] = useState(false);
  const [review, setReview] = useState<Input | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const command = useRef(Crypto.randomUUID());
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(query.trim()), 300);
    return () => clearTimeout(timer);
  }, [query]);
  const results = useQuery({
    queryKey: ["parent-search", debounced],
    queryFn: ({ signal }) => searchParents(debounced, signal),
    enabled: debounced.length >= 3 && !selected && !review,
    staleTime: 0,
    gcTime: 0,
  });
  const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(query.trim());
  async function submit() {
    if (!review) return;
    setAttempted(true);
    setBusy(true);
    setError("");
    try {
      const invitation = await inviteParent(groupId, review, command.current);
      await onInvited(invitation);
      setAttempted(false);
      setReview(null);
      setQuery("");
      setSelected(null);
      command.current = Crypto.randomUUID();
    } catch (e) {
      if (
        !attempted &&
        e instanceof APIError &&
        [400, 401, 403, 404, 413, 422].includes(e.status)
      )
        setAttempted(false);
      setError(
        e instanceof Error
          ? e.message
          : "The invitation could not be confirmed. Retry the same invitation.",
      );
    } finally {
      setBusy(false);
    }
  }
  if (review)
    return (
      <View className="gap-3">
        <Text accessibilityRole="header" className="text-xl font-semibold">
          Review invitation
        </Text>
        <Text>
          Invite{" "}
          {selected
            ? `${selected.name || "Registered parent"} (${selected.emailHint})`
            : query.trim()}{" "}
          to {groupName}?
        </Text>
        <Text>
          {review.sendEmail
            ? "An invitation email will be queued from Common Ground. Inbox delivery is not confirmed."
            : "The invitation will appear when they sign in. No email will be sent."}{" "}
          They must accept before joining. Their documents stay private until
          explicitly shared.
        </Text>
        {error ? <Text accessibilityRole="alert">{error}</Text> : null}
        {attempted ? (
          <Text>
            The original invitation may already exist. Retry the same invitation
            to recover its result.
          </Text>
        ) : null}
        <Button
          label={attempted ? "Retry same invitation" : "Send invitation"}
          disabled={busy}
          onPress={() => {
            void submit();
          }}
        />
        <Button
          secondary
          label="Edit invitation"
          disabled={busy || attempted}
          onPress={() => {
            setReview(null);
            setError("");
          }}
        />
        <Button
          secondary
          label="Cancel invitation"
          disabled={busy || attempted}
          onPress={onCancel}
        />
      </View>
    );
  return (
    <View className="gap-3">
      <Text accessibilityRole="header" className="text-xl font-semibold">
        Invite to {groupName}
      </Text>
      <FormField
        label="Co-parent’s name or email"
        hint="Search by name (at least three characters), or enter their exact Google email."
        value={query}
        editable={!busy}
        autoCapitalize="none"
        onChangeText={(value) => {
          setQuery(value);
          setSelected(null);
          command.current = Crypto.randomUUID();
          setError("");
        }}
      />
      {selected ? (
        <Text>
          Selected: {selected.name || "Registered parent"} ·{" "}
          {selected.emailHint}
        </Text>
      ) : null}
      {!selected && debounced === query.trim() && debounced.length >= 3 ? (
        <>
          {results.isFetching ? (
            <ActivityIndicator accessibilityLabel="Searching parents" />
          ) : null}
          {results.isError ? (
            <>
              <Text>
                Parent search is unavailable. Retry, or use their exact email.
              </Text>
              <Button
                secondary
                label="Retry parent search"
                onPress={() => {
                  void results.refetch();
                }}
              />
            </>
          ) : null}
          {results.data?.map((parent) => (
            <Button
              key={parent.id}
              secondary
              label={`Select ${parent.name || "Registered parent"}, ${parent.emailHint}`}
              onPress={() => {
                setSelected(parent);
                command.current = Crypto.randomUUID();
              }}
            />
          ))}
          {!results.isFetching && results.data?.length === 0 ? (
            <Text>
              No matching registered parents. Enter their exact email to invite
              them.
            </Text>
          ) : null}
        </>
      ) : null}
      <Checkbox
        label="Send an invitation email"
        checked={sendEmail}
        onChange={(value) => {
          setSendEmail(value);
          command.current = Crypto.randomUUID();
        }}
      />
      <Button
        label="Review invitation"
        disabled={!selected && !validEmail}
        onPress={() => {
          setReview(
            selected
              ? { recipientId: selected.id, sendEmail }
              : { email: query.trim(), sendEmail },
          );
          setError("");
        }}
      />
      <Button
        secondary
        label="Cancel invitation"
        disabled={busy}
        onPress={onCancel}
      />
    </View>
  );
}
