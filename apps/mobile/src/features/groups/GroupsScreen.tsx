import { useRef, useState } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import {
  acceptInvitation,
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
import { FormScroll } from "@/ui/FormScroll";
import type { components } from "@/api/openapi.gen";
import { CreateFamilyForm } from "./CreateFamilyForm";

type Group = components["schemas"]["Group"];
type Invitation = components["schemas"]["Invitation"];
type Panel =
  | { kind: "home" }
  | { kind: "invite" }
  | { kind: "legacy" }
  | { kind: "create" }
  | { kind: "switch"; group: Group }
  | { kind: "join"; invitation: Invitation };

export function GroupsScreen() {
  const account = useAccount();
  if (!account)
    return (
      <Screen title="My family" onBack={() => router.back()}>
        <Text className="p-6">
          Sign in with your own Google account to manage your family and
          invitations.
        </Text>
      </Screen>
    );
  return <FamilyOverview key={`${account.user.id}:${account.group.id}`} />;
}
function FamilyOverview() {
  const account = useAccount()!;
  const client = useQueryClient();
  const [panel, setPanel] = useState<Panel>({ kind: "home" });
  const [showGroups, setShowGroups] = useState(false);
  const [more, setMore] = useState(false);
  const [ready, setReady] = useState<Group | null>(null);
  const restricted = account.group.kind === "family_setup";
  const running = useRef(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [remove, setRemove] = useState<{
    id: string;
    email: string;
    name?: string;
  } | null>(null);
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
    enabled: restricted || panel.kind === "legacy",
  });
  const owner = account.group.ownerId === account.user.id;
  const [revoke, setRevoke] = useState("");
  const sent = useQuery({
    queryKey: ["sent-invitations", account.group.id],
    queryFn: ({ signal }) => listSentInvitations(account.group.id, signal),
    enabled: owner && (restricted || panel.kind === "legacy"),
  });
  async function run(operation: () => Promise<void>) {
    if (running.current) return;
    running.current = true;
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
      running.current = false;
      setBusy(false);
    }
  }
  const accessContent = (
    <>
      {" "}
      <Text accessibilityRole="header" className="text-2xl font-semibold">
        People with access to {account.group.name}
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
          <Text className="text-lg font-semibold">
            {member.name || "Name unavailable"}
          </Text>
          <Text>
            {member.email}
            {!restricted && member.id === account.group.ownerId
              ? " · owner"
              : ""}
          </Text>
          {owner && !restricted && member.id !== account.user.id ? (
            <Button
              secondary
              disabled={busy}
              label={`Remove ${member.name || member.email}`}
              onPress={() => setRemove(member)}
            />
          ) : null}
        </View>
      ))}
      {remove ? (
        <View className="gap-3 rounded-2xl bg-white p-4">
          <Text>
            Remove{" "}
            {remove.name ? `${remove.name} (${remove.email})` : remove.email}{" "}
            from {account.group.name}? New access is denied immediately; an
            existing file download link can remain valid for up to 10 minutes. A
            new invitation is needed to rejoin.
          </Text>
          <Text>
            Care-swap decisions require exactly two current members. Removing a
            member can make those decisions unavailable. This records access
            change does not determine parental authority or change existing
            care.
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
                Revoke this pending invitation? It will no longer allow joining.
                If it has already been accepted, review membership instead.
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
          {restricted &&
          members.isSuccess &&
          sent.isSuccess &&
          members.data?.length === 1 &&
          sent.data?.length === 0 ? (
            <Button
              label={
                restricted
                  ? "Invite the other parent"
                  : "Invite to existing records"
              }
              disabled={busy}
              onPress={() => {
                setNotice("");
                setPanel({ kind: "invite" });
              }}
            />
          ) : restricted && members.data?.length === 2 ? (
            <Text>
              Both parents are connected. Neither can remove the other here.
            </Text>
          ) : restricted && sent.data && sent.data.length > 0 ? (
            <Text>
              Wait for the pending invitation, or revoke it before inviting
              someone else. A family supports two parents; neither can remove
              the other here.
            </Text>
          ) : null}
        </>
      ) : (
        <Text>
          {restricted
            ? "Neither parent can remove the other here. Child profiles need a separate review; care remains unavailable."
            : "Existing access can be managed by its records administrator. This does not establish family authority."}
        </Text>
      )}
    </>
  );
  return (
    <Screen
      title="My family"
      onBack={panel.kind === "home" ? () => router.back() : undefined}
    >
      <FormScroll
        step={
          panel.kind === "home"
            ? 0
            : panel.kind === "create"
              ? 1
              : panel.kind === "join"
                ? 2
                : panel.kind === "invite"
                  ? 4
                  : 3
        }
      >
        {panel.kind === "create" ? (
          <CreateFamilyForm
            onCancel={() => setPanel({ kind: "home" })}
            onCreated={(group) => {
              setReady(group);
              setPanel({ kind: "home" });
              setNotice(
                group.kind === "family_setup"
                  ? "Family setup created. Continue when you are ready."
                  : "Records access is ready. Continue when you are ready.",
              );
              void client.invalidateQueries({ queryKey: ["groups"] });
            }}
          />
        ) : panel.kind === "invite" ? (
          <InviteParent
            groupId={account.group.id}
            groupName={account.group.name}
            onCancel={() => setPanel({ kind: "home" })}
            onInvited={async (invitation) => {
              setPanel({ kind: "home" });
              setNotice(
                invitation.status === "pending"
                  ? "Invitation saved. It is valid for seven days; access starts only after acceptance."
                  : `This invitation is ${invitation.status}. No new access was granted.`,
              );
              await sent.refetch();
            }}
          />
        ) : panel.kind === "switch" ? (
          <View className="gap-4">
            <Text accessibilityRole="header" className="text-xl font-semibold">
              Open {panel.group.name}
            </Text>
            <Text>
              Switch from {account.group.name} to {panel.group.name}? Unsent
              changes in open screens will be cleared. Each family or records
              area keeps its records separate.
            </Text>
            {notice ? <Text accessibilityRole="alert">{notice}</Text> : null}
            <Button
              label={
                panel.group.kind === "family_setup"
                  ? "Open selected family"
                  : "Open selected records"
              }
              disabled={busy}
              onPress={() => {
                void run(async () => {
                  await account.selectGroup(panel.group.id);
                  setPanel({ kind: "home" });
                });
              }}
            />
            <Button
              secondary
              label="Stay here"
              disabled={busy}
              onPress={() => setPanel({ kind: "home" })}
            />
          </View>
        ) : panel.kind === "join" ? (
          <View className="gap-4">
            <Text accessibilityRole="header" className="text-xl font-semibold">
              Join {panel.invitation.groupName}
            </Text>
            <Text>
              Joining shares your directory name and email with current members.
              It does not grant child or care authority. Files stay private
              until explicitly shared. Your other families and record areas stay
              separate.
            </Text>
            {notice ? <Text accessibilityRole="alert">{notice}</Text> : null}
            <Button
              label="Accept invitation and join"
              disabled={busy}
              onPress={() => {
                void run(async () => {
                  const joined = await acceptInvitation(panel.invitation.id);
                  setReady(joined);
                  setPanel({ kind: "home" });
                  setNotice(
                    "Invitation accepted. Continue when you are ready.",
                  );
                  await Promise.all([
                    client.invalidateQueries({ queryKey: ["groups"] }),
                    client.invalidateQueries({ queryKey: ["invitations"] }),
                  ]);
                });
              }}
            />
            <Button
              secondary
              label="Cancel joining"
              disabled={busy}
              onPress={() => setPanel({ kind: "home" })}
            />
          </View>
        ) : panel.kind === "legacy" && !restricted ? (
          <>
            <Text accessibilityRole="header" className="text-xl font-semibold">
              Existing access · {account.group.name}
            </Text>
            <Text>
              This is an existing records area, not a family connection.
              Existing permissions stay in place. Access to these records does
              not establish parent or care authority.
            </Text>
            {notice ? <Text accessibilityRole="alert">{notice}</Text> : null}
            <Button
              label="My records"
              onPress={() => router.push("/gallery")}
            />
            <Button
              secondary
              label="Back to my family"
              disabled={busy}
              onPress={() => setPanel({ kind: "home" })}
            />
            {accessContent}
          </>
        ) : (
          <>
            <View className="gap-3 rounded-2xl bg-white p-4">
              {restricted ? (
                <>
                  <Text className="text-sm text-muted">CURRENT FAMILY</Text>
                  <Text
                    accessibilityRole="header"
                    className="text-2xl font-semibold"
                  >
                    {account.group.name}
                  </Text>
                  <Text>
                    Child profiles need a separate review; care remains
                    unavailable. Neither parent can remove the other.
                  </Text>
                  <Button
                    label="Review child profile access"
                    onPress={() => router.push("/family-access")}
                  />
                </>
              ) : (
                <Text>
                  Choose a family, create one, or accept an invitation. Family
                  connections and existing records stay separate.
                </Text>
              )}
              <Text>
                Signed in as {account.user.email}. Each parent uses their own
                account.
              </Text>
              <Button
                secondary
                label="My records"
                disabled={busy}
                onPress={() => router.push("/gallery")}
              />
            </View>
            {notice ? <Text accessibilityRole="alert">{notice}</Text> : null}
            {ready ? (
              <View className="gap-3 rounded-2xl bg-white p-4">
                <Text>
                  {ready.name} is ready.{" "}
                  {ready.kind === "family_setup"
                    ? "Opening it changes your active family."
                    : "This is access to existing records, not a family connection."}
                </Text>
                <Button
                  label={`Continue to ${ready.name}`}
                  disabled={busy}
                  onPress={() => setPanel({ kind: "switch", group: ready })}
                />
              </View>
            ) : null}
            <Text accessibilityRole="header" className="text-xl font-semibold">
              Invitations for you
            </Text>
            {invites.isFetching ? (
              <ActivityIndicator accessibilityLabel="Loading invitations" />
            ) : null}
            {invites.isError ? (
              <Text accessibilityRole="alert">
                Invitations could not be loaded. Check again when your
                connection is available.
              </Text>
            ) : null}
            <Button
              secondary
              label={
                invites.isError ? "Retry invitations" : "Check for invitations"
              }
              disabled={busy || invites.isFetching}
              onPress={() => {
                void invites.refetch();
              }}
            />
            {!invites.isFetching &&
            !invites.isError &&
            invites.data?.length === 0 ? (
              <Text>No pending invitations.</Text>
            ) : null}
            {!invites.isError &&
              invites.data?.map((invite) => (
                <View
                  className="gap-2 rounded-2xl bg-white p-4"
                  key={invite.id}
                >
                  <Text className="text-lg font-semibold">
                    {invite.groupName}
                  </Text>
                  <Text>
                    Expires {new Date(invite.expiresAt).toLocaleDateString()}
                  </Text>
                  <Button
                    label={`Review invitation to ${invite.groupName}`}
                    disabled={busy}
                    onPress={() => {
                      setNotice("");
                      setPanel({ kind: "join", invitation: invite });
                    }}
                  />
                </View>
              ))}
            <Button
              secondary
              label={showGroups ? "Hide families" : "Families"}
              disabled={busy}
              onPress={() => setShowGroups(!showGroups)}
            />
            {showGroups ? (
              <View className="gap-3">
                <Text
                  accessibilityRole="header"
                  className="text-xl font-semibold"
                >
                  Your families
                </Text>
                {groups.isPending ? (
                  <ActivityIndicator accessibilityLabel="Loading families" />
                ) : null}
                {groups.isError ? (
                  <>
                    <Text>Families could not be loaded.</Text>
                    <Button
                      secondary
                      label="Retry families"
                      onPress={() => {
                        void groups.refetch();
                      }}
                    />
                  </>
                ) : null}
                {groups.isSuccess &&
                groups.data.every((g) => g.kind !== "family_setup") ? (
                  <Text>
                    No family connections yet. Create a family or accept an
                    invitation.
                  </Text>
                ) : null}
                {!groups.isError &&
                  groups.data
                    ?.filter((g) => g.kind === "family_setup")
                    .map((group) => (
                      <View
                        key={group.id}
                        className="gap-2 rounded-2xl bg-white p-4"
                      >
                        <Text className="text-lg font-semibold">
                          {group.name}
                          {group.id === account.group.id ? " · current" : ""}
                        </Text>
                        {group.id !== account.group.id ? (
                          <Button
                            secondary
                            label={`Open family ${group.name}`}
                            disabled={busy}
                            onPress={() => {
                              setNotice("");
                              setPanel({ kind: "switch", group });
                            }}
                          />
                        ) : null}
                      </View>
                    ))}
              </View>
            ) : null}
            <Button
              label="Create a family"
              disabled={busy}
              onPress={() => {
                setNotice("");
                setPanel({ kind: "create" });
              }}
            />
            {restricted ? accessContent : null}
            <Button
              secondary
              label={
                more ? "Hide existing record areas" : "Existing record areas"
              }
              disabled={busy}
              onPress={() => setMore(!more)}
            />
            {more ? (
              <View className="gap-3">
                <Text>
                  Older record areas keep their existing names and permissions.
                  They are not automatically converted into families.
                </Text>
                {groups.isPending ? (
                  <ActivityIndicator accessibilityLabel="Loading existing records" />
                ) : null}
                {groups.isError ? (
                  <>
                    <Text>Existing records could not be loaded.</Text>
                    <Button
                      secondary
                      label="Retry existing records"
                      onPress={() => {
                        void groups.refetch();
                      }}
                    />
                  </>
                ) : null}
                {!groups.isError &&
                  groups.data
                    ?.filter((g) => g.kind !== "family_setup")
                    .map((group) => (
                      <View
                        key={group.id}
                        className="gap-2 rounded-2xl bg-white p-4"
                      >
                        <Text>
                          {group.name}
                          {group.id === account.group.id
                            ? " · current records area"
                            : ""}
                        </Text>
                        {group.id !== account.group.id ? (
                          <Button
                            secondary
                            label={`Open records ${group.name}`}
                            disabled={busy}
                            onPress={() => setPanel({ kind: "switch", group })}
                          />
                        ) : null}
                      </View>
                    ))}
                {!restricted ? (
                  <Button
                    secondary
                    label="View existing access"
                    onPress={() => setPanel({ kind: "legacy" })}
                  />
                ) : null}
                {!restricted ? (
                  <Button
                    secondary
                    label="Reviewed documents in the current area"
                    onPress={() => router.push("/documents")}
                  />
                ) : null}
              </View>
            ) : null}
          </>
        )}
      </FormScroll>
    </Screen>
  );
}
