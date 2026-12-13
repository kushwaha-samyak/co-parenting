import { useRef, useState } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import * as Crypto from "expo-crypto";
import type { components } from "@/api/openapi.gen";
import { APIError, fileShares, listGroups, manageFile } from "@/api/client";
import { useAccount } from "@/features/auth/HostedGate";
import { Button } from "@/ui/Button";
import { Checkbox } from "@/ui/Checkbox";
import { FormField } from "@/ui/FormField";

type Command = components["schemas"]["FileCommand"];
type Record = components["schemas"]["FileRecord"];
export function FileActions({ record }: { record: Record }) {
  const account = useAccount()!;
  const client = useQueryClient();
  const owner = account.user.id === record.ownerId;
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<Command["action"] | "">("");
  const [target, setTarget] = useState("");
  const [name, setName] = useState(record.name);
  const [reviewedRevision, setReviewedRevision] = useState(record.revision);
  const [edit, setEdit] = useState(false);
  const [remove, setRemove] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const pending = useRef<{ input: Command; key: string } | null>(null);
  const [unknown, setUnknown] = useState(false);
  const grants = useQuery({
    queryKey: ["file-shares", account.user.id, record.id],
    queryFn: ({ signal }) => fileShares(account.group.id, record.id, signal),
    enabled: open && owner,
  });
  const groups = useQuery({
    queryKey: ["groups"],
    queryFn: ({ signal }) => listGroups(signal),
    enabled: open && owner,
  });
  function review(action: Command["action"]) {
    setReviewedRevision(record.revision);
    setMode(action);
  }
  async function submit(input?: Command) {
    if (input && !pending.current)
      pending.current = { input, key: Crypto.randomUUID() };
    const command = pending.current;
    if (!command || busy) return;
    setBusy(true);
    setMessage("");
    try {
      await manageFile(account.group.id, record.id, command.input, command.key);
      pending.current = null;
      setUnknown(false);
      setMode("");
      setMessage("File action saved.");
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
        setMode("");
        setMessage(
          "The file or its permissions changed. Refresh and review before trying again.",
        );
        await client.invalidateQueries({ queryKey: ["files"] });
        await grants.refetch();
      } else {
        setUnknown(true);
        setMessage(
          "The outcome could not be confirmed. Retry the same file action.",
        );
      }
    } finally {
      setBusy(false);
    }
  }
  if (!owner && !record.canEdit && !record.canDelete)
    return <Text>View only · shared by the file owner</Text>;
  const locked = busy || unknown;
  return (
    <View className="gap-3">
      <Text>
        {owner
          ? "You own this file · sharing is controlled by you"
          : `Shared with you${record.canEdit ? " · can rename" : ""}${record.canDelete ? " · can remove" : ""}`}
      </Text>
      <Button
        secondary
        label={`Manage ${record.name}`}
        disabled={locked}
        onPress={() => setOpen(!open)}
      />
      {message ? <Text accessibilityRole="alert">{message}</Text> : null}
      {busy ? (
        <ActivityIndicator accessibilityLabel="Saving file action" />
      ) : null}
      {unknown ? (
        <Button
          label="Retry same file action"
          disabled={busy}
          onPress={() => {
            void submit();
          }}
        />
      ) : null}
      {open && !unknown ? (
        <View className="gap-3">
          <Text>
            Sharing never transfers ownership. Existing download links can
            remain usable for up to 10 minutes after access changes. Already
            downloaded copies cannot be recalled.
          </Text>
          {owner ? (
            <>
              {grants.isPending || groups.isPending ? (
                <ActivityIndicator accessibilityLabel="Loading sharing options" />
              ) : null}
              {grants.isError || groups.isError ? (
                <>
                  <Text>Sharing options could not be loaded.</Text>
                  <Button
                    secondary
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
              grants.data?.length === 0 ? (
                <Text>Not currently shared.</Text>
              ) : null}
              {grants.data?.map((grant) => (
                <View key={grant.groupId} className="gap-2">
                  <Text>
                    Shared with {grant.groupName} · view
                    {grant.canEdit ? ", rename" : ""}
                    {grant.canDelete ? ", remove" : ""}
                  </Text>
                  <Button
                    secondary
                    label={`Stop sharing with ${grant.groupName}`}
                    disabled={locked}
                    onPress={() => {
                      setTarget(grant.groupId);
                      review("revoke");
                    }}
                  />
                </View>
              ))}
              {groups.data?.some((group) => group.kind === "family_setup") ? (
                <Text>
                  Family file sharing needs its own reviewed access. Existing
                  record areas keep their current permissions.
                </Text>
              ) : null}
              {groups.data?.some((group) => group.kind !== "family_setup") ? (
                <Text accessibilityRole="header">Existing record areas</Text>
              ) : null}
              {!groups.isError &&
                groups.data
                  ?.filter((group) => group.kind !== "family_setup")
                  .map((group) => (
                    <Button
                      key={group.id}
                      secondary
                      label={`Share with ${group.name}`}
                      disabled={locked || grants.isError || groups.isError}
                      onPress={() => {
                        setTarget(group.id);
                        setEdit(false);
                        setRemove(false);
                        review("share");
                      }}
                    />
                  ))}
            </>
          ) : null}
          {record.canEdit ? (
            <Button
              secondary
              label="Rename file"
              disabled={locked}
              onPress={() => {
                setName(record.name);
                review("rename");
              }}
            />
          ) : null}
          {record.canDelete ? (
            <Button
              secondary
              label="Remove file"
              disabled={locked}
              onPress={() => review("remove")}
            />
          ) : null}
          {mode === "share" ? (
            <>
              <Text>
                Share with current members of{" "}
                {groups.data?.find((group) => group.id === target)?.name}? View
                only is the default. New members need a fresh sharing
                confirmation.
              </Text>
              <Checkbox
                label="Allow renaming"
                checked={edit}
                disabled={busy}
                onChange={setEdit}
              />
              <Checkbox
                label="Allow removal"
                checked={remove}
                disabled={busy}
                onChange={setRemove}
              />
              <Button
                label="Confirm sharing"
                disabled={locked}
                onPress={() => {
                  void submit({
                    action: "share",
                    expectedRevision: reviewedRevision,
                    groupId: target,
                    canEdit: edit,
                    canDelete: remove,
                  });
                }}
              />
            </>
          ) : null}
          {mode === "rename" ? (
            <>
              <FormField
                label="File name"
                value={name}
                editable={!locked}
                onChangeText={setName}
                maxLength={200}
              />
              <Button
                label="Save file name"
                disabled={locked || !name.trim()}
                onPress={() => {
                  void submit({
                    action: "rename",
                    expectedRevision: reviewedRevision,
                    name: name.trim(),
                  });
                }}
              />
            </>
          ) : null}
          {mode === "revoke" ? (
            <>
              <Text>
                Stop future access for this records area? Existing links expire
                within 10 minutes.
              </Text>
              <Button
                label="Confirm stop sharing"
                disabled={locked}
                onPress={() => {
                  void submit({
                    action: "revoke",
                    expectedRevision: reviewedRevision,
                    groupId: target,
                  });
                }}
              />
            </>
          ) : null}
          {mode === "remove" ? (
            <>
              <Text>
                Remove this file from all app libraries? New access will stop.
                Stored bytes and backups follow retention rules; this action
                does not certify permanent erasure.
              </Text>
              <Button
                label="Confirm file removal"
                disabled={locked}
                onPress={() => {
                  void submit({
                    action: "remove",
                    expectedRevision: reviewedRevision,
                  });
                }}
              />
            </>
          ) : null}
          {mode ? (
            <Button
              secondary
              label="Cancel file action"
              disabled={locked}
              onPress={() => setMode("")}
            />
          ) : null}
        </View>
      ) : null}
    </View>
  );
}
