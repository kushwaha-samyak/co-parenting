import { useState } from "react";
import { Text, ScrollView, View, ActivityIndicator } from "react-native";
import { router } from "expo-router";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import type { components } from "@/api/openapi.gen";
import {
  getReviewerAccess,
  listReviewQueue,
  getStaffReview,
  getAuthorityPolicy,
  claimAccessReview,
  proposeAccessReview,
  decideAccessReview,
} from "@/api/client";
import { useAccount } from "@/features/auth/HostedGate";
import { Screen } from "@/ui/Screen";
import { Button } from "@/ui/Button";
import { Checkbox } from "@/ui/Checkbox";
import { Choice } from "@/ui/Choice";
import { DateField } from "@/ui/DateField";
import { TimeField } from "@/ui/TimeField";
import { FormField } from "@/ui/FormField";
import { useReviewCommand } from "./useReviewCommand";
type Schema = components["schemas"];
export function ReviewerScreen() {
  const account = useAccount();
  return (
    <Screen title="Staff review workspace" onBack={() => router.back()}>
      {account ? (
        <Reviewer key={`${account.user.id}:${account.group.id}`} />
      ) : (
        <Text>Sign in to check your appointed role.</Text>
      )}
    </Screen>
  );
}
function Reviewer() {
  const access = useQuery({
    queryKey: ["reviewer-access"],
    queryFn: ({ signal }) => getReviewerAccess(signal),
  });
  const enabled = !!(access.data?.canReview || access.data?.canApprove);
  const policy = useQuery({
    queryKey: ["authority-policy"],
    queryFn: ({ signal }) => getAuthorityPolicy(signal),
    enabled,
  });
  const queue = useInfiniteQuery({
    queryKey: ["reviewer-queue"],
    initialPageParam: "",
    queryFn: ({ pageParam, signal }) => listReviewQueue(pageParam, signal),
    getNextPageParam: (page) => page.nextCursor,
    enabled,
    refetchInterval: 30000,
  });
  const [selected, setSelected] = useState<string | null>(null);
  const detail = useQuery({
    queryKey: ["staff-review", selected],
    queryFn: ({ signal }) => getStaffReview(selected!, signal),
    enabled: enabled && !!selected,
  });
  const refresh = async () => {
    const results = await Promise.all([
      access.refetch(),
      queue.refetch(),
      ...(selected ? [detail.refetch()] : []),
    ]);
    if (results.some((r) => r.isError)) throw new Error("readback unavailable");
  };
  const command = useReviewCommand(refresh);
  const disabled = command.busy || command.pending;
  if (access.isPending)
    return <ActivityIndicator accessibilityLabel="Checking staff role" />;
  if (access.isError)
    return (
      <>
        <Text>Staff role could not be checked.</Text>
        <Button
          label="Retry role check"
          onPress={() => {
            void access.refetch();
          }}
        />
      </>
    );
  if (!enabled)
    return (
      <Text className="p-6">
        This account has no appointed reviewer or approver role.
      </Text>
    );
  return (
    <ScrollView
      contentContainerStyle={{ padding: 20, gap: 16 }}
      keyboardShouldPersistTaps="handled"
    >
      <Text>
        Use the approved external verification channel. Do not enter legal
        documents, allegations, addresses or child details. Only a different
        appointed approver can confirm a proposal. Requests expire 48 hours
        after creation.
      </Text>
      <Button
        secondary
        label="Reload review queue"
        disabled={command.busy}
        onPress={() => {
          void refresh().catch(() => {});
        }}
      />
      {queue.isPending ? (
        <ActivityIndicator accessibilityLabel="Loading review queue" />
      ) : null}
      {queue.isError || policy.isError ? (
        <Text accessibilityRole="alert">
          Review queue or policy unavailable. Reload before continuing.
        </Text>
      ) : null}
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
      {queue.data?.pages
        .flatMap((page) => page.items)
        .map((item) => (
          <View key={item.id} className="gap-2 rounded-xl bg-white p-4">
            <Text>
              {item.caseReference} · {item.status.replaceAll("_", " ")}
              {item.appeal ? " · independent appeal" : ""}
            </Text>
            {item.assignedToMe ? (
              <Button
                label={`Open assigned ${item.caseReference}`}
                disabled={disabled}
                onPress={() => setSelected(item.id)}
              />
            ) : null}
            {item.canClaim && policy.data ? (
              <Claim
                key={`${item.id}:${item.revision}:${policy.data.contentHash}`}
                item={item}
                policy={policy.data}
                disabled={disabled}
                run={command.execute}
              />
            ) : null}
          </View>
        ))}
      {queue.data?.pages.every((page) => page.items.length === 0) ? (
        <Text>
          No eligible requests. Missing parent consent or an expired request
          never enters this queue.
        </Text>
      ) : null}
      {queue.hasNextPage ? (
        <Button
          label="Load more reviews"
          disabled={queue.isFetchingNextPage || disabled}
          onPress={() => {
            void queue.fetchNextPage();
          }}
        />
      ) : null}
      {selected && detail.isPending ? (
        <ActivityIndicator accessibilityLabel="Loading assigned review" />
      ) : null}
      {selected && detail.isError ? (
        <Text accessibilityRole="alert">
          This assigned case is unavailable or your role changed. Reload current
          status.
        </Text>
      ) : null}
      {detail.data && !detail.isError ? (
        <ReviewDetail
          key={`${detail.data.review.id}:${detail.data.review.revision}`}
          detail={detail.data}
          refresh={refresh}
        />
      ) : null}
    </ScrollView>
  );
}
function Claim({
  item,
  policy,
  disabled,
  run,
}: {
  item: Schema["ReviewerQueueItem"];
  policy: Schema["AuthorityReviewPolicy"];
  disabled: boolean;
  run: (fn: (key: string) => Promise<unknown>) => Promise<void>;
}) {
  const [confirmed, setConfirmed] = useState(false);
  return (
    <>
      <Text>{policy.text}</Text>
      <Checkbox
        label={`I confirm no conflict and accept the ${item.claimDuty} duty for ${item.caseReference}`}
        checked={confirmed}
        disabled={disabled}
        onChange={setConfirmed}
      />
      <Button
        label={`Claim ${item.caseReference} as ${item.claimDuty}`}
        disabled={disabled || !confirmed}
        onPress={() => {
          void run((key) =>
            claimAccessReview(
              item.id,
              {
                confirmed: true,
                expectedRevision: item.revision,
                policyVersion: policy.version,
                policyHash: policy.contentHash,
                duty: item.claimDuty,
              },
              key,
            ),
          );
        }}
      />
    </>
  );
}
function ReviewDetail({
  detail,
  refresh,
}: {
  detail: Schema["StaffAccessReview"];
  refresh: () => Promise<unknown>;
}) {
  const [outcome, setOutcome] = useState<
      Schema["AccessReviewProposalInput"]["decision"] | null
    >(null),
    [reason, setReason] = useState<
      Schema["AccessReviewProposalInput"]["reason"] | null
    >(null),
    [reference, setReference] = useState(""),
    [expiryDate, setExpiryDate] = useState(""),
    [expiryTime, setExpiryTime] = useState(""),
    [openedAt] = useState(() => Date.now());
  const utcDay = (days: number) =>
    new Date(openedAt + days * 86400000).toISOString().slice(0, 10);
  const [checks, setChecks] = useState({
    identityChecked: false,
    authorityChecked: false,
    contactChecked: false,
    jurisdictionChecked: false,
    minimisationChecked: false,
  });
  const [confirmed, setConfirmed] = useState(false);
  const command = useReviewCommand(refresh),
    disabled = command.busy || command.pending;
  const checkNames = {
    identityChecked: "Identity checked externally",
    authorityChecked: "Authority scope checked externally",
    contactChecked: "Contact restrictions checked externally",
    jurisdictionChecked: "Jurisdiction checked externally",
    minimisationChecked: "Evidence and data minimisation checked",
  };
  const reasons =
    outcome === "approve_access"
      ? ["scope_confirmed"]
      : outcome === "uphold"
        ? ["uphold"]
        : [
            "evidence_incomplete",
            "unsupported_scope",
            "contact_restricted",
            "not_authorised",
          ];
  return (
    <View className="gap-3 rounded-xl bg-white p-4">
      <Text accessibilityRole="header">
        {detail.review.caseReference} · {detail.familyName}
      </Text>
      {detail.participants.map((person) => (
        <Text key={person.id}>
          {person.name || "Name unavailable"} · {person.email}
        </Text>
      ))}
      <Text>
        Request expires {new Date(detail.review.expiresAt).toLocaleString()}.
        Existing access revision: {detail.accessRevision}.
      </Text>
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
          label="Retry the same case command"
          disabled={command.busy}
          onPress={() => {
            void command.execute();
          }}
        />
      ) : null}
      {detail.canPropose ? (
        <>
          {(
            [
              "approve_access",
              "deny_access",
              ...(detail.review.appealOf ? ["uphold"] : []),
            ] as Schema["AccessReviewProposalInput"]["decision"][]
          ).map((value) => (
            <Choice
              key={value}
              label={value.replaceAll("_", " ")}
              selected={outcome === value}
              disabled={disabled}
              onPress={() => {
                setOutcome(value);
                setReason(null);
                setConfirmed(false);
              }}
            />
          ))}
          {outcome
            ? reasons.map((value) => (
                <Choice
                  key={value}
                  label={value.replaceAll("_", " ")}
                  selected={reason === value}
                  disabled={disabled}
                  onPress={() =>
                    setReason(
                      value as Schema["AccessReviewProposalInput"]["reason"],
                    )
                  }
                />
              ))
            : null}
          <FormField
            label="Opaque external verification reference"
            value={reference}
            onChangeText={setReference}
            editable={!disabled}
            maxLength={80}
          />
          {outcome === "approve_access" ? (
            <>
              <Text className="text-sm text-muted">
                Access ends at this UTC date and time, within 90 days. No
                default is applied.
              </Text>
              <DateField
                label="Access expiry date"
                value={expiryDate}
                minimumDate={utcDay(0)}
                maximumDate={utcDay(90)}
                disabled={disabled}
                onChange={setExpiryDate}
              />
              <TimeField
                label="Access expiry time"
                zone="UTC"
                value={expiryTime}
                disabled={disabled}
                onChange={setExpiryTime}
              />
            </>
          ) : null}
          {(Object.keys(checks) as (keyof typeof checks)[]).map((key) => (
            <Checkbox
              key={key}
              label={checkNames[key]}
              checked={checks[key]}
              disabled={disabled}
              onChange={(value) => setChecks({ ...checks, [key]: value })}
            />
          ))}
          <Checkbox
            label="I confirm this scoped proposal; a different approver must decide"
            checked={confirmed}
            disabled={disabled}
            onChange={setConfirmed}
          />
          <Button
            label="Submit review proposal"
            disabled={
              disabled ||
              !confirmed ||
              !outcome ||
              !reason ||
              !reference ||
              (outcome === "approve_access" &&
                (!Object.values(checks).every(Boolean) ||
                  !expiryDate ||
                  !expiryTime))
            }
            onPress={() => {
              if (outcome && reason)
                void command.execute((key) =>
                  proposeAccessReview(
                    detail.review.id,
                    {
                      ...checks,
                      confirmed: true,
                      expectedRevision: detail.review.revision,
                      decision: outcome,
                      reason,
                      verificationReference: reference,
                      ...(outcome === "approve_access"
                        ? { expiresAt: `${expiryDate}T${expiryTime}:00Z` }
                        : {}),
                    },
                    key,
                  ),
                );
            }}
          />
        </>
      ) : null}
      {detail.proposal ? (
        <>
          <Text>
            Proposal: {detail.proposal.decision.replaceAll("_", " ")} ·{" "}
            {detail.proposal.reason.replaceAll("_", " ")}
          </Text>
          <Text>
            External reference: {detail.proposal.verificationReference}. Checks:{" "}
            {detail.proposal.checksPassed ? "passed" : "incomplete"}. Access
            expiry: {detail.proposal.expiresAt ?? "no new grant"}.
          </Text>
        </>
      ) : null}
      {detail.canDecide ? (
        <>
          <Text>
            Review the proposal and externally verify its evidence and your
            independence. This affects this child’s profile only; care remains
            unavailable.
          </Text>
          <Checkbox
            label="I independently confirm this proposal and its current access revision"
            checked={confirmed}
            disabled={disabled}
            onChange={setConfirmed}
          />
          <Button
            label="Confirm independent decision"
            disabled={disabled || !confirmed}
            onPress={() => {
              void command.execute((key) =>
                decideAccessReview(
                  detail.review.id,
                  {
                    confirmed: true,
                    expectedRevision: detail.review.revision,
                    expectedAccessRevision: detail.accessRevision,
                  },
                  key,
                ),
              );
            }}
          />
        </>
      ) : null}
    </View>
  );
}
