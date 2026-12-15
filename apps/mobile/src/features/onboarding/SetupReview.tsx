import { Text } from "react-native";
import { router } from "expo-router";
import { useAccount } from "@/features/auth/HostedGate";
import { Screen } from "@/ui/Screen";
import { SetupGate } from "./SetupGate";
export function SetupReview() {
  const account = useAccount();
  if (!account)
    return (
      <Screen title="Location and policies" onBack={() => router.back()}>
        <Text className="p-6">Sign in to view location and policies.</Text>
      </Screen>
    );
  return (
    <SetupGate
      key={`${account.user.id}:${account.group.id}`}
      userId={account.user.id}
      groupId={account.group.id}
      onSignOut={account.signOut}
      onResetWorkspace={() => account.selectGroup("")}
      review
      onDone={() => router.back()}
    >
      {null}
    </SetupGate>
  );
}
