import { useState } from "react";
import { Text, ScrollView, View, ActivityIndicator } from "react-native";
import { router } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import type { components } from "@/api/openapi.gen";
import {
  getAuthorityPolicy,
  listAccessReviews,
  listReviewedChildren,
  requestAccessReview,
  consentAccessReview,
  cancelAccessReview,
  appealAccessReview,
  saveReviewedChild,
} from "@/api/client";
import { useAccount } from "@/features/auth/HostedGate";
import { Screen } from "@/ui/Screen";
import { Button } from "@/ui/Button";
import { Checkbox } from "@/ui/Checkbox";
import { Choice } from "@/ui/Choice";
import { FormField } from "@/ui/FormField";
import { useReviewCommand } from "./useReviewCommand";
type Schema = components["schemas"];
export function FamilyAccessScreen() {
  const account = useAccount();
  return (
    <Screen title="Child profile access" onBack={() => router.back()}>
      {account?.group.kind === "family_setup" ? (
        <ParentReviews
          key={`${account.user.id}:${account.group.id}`}
          family={account.group.id}
          name={account.group.name}
        />
      ) : (
        <Text className="p-6">
          Select a restricted family setup in Workspaces first. Care authority
          remains unavailable.
        </Text>
      )}
    </Screen>
  );
}
function ParentReviews({ family, name }: { family: string; name: string }) {
  const policy = useQuery({
    queryKey: ["authority-policy"],
    queryFn: ({ signal }) => getAuthorityPolicy(signal),
  });
  const cases = useQuery({
    queryKey: ["access-reviews", family],
    queryFn: ({ signal }) => listAccessReviews(family, signal),
    refetchInterval: 30000,
  });
  const children = useQuery({
    queryKey: ["reviewed-children", family],
    queryFn: ({ signal }) => listReviewedChildren(family, signal),
    refetchInterval: 30000,
  });
  const [selected, setSelected] = useState<string | null>(null),
    [consent, setConsent] = useState<string | null>(null),
    [confirmed, setConfirmed] = useState<string | null>(null),
    [reason, setReason] = useState<
      Schema["AccessReviewAppealInput"]["reason"] | null
    >(null);
  const refresh = async () => {
    const results = await Promise.all([
      cases.refetch(),
      children.refetch(),
      policy.refetch(),
    ]);
    if (results.some((r) => r.isError)) throw new Error("readback unavailable");
    setConsent(null);
    setConfirmed(null);
  };
  const command = useReviewCommand(refresh);
  const disabled = command.busy || command.pending;
  const c = cases.data?.items.find((r) => r.id === selected);
  const terms = policy.data
    ? {
        policyVersion: policy.data.version,
        policyHash: policy.data.contentHash,
      }
    : null;
  const consentScope = `${selected ?? "new"}:${c?.revision ?? 0}:${terms?.policyHash ?? ""}`;
  const currentConsent =
    consent === consentScope && terms !== null && !disabled;
  return (
    <ScrollView
      contentContainerStyle={{ padding: 20, gap: 16 }}
      keyboardShouldPersistTaps="handled"
    >
      <Text accessibilityRole="header" className="text-xl font-semibold">
        {name}
      </Text>
      <Text>
        Use synthetic data. Each request expires after 48 hours, including staff
        approval. A fresh request needs both parents’ consent again. In-app
        notifications show status updates; open this screen for current status.
        Neither a request nor expiry changes an existing grant. No care
        authority is granted.
      </Text>
      <Button
        secondary
        label="Reload current status"
        disabled={command.busy}
        onPress={() => {
          void refresh().catch(() => {});
        }}
      />
      {command.message ? (
        <Text accessibilityRole="alert">{command.message}</Text>
      ) : null}
      {command.expired ? (
        <Button
          secondary
          label="Acknowledge expired request and reload"
          disabled={command.busy}
          onPress={() => {
            void command.acknowledgeExpiry();
          }}
        />
      ) : null}
      {command.pending ? (
        <Button
          label="Retry the same review command"
          disabled={command.busy}
          onPress={() => {
            void command.execute();
          }}
        />
      ) : null}
      {policy.isPending || cases.isPending || children.isPending ? (
        <ActivityIndicator accessibilityLabel="Loading review setup" />
      ) : null}
      {policy.isError || cases.isError || children.isError ? (
        <Text accessibilityRole="alert">
          Review setup could not be loaded. Reload current status; access has
          not been confirmed.
        </Text>
      ) : null}
      {cases.data?.items.map((review) => (
        <View key={review.id} className="gap-2 rounded-xl bg-white p-4">
          <Text>
            {review.caseReference} · {review.status.replaceAll("_", " ")} ·
            request expires {new Date(review.expiresAt).toLocaleString()}
          </Text>
          <Text>
            Requester consent:{" "}
            {review.requesterConsented ? "recorded" : "pending"}. Other parent
            consent: {review.otherConsented ? "recorded" : "pending"}.
          </Text>
          <Button
            secondary
            label={`Review ${review.caseReference}`}
            disabled={disabled}
            onPress={() => {
              setSelected(review.id);
              setConsent(null);
              setConfirmed(null);
              setReason(null);
            }}
          />
        </View>
      ))}
      {cases.data && cases.data.items.length === 0 ? (
        <Text>
          No requests yet. Invite and wait for the other parent to join before
          requesting review.
        </Text>
      ) : null}
      {c ? (
        <Text accessibilityRole="header">
          Reviewing {c.caseReference} · {c.status.replaceAll("_", " ")}
        </Text>
      ) : null}
      {policy.data ? (
        <>
          <Text accessibilityRole="header">{policy.data.title}</Text>
          <Text>{policy.data.text}</Text>
          <Checkbox
            label="I consent to this review using my own account"
            checked={consent === consentScope}
            disabled={disabled}
            onChange={(value) => setConsent(value ? consentScope : null)}
          />
        </>
      ) : null}
      {c?.canConsent ? (
        <Button
          label="Consent to this request"
          disabled={!currentConsent}
          onPress={() => {
            if (terms)
              void command.execute((key) =>
                consentAccessReview(
                  c.id,
                  { ...terms, consented: true, expectedRevision: c.revision },
                  key,
                ),
              );
          }}
        />
      ) : null}
      {c?.canCancel ? (
        <>
          <Checkbox
            label="I confirm withdrawal stops this pending review only"
            checked={confirmed === consentScope}
            disabled={disabled}
            onChange={(value) => setConfirmed(value ? consentScope : null)}
          />
          <Button
            secondary
            label="Withdraw pending review"
            disabled={disabled || confirmed !== consentScope}
            onPress={() => {
              void command.execute((key) =>
                cancelAccessReview(
                  c.id,
                  { confirmed: true, expectedRevision: c.revision },
                  key,
                ),
              );
            }}
          />
        </>
      ) : null}
      {c?.canAppeal ? (
        <>
          <Text>
            An appeal leaves existing access unchanged while a different pair
            reviews it. The other parent must also consent.
          </Text>
          {(
            [
              ["scope_disputed", "Scope disputed"],
              ["process_error", "Process error"],
              ["new_information", "New information"],
              ["safety_concern", "Safety concern"],
            ] as const
          ).map(([value, label]) => (
            <Choice
              key={value}
              label={label}
              selected={reason === value}
              disabled={disabled}
              onPress={() => setReason(value)}
            />
          ))}
          <Button
            label="Request independent appeal"
            disabled={!currentConsent || !reason}
            onPress={() => {
              if (reason)
                void command.execute((key) =>
                  appealAccessReview(
                    c.id,
                    { confirmed: true, expectedRevision: c.revision, reason },
                    key,
                  ),
                );
            }}
          />
        </>
      ) : null}
      {c &&
      ["expired", "denied", "approved", "cancelled"].includes(c.status) ? (
        <Button
          label="Request a fresh review for this child profile"
          disabled={!currentConsent}
          onPress={() => {
            if (terms)
              void command.execute((key) =>
                requestAccessReview(
                  family,
                  { ...terms, consented: true, childId: c.childId },
                  key,
                ),
              );
          }}
        />
      ) : null}
      {c ? (
        <Button
          secondary
          label="Review a new child profile"
          disabled={disabled}
          onPress={() => {
            setSelected(null);
            setConsent(null);
          }}
        />
      ) : null}
      {!c ? (
        <Button
          label="Request a child profile review"
          disabled={!currentConsent || cases.isError || !cases.data}
          onPress={() => {
            if (terms)
              void command.execute((key) =>
                requestAccessReview(family, { ...terms, consented: true }, key),
              );
          }}
        />
      ) : null}
      {children.data?.children.map((child) => (
        <ChildEditor
          key={`${child.id}:${child.revision}:${child.accessRevision}`}
          child={child}
          refresh={refresh}
        />
      ))}
    </ScrollView>
  );
}
function ChildEditor({
  child,
  refresh,
}: {
  child: Schema["ReviewedChildProfile"];
  refresh: () => Promise<unknown>;
}) {
  const [name, setName] = useState(child.preferredName ?? ""),
    [confirmed, setConfirmed] = useState(false);
  const command = useReviewCommand(refresh);
  const disabled = command.busy || command.pending;
  return (
    <View className="gap-3 rounded-xl bg-white p-4">
      <Text>
        Reviewed child profile · access expires{" "}
        {new Date(child.accessExpiresAt).toLocaleString()}
      </Text>
      <FormField
        label="Child preferred name"
        value={name}
        onChangeText={setName}
        editable={!disabled}
        maxLength={80}
      />
      <Text>
        Preferred name only. No birth year, date of birth or child login. Both
        authorised parents can read this name.
      </Text>
      <Checkbox
        label="I confirm sharing this preferred name with both authorised parents"
        checked={confirmed}
        disabled={disabled}
        onChange={setConfirmed}
      />
      {command.message ? (
        <Text accessibilityRole="alert">{command.message}</Text>
      ) : null}
      {command.expired ? (
        <Button
          secondary
          label="Acknowledge expired request and reload"
          disabled={command.busy}
          onPress={() => {
            void command.acknowledgeExpiry();
          }}
        />
      ) : null}
      <Button
        label={
          command.pending
            ? "Retry the same profile save"
            : "Save preferred name"
        }
        disabled={
          command.busy || (!command.pending && (!confirmed || !name.trim()))
        }
        onPress={() => {
          void command.execute(
            command.pending
              ? undefined
              : (key) =>
                  saveReviewedChild(
                    child.id,
                    {
                      preferredName: name.trim(),
                      confirmedShare: true,
                      expectedRevision: child.revision,
                      accessRevision: child.accessRevision,
                    },
                    key,
                  ),
          );
        }}
      />
    </View>
  );
}
