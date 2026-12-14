import { useContext, useRef, useState } from "react";
import {
  Keyboard,
  Modal,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { SymbolView } from "expo-symbols";
import { PrivateImage } from "@/ui/PrivateImage";
import { useQuery } from "@tanstack/react-query";
import { profileQueryOptions } from "./queries";
import { router } from "expo-router";
import { useAccount } from "@/features/auth/HostedGate";
import { ActionRow } from "@/ui/ActionRow";
import { SafetyActions } from "@/ui/SafetyActions";
import { SafetyContext } from "@/ui/SafetyContext";
import { Button } from "@/ui/Button";

export function AccountMenu() {
  const account = useAccount();
  return account ? (
    <SignedInAccountMenu key={account.user.id} account={account} />
  ) : null;
}

function SignedInAccountMenu({
  account,
}: {
  account: NonNullable<ReturnType<typeof useAccount>>;
}) {
  const safety = useContext(SafetyContext);
  const [open, setOpen] = useState(false);
  const [failedPhoto, setFailedPhoto] = useState("");
  const profile = useQuery(profileQueryOptions(account.user.id));
  const photoKey = `${account.user.id}:${profile.dataUpdatedAt}`;
  const trigger = useRef<View>(null);

  function close() {
    setOpen(false);
  }

  return (
    <>
      <Pressable
        ref={trigger}
        accessibilityRole="button"
        accessibilityLabel="Open account menu"
        accessibilityState={{ expanded: open }}
        onPress={() => {
          Keyboard.dismiss();
          setOpen(true);
        }}
        className="h-12 w-12 items-center justify-center rounded-full border border-forest bg-white"
        style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
      >
        {profile.data?.photoUrl && failedPhoto !== photoKey ? (
          <PrivateImage
            source={{ uri: profile.data.photoUrl }}
            accessibilityLabel="Your account photo"
            style={{ width: 40, height: 40, borderRadius: 20 }}
            contentFit="cover"
            recyclingKey={photoKey}
            onError={() => setFailedPhoto(photoKey)}
          />
        ) : (
          <SymbolView
            name={{
              ios: "person.crop.circle",
              android: "account_circle",
              web: "account_circle",
            }}
            size={28}
            tintColor="#1F4D40"
          />
        )}
      </Pressable>
      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={close}
        onDismiss={() => trigger.current?.focus()}
      >
        <View className="flex-1 bg-black/20">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Dismiss account menu"
            onPress={close}
            style={{
              position: "absolute",
              top: 0,
              right: 0,
              bottom: 0,
              left: 0,
            }}
          />
          <SafeAreaView
            edges={["top", "bottom", "left", "right"]}
            className="flex-1 items-end px-5 pb-5"
            pointerEvents="box-none"
          >
            <ScrollView
              accessibilityViewIsModal
              className="mt-12 w-80 max-w-full rounded-3xl border border-forest/10 bg-white"
              keyboardShouldPersistTaps="handled"
              style={{ flexGrow: 0, maxHeight: "85%" }}
              contentContainerStyle={{ padding: 16, gap: 4 }}
            >
              <View className="flex-row items-center justify-between gap-3">
                <Text
                  accessibilityRole="header"
                  className="text-xl font-semibold text-ink"
                >
                  Your account
                </Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Close account menu"
                  onPress={close}
                  className="h-11 w-11 items-center justify-center rounded-full bg-paper"
                  style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
                >
                  <Text className="text-2xl text-forest">×</Text>
                </Pressable>
              </View>
              <Text selectable className="text-base text-ink">
                {account.user.email}
              </Text>
              <Text className="text-sm text-muted">
                {account.group.kind === "family_setup"
                  ? account.group.name
                  : "Personal account"}
              </Text>
              <View className="flex-row items-center justify-between border-b border-gray-200 py-1">
                <Text className="text-xs font-semibold text-muted">
                  SAFETY TOOLS
                </Text>
                <SafetyActions
                  onHelp={() => {
                    close();
                    safety.help();
                  }}
                  onExit={() => {
                    close();
                    safety.exit();
                  }}
                />
              </View>
              <ActionRow
                label="Your profile"
                onPress={() => {
                  close();
                  router.push("/profile");
                }}
              />
              <ActionRow
                label="My family"
                onPress={() => {
                  close();
                  router.push("/family");
                }}
              />
              <ActionRow
                label="Location and policies"
                onPress={() => {
                  close();
                  router.push("/setup");
                }}
              />
              <ActionRow
                label="My records"
                onPress={() => {
                  close();
                  router.push("/gallery");
                }}
              />
              <Button
                variant="text"
                label="Sign out"
                onPress={() => {
                  close();
                  account.signOut();
                }}
              />
            </ScrollView>
          </SafeAreaView>
        </View>
      </Modal>
    </>
  );
}
