import { useRef, useState } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import * as Crypto from "expo-crypto";
import type { components } from "@/api/openapi.gen";
import { APIError, fileShares, listGroups, manageFile } from "@/api/client";
import { useAccount } from "@/features/auth/HostedGate";
import { ActionRow } from "@/ui/ActionRow";
import { Button } from "@/ui/Button";
import { FormField } from "@/ui/FormField";

type Command = components["schemas"]["FileCommand"];
type Record = components["schemas"]["FileRecord"];
export type FileShortcut = "share" | "remove";
type Panel = "closed" | "sharing" | "rename" | "remove" | "revoke";

export function FileActions({
  record,
  initialAction,
  onShare,
}: {
  record: Record;
  initialAction?: FileShortcut;
  onShare?: () => void;
}) {
  const account = useAccount()!;
  const client = useQueryClient();
  const owner = account.user.id === record.ownerId;
  const [panel, setPanel] = useState<Panel>(
    initialAction === "share" ? "sharing" : (initialAction ?? "closed"),
  );
  const [target, setTarget] = useState("");
  const [name, setName] = useState(record.name);
  const [reviewedRevision, setReviewedRevision] = useState(record.revision);
  const [about, setAbout] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [unknown, setUnknown] = useState(false);
  const running = useRef(false);
  const pending = useRef<{ input: Command; key: string } | null>(null);
  const grants = useQuery({
    queryKey: ["file-shares", account.user.id, record.id],
    queryFn: ({ signal }) => fileShares(account.group.id, record.id, signal),
    enabled: owner && panel === "sharing",
  });
  const groups = useQuery({
    queryKey: ["groups", account.user.id],
    queryFn: ({ signal }) => listGroups(signal),
    enabled: owner && panel === "sharing",
  });
  const locked = busy || unknown;
  const families =
    groups.data?.filter(
      (group) =>
        group.kind === "family_setup" &&
        group.id !== record.familyId &&
        !grants.data?.some((grant) => grant.groupId === group.id),
    ) ?? [];
  function review(next: Panel) {
    setReviewedRevision(record.revision);
    setPanel(next);
  }
  async function submit(input?: Command) {
    if (running.current || (input && pending.current)) return;
    if (input) pending.current = { input, key: Crypto.randomUUID() };
    const command = pending.current;
    if (!command) return;
    running.current = true;
    setBusy(true);
    setMessage("");
    try {
      await manageFile(account.group.id, record.id, command.input, command.key);
      pending.current = null;
      setUnknown(false);
      const action = command.input.action;
      setPanel(
        action === "share" || action === "revoke" ? "sharing" : "closed",
      );
      setMessage(
        action === "share"
          ? "Shared with your family."
          : action === "revoke"
            ? "Sharing stopped."
            : action === "rename"
              ? "Name updated."
              : "File deleted.",
      );
      await Promise.all([
        client.invalidateQueries({ queryKey: ["files"] }),
        client.invalidateQueries({
          queryKey: ["file-shares", account.user.id, record.id],
        }),
      ]);
    } catch (error) {
      if (
        error instanceof APIError &&
        [400, 403, 404, 409].includes(error.status)
      ) {
        pending.current = null;
        setUnknown(false);
        setPanel("closed");
        setMessage("The file or family changed. Refresh and try again.");
        await client.invalidateQueries({ queryKey: ["files"] });
      } else {
        setUnknown(true);
        setMessage(
          "The outcome could not be confirmed. Retry the same file action.",
        );
      }
    } finally {
      running.current = false;
      setBusy(false);
    }
  }
  if (!owner && !record.canEdit && !record.canDelete)
    return (
      <Text className="text-sm text-muted">
        {record.familyId
          ? "Shared in your family docket"
          : "Shared by the uploader"}
      </Text>
    );
  return (
    <View className="gap-3">
      {panel === "closed" ? (
        <>
          {owner && record.status === "ready" && !record.familyId ? (
            <Button
              secondary
              label="Share"
              disabled={locked}
              onPress={onShare ?? (() => setPanel("sharing"))}
            />
          ) : null}
          {record.familyId ? (
            <Text className="text-sm text-muted">
              Family docket · shared with this family’s parents
            </Text>
          ) : null}
          <View className="flex-row justify-between">
            {record.canEdit ? (
              <Button
                variant="text"
                label="Rename"
                disabled={locked}
                onPress={() => {
                  setName(record.name);
                  review("rename");
                }}
              />
            ) : null}
            {record.canDelete ? (
              <Button
                variant="text"
                label="Delete"
                disabled={locked}
                onPress={() => review("remove")}
              />
            ) : null}
          </View>
        </>
      ) : null}
      {message ? <Text accessibilityRole="alert">{message}</Text> : null}
      {busy ? (
        <ActivityIndicator accessibilityLabel="Saving file action" />
      ) : null}
      {unknown ? (
        <Button
          label="Retry same file action"
          disabled={busy}
          onPress={() => void submit()}
        />
      ) : null}
      {!unknown && panel === "sharing" && owner ? (
        <>
          {record.familyId ? (
            <Text className="text-sm text-muted">
              Already shared in its family docket.
            </Text>
          ) : null}
          {grants.isPending || groups.isPending ? (
            <ActivityIndicator accessibilityLabel="Loading families" />
          ) : null}
          {grants.isError || groups.isError ? (
            <>
              <Text>Sharing options could not be loaded.</Text>
              <Button
                variant="text"
                label="Retry sharing options"
                onPress={() => {
                  void grants.refetch();
                  void groups.refetch();
                }}
              />
            </>
          ) : null}
          {grants.isSuccess &&
          !grants.isFetching &&
          !grants.data.length &&
          !record.familyId ? (
            <Text className="text-sm text-muted">Not currently shared.</Text>
          ) : null}
          {grants.data
            ?.filter((grant) => grant.groupId !== record.familyId)
            .map((grant) => (
              <View key={grant.groupId} className="gap-1">
                <Text className="font-medium text-ink">
                  Shared with {grant.groupName}
                </Text>
                <Button
                  variant="text"
                  label={`Stop sharing with ${grant.groupName}`}
                  disabled={locked}
                  onPress={() => {
                    setTarget(grant.groupId);
                    review("revoke");
                  }}
                />
              </View>
            ))}
          {!groups.isError && !grants.isError
            ? families.map((family) => (
                <ActionRow
                  key={family.id}
                  label={family.name}
                  accessibilityLabel={`Share with ${family.name}`}
                  disabled={locked || grants.isFetching}
                  onPress={() =>
                    void submit({
                      action: "share",
                      expectedRevision: record.revision,
                      groupId: family.id,
                    })
                  }
                />
              ))
            : null}
          {groups.isSuccess &&
          grants.isSuccess &&
          !families.length &&
          !record.familyId &&
          !grants.data.length ? (
            <Text className="text-base text-muted">
              Create or join a family in Co-parenting to share this file.
            </Text>
          ) : null}
          <Button
            variant="text"
            label={about ? "Hide sharing details" : "About sharing"}
            onPress={() => setAbout(!about)}
          />
          {about ? (
            <Text className="text-sm leading-5 text-muted">
              Family parents can view and download. You keep ownership. Existing
              download links may work for up to 10 minutes after sharing stops;
              saved copies cannot be recalled.
            </Text>
          ) : null}
        </>
      ) : null}
      {!unknown && panel === "rename" ? (
        <>
          <FormField
            label="File name"
            value={name}
            editable={!locked}
            maxLength={200}
            onChangeText={setName}
          />
          <Button
            label="Save file name"
            disabled={locked || !name.trim()}
            onPress={() =>
              void submit({
                action: "rename",
                expectedRevision: reviewedRevision,
                name: name.trim(),
              })
            }
          />
        </>
      ) : null}
      {!unknown && panel === "remove" ? (
        <>
          <Text className="text-base leading-6 text-ink">
            Delete this file from the app for everyone? Saved copies and backups
            follow retention rules. Existing download links may work for up to
            10 minutes.
          </Text>
          <Button
            label="Confirm file removal"
            disabled={locked}
            onPress={() =>
              void submit({
                action: "remove",
                expectedRevision: reviewedRevision,
              })
            }
          />
        </>
      ) : null}
      {!unknown && panel === "revoke" ? (
        <>
          <Text className="text-base leading-6 text-ink">
            Stop this family’s access? Existing download links may work for up
            to 10 minutes.
          </Text>
          <Button
            label="Confirm stop sharing"
            disabled={locked}
            onPress={() =>
              void submit({
                action: "revoke",
                expectedRevision: reviewedRevision,
                groupId: target,
              })
            }
          />
        </>
      ) : null}
      {!unknown && ["rename", "remove", "revoke"].includes(panel) ? (
        <Button
          variant="text"
          label="Cancel file action"
          disabled={locked}
          onPress={() =>
            setPanel(initialAction === "share" ? "sharing" : "closed")
          }
        />
      ) : null}
    </View>
  );
}
