import { useRef, useState } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import {
  acceptInvitation,
  listGroupMembers,
  listGroups,
  listInvitations,
  listSentInvitations,
  revokeInvitation,
} from "@/api/client";
import { useAccount } from "@/features/auth/HostedGate";
import { Screen } from "@/ui/Screen";
import { ActionRow } from "@/ui/ActionRow";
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
  | { kind: "create" }
  | { kind: "switch"; group: Group }
  | { kind: "join"; invitation: Invitation };

export function GroupsScreen() {
  const account = useAccount();
  if (!account)
    return (
      <Screen title="Family & invitations" onBack={() => router.back()}>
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
  const [ready, setReady] = useState<Group | null>(null);
  const restricted = account.group.kind === "family_setup";
  const running = useRef(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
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
    enabled: restricted,
  });
  const owner = account.group.ownerId === account.user.id;
  const [revoke, setRevoke] = useState("");
  const sent = useQuery({
    queryKey: ["sent-invitations", account.group.id],
    queryFn: ({ signal }) => listSentInvitations(account.group.id, signal),
    enabled: owner && restricted,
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
        <View key={member.id} className="gap-2 border-b border-gray-200 py-3">
          <Text className="text-lg font-semibold">
            {member.name || "Name unavailable"}
          </Text>
          <Text>{member.email}</Text>
        </View>
      ))}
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
      title="Family & invitations"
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
              Joining shares your directory name and email with the other
              parent. You can access this family’s docket. Personal uploads
              remain private; child profiles and care authority need their
              separate review.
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
        ) : (
          <>
            <View className="gap-3 border-b border-gray-200 pb-4">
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
                  <ActionRow
                    label="Family docket"
                    onPress={() => router.push("/family-docket")}
                  />
                  <ActionRow
                    label="Review child profile access"
                    onPress={() => router.push("/family-access")}
                  />
                </>
              ) : (
                <Text>
                  Choose a family, create one, or accept an invitation. Personal
                  uploads stay separate from the family docket.
                </Text>
              )}
              <Text>Each parent uses their own account.</Text>
              <ActionRow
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
                  className="gap-2 border-b border-gray-200 py-3"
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
                        className="gap-2 border-b border-gray-200 py-3"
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
          </>
        )}
      </FormScroll>
    </Screen>
  );
}
