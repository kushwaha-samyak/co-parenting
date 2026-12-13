import { useRef, useState } from "react";
import { ActivityIndicator, ScrollView, Text, View } from "react-native";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import * as Crypto from "expo-crypto";
import { router } from "expo-router";
import {
  APIError,
  acceptInvitation,
  createGroup,
  listGroupMembers,
  listGroups,
  listInvitations,
  removeMember,
  listSentInvitations,
  revokeInvitation,
} from "@/api/client";
import { useAccount } from "@/features/auth/HostedGate";
import { Screen } from "@/ui/Screen";
import { Button } from "@/ui/Button";
import { InviteParent } from "./InviteParent";
import { FormField } from "@/ui/FormField";

export function GroupsScreen() {
  const account = useAccount();
  if (!account)
    return (
      <Screen title="Workspaces" onBack={() => router.back()}>
        <Text className="p-6">
          Sign in with Google in a cloud-configured development build to share
          workspaces and files.
        </Text>
      </Screen>
    );
  return <Workspace key={`${account.user.id}:${account.group.id}`} />;
}
function Workspace() {
  const account = useAccount()!;
  const client = useQueryClient();
  const [name, setName] = useState("");
  const [pendingCreate, setPendingCreate] = useState<{ name: string; key: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [switchTo, setSwitchTo] = useState<{ id: string; name: string } | null>(null);
  const [join, setJoin] = useState("");
  const [remove, setRemove] = useState<{ id: string; email: string } | null>(null);
  const createKey = useRef(Crypto.randomUUID());
  const groups = useQuery({
    queryKey: ["groups"],
    queryFn: ({ signal }) => listGroups(signal),
  });
  const invites = useQuery({
    queryKey: ["invitations"],
    queryFn: ({ signal }) => listInvitations(signal),
  });
  const members = useQuery({
    queryKey: ["group-members", account.group.id],
    queryFn: ({ signal }) => listGroupMembers(account.group.id, signal),
  });
  const owner = account.group.ownerId === account.user.id;
  const [revoke, setRevoke] = useState("");
  const sent = useQuery({
    queryKey: ["sent-invitations", account.group.id],
    queryFn: ({ signal }) => listSentInvitations(account.group.id, signal),
    enabled: owner,
  });
  async function run(operation: () => Promise<void>) {
    setBusy(true);
    setNotice("");
    try {
      await operation();
    } catch (error) {
      setNotice(
        error instanceof Error
          ? error.message
          : "This operation could not be confirmed. Retry the same action.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <Screen title="Workspaces and files" onBack={() => router.back()}>
      <ScrollView
        contentContainerStyle={{ padding: 20, gap: 20 }}
        keyboardShouldPersistTaps="handled"
      >
        <Text className="text-base">
          Signed in as {account.user.email}. Each parent uses their own account.
          Invite your co-parent below, or review an invitation sent to you.
          After acceptance, select the same workspace to share messages and
          records.
        </Text>
        {notice ? (
          <Text accessibilityRole="alert" className="text-base">
            {notice}
          </Text>
        ) : null}
        <Text accessibilityRole="header" className="text-2xl font-semibold">
          Your workspaces
        </Text>
        {groups.isPending ? (
          <ActivityIndicator accessibilityLabel="Loading workspaces" />
        ) : null}
        {groups.isError ? (
          <>
            <Text>Workspaces could not be loaded.</Text>
            <Button
              secondary
              label="Retry workspaces"
              onPress={() => {
                void groups.refetch();
              }}
            />
          </>
        ) : null}
        {groups.data?.map((group) => (
          <View key={group.id} className="gap-2 rounded-2xl bg-white p-4">
            <Text className="text-lg font-semibold">
              {group.name}
              {group.id === account.group.id ? " · active" : ""}
            </Text>
            {group.id !== account.group.id ? (
              <Button
                secondary
                disabled={busy}
                label={`Use ${group.name}`}
                onPress={() => setSwitchTo(group)}
              />
            ) : null}
          </View>
        ))}
        {switchTo ? (
          <View className="gap-3 rounded-2xl bg-white p-4">
            <Text>
              Switch from {account.group.name} to {switchTo.name}? This clears
              cached content and unsent changes in open screens. Each workspace keeps its records separate.
            </Text>
            <Button
              label="Switch workspace"
              onPress={() => account.selectGroup(switchTo.id)}
            />
            <Button
              secondary
              label="Keep current workspace"
              onPress={() => setSwitchTo(null)}
            />
          </View>
        ) : null}
        <FormField
          label="New workspace name"
          value={name}
          editable={!busy && !pendingCreate}
          onChangeText={(value) => {
            if (pendingCreate) return;
            setName(value);
            createKey.current = Crypto.randomUUID();
          }}
          maxLength={120}
        />
        <Button
          label={pendingCreate ? "Retry workspace creation" : "Create workspace"}
          disabled={busy || !name.trim()}
          onPress={() => {
            void run(async () => {
              const command = pendingCreate ?? { name: name.trim(), key: createKey.current };
              setPendingCreate(command);
              try {
                await createGroup(command.name, command.key);
              } catch (error) {
                if (!pendingCreate && error instanceof APIError && [400, 401, 403, 404, 413, 422].includes(error.status))
                  setPendingCreate(null);
                throw error;
              }
              setPendingCreate(null);
              setName("");
              createKey.current = Crypto.randomUUID();
              await client.invalidateQueries({ queryKey: ["groups"] });
              setNotice(
                "Workspace created. Select it above when you are ready to switch.",
              );
            });
          }}
        />
        {pendingCreate ? (
          <Text accessibilityRole="alert">
            Creation of {pendingCreate.name} is not yet confirmed. Retry before
            leaving this screen to recover the original result. The workspace
            may already exist; changing the request could create another one.
          </Text>
        ) : null}
        <Text accessibilityRole="header" className="text-2xl font-semibold">
          Invitations for you
        </Text>
        {invites.isPending ? (
          <ActivityIndicator accessibilityLabel="Loading invitations" />
        ) : null}
        {invites.isError ? (
          <>
            <Text>Invitations could not be loaded.</Text>
            <Button
              secondary
              label="Retry invitations"
              onPress={() => {
                void invites.refetch();
              }}
            />
          </>
        ) : null}
        {invites.data?.length === 0 ? (
          <Text>No pending invitations.</Text>
        ) : null}
        {invites.data?.map((invite) => (
          <View className="gap-2 rounded-2xl bg-white p-4" key={invite.id}>
            <Text>
              {invite.groupName} · expires{" "}
              {new Date(invite.expiresAt).toLocaleDateString()}
            </Text>
            <Button
              secondary
              disabled={busy}
              label={`Review invitation to ${invite.groupName}`}
              onPress={() => setJoin(invite.id)}
            />
          </View>
        ))}
        {join ? (
          <View className="gap-3 rounded-2xl bg-white p-4">
            <Text>
              Joining shares your email with the workspace’s members and lets
              you access its shared records. Files remain private until their
              owners explicitly share them; shared files are view only by
              default. It does not share records from your other workspaces.
            </Text>
            <Button
              disabled={busy}
              label="Accept invitation and join"
              onPress={() => {
                void run(async () => {
                  await acceptInvitation(join);
                  setJoin("");
                  await Promise.all([
                    client.invalidateQueries({ queryKey: ["groups"] }),
                    client.invalidateQueries({ queryKey: ["invitations"] }),
                  ]);
                  setNotice(
                    "You joined the workspace. Select it above to view its shared records.",
                  );
                });
              }}
            />
            <Button
              secondary
              label="Cancel joining"
              onPress={() => setJoin("")}
            />
          </View>
        ) : null}
        <Text accessibilityRole="header" className="text-2xl font-semibold">
          {account.group.name} members
        </Text>
        {members.isPending ? (
          <ActivityIndicator accessibilityLabel="Loading members" />
        ) : null}
        {members.isError ? (
          <>
            <Text>Members could not be loaded.</Text>
            <Button
              secondary
              label="Retry members"
              onPress={() => {
                void members.refetch();
              }}
            />
          </>
        ) : null}
        {members.data?.map((member) => (
          <View key={member.id} className="gap-2 rounded-2xl bg-white p-4">
            <Text>
              {member.email}
              {member.id === account.group.ownerId ? " · owner" : ""}
            </Text>
            {owner && member.id !== account.user.id ? (
              <Button
                secondary
                disabled={busy}
                label={`Remove ${member.email}`}
                onPress={() => setRemove(member)}
              />
            ) : null}
          </View>
        ))}
        {remove ? (
          <View className="gap-3 rounded-2xl bg-white p-4">
            <Text>
              Remove {remove.email} from {account.group.name}? New access is denied
              immediately; an existing file download link can remain valid for up to 10 minutes. A new
              invitation is needed to rejoin.
            </Text>
            <Text>
              Care-swap decisions require exactly two current members. Removing
              a member can make those decisions unavailable. This workspace
              action does not determine parental authority or change existing care.
            </Text>
            <Button
              disabled={busy}
              label="Confirm removal"
              onPress={() => {
                void run(async () => {
                  await removeMember(account.group.id, remove.id);
                  setRemove(null);
                  await client.invalidateQueries({
                    queryKey: ["group-members", account.group.id],
                  });
                  setNotice("Member removed.");
                });
              }}
            />
            <Button
              secondary
              label="Cancel removal"
              onPress={() => setRemove(null)}
            />
          </View>
        ) : null}
        {owner ? (
          <>
            <Text accessibilityRole="header" className="text-2xl font-semibold">
              Invitations you sent
            </Text>
            {sent.isPending ? (
              <ActivityIndicator accessibilityLabel="Loading sent invitations" />
            ) : null}
            {sent.isError ? (
              <>
                <Text>Sent invitations could not be loaded.</Text>
                <Button
                  secondary
                  label="Retry sent invitations"
                  onPress={() => {
                    void sent.refetch();
                  }}
                />
              </>
            ) : null}
            {sent.data?.length === 0 ? (
              <Text>No pending sent invitations.</Text>
            ) : null}
            {sent.data?.map((invite) => (
              <View className="gap-2" key={invite.id}>
                <Text>
                  {invite.email} · expires{" "}
                  {new Date(invite.expiresAt).toLocaleDateString()}
                </Text>
                {invite.emailDelivery ? (
                  <Text>
                    Email:{" "}
                    {invite.emailDelivery === "accepted"
                      ? "accepted by email provider; inbox delivery unconfirmed"
                      : invite.emailDelivery.replaceAll("_", " ")}
                  </Text>
                ) : null}
                <Button
                  secondary
                  label={`Revoke invitation to ${invite.email}`}
                  disabled={busy}
                  onPress={() => setRevoke(invite.id)}
                />
              </View>
            ))}
            {revoke ? (
              <View className="gap-3">
                <Text>
                  Revoke this pending invitation? It will no longer allow
                  joining. If it has already been accepted, review membership
                  instead.
                </Text>
                <Button
                  label="Confirm invitation revocation"
                  disabled={busy}
                  onPress={() => {
                    void run(async () => {
                      await revokeInvitation(revoke);
                      setRevoke("");
                      await sent.refetch();
                      setNotice("Invitation revoked.");
                    });
                  }}
                />
                <Button
                  secondary
                  label="Keep invitation"
                  disabled={busy}
                  onPress={() => setRevoke("")}
                />
              </View>
            ) : null}
            <InviteParent
              groupId={account.group.id}
              onInvited={async (invitation) => {
                await sent.refetch();
                setNotice(
                  invitation.status === "pending"
                    ? "Invitation saved for seven days. No access is granted until the recipient accepts."
                    : `This invitation is ${invitation.status}. No new access was granted.`,
                );
              }}
            />
          </>
        ) : (
          <Text>Only the workspace owner can invite or remove members.</Text>
        )}
        <Text className="text-sm">
          Development limits: 100 workspaces per user, 100 members per
          workspace, 100 stored files per uploader (see Gallery), and 10 MiB per file. Use
          synthetic content.
        </Text>
      </ScrollView>
    </Screen>
  );
}
