import { useTheme } from "@/ui/theme";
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
import { PrivateImage } from "@/ui/PrivateImage";
import { useQuery } from "@tanstack/react-query";
import { profileQueryOptions } from "./queries";
import { router, type Href } from "expo-router";
import { useAccount } from "@/features/auth/account";
import { hosted } from "@/features/auth/session";
import { ActionRow } from "@/ui/ActionRow";
import { Icon } from "@/ui/Icon";
import { SafetyContext } from "@/ui/SafetyContext";
import { Button } from "@/ui/Button";

const destinations: { label: string; href: Href }[] = [
  { label: "Account settings", href: "/settings" },
  { label: "Contact us", href: "/contact" },
  { label: "About", href: "/about" },
  { label: "Help & support", href: "/support" },
];

export function AccountMenu() {
  const account = useAccount();
  if (account)
    return <SignedInAccountMenu key={account.user.id} account={account} />;
  return hosted ? null : (
    <MenuFrame name="Local preview" details={["No account is signed in."]} />
  );
}

function SignedInAccountMenu({
  account,
}: {
  account: NonNullable<ReturnType<typeof useAccount>>;
}) {
  const profile = useQuery(profileQueryOptions(account.user.id));
  const { email } = account.user;
  const name = profile.data?.name || email;
  const context =
    account.group.kind === "family_setup"
      ? account.group.name
      : "Personal account";
  return (
    <MenuFrame
      name={name}
      details={name === email ? [context] : [email, context]}
      photoUrl={profile.data?.photoUrl}
      photoKey={`${account.user.id}:${profile.dataUpdatedAt}`}
      onSignOut={account.signOut}
    />
  );
}

function MenuFrame({
  name,
  details,
  photoUrl,
  photoKey = "",
  onSignOut,
}: {
  name: string;
  details: string[];
  photoUrl?: string;
  photoKey?: string;
  onSignOut?: () => void;
}) {
  const safety = useContext(SafetyContext);
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const [failedPhoto, setFailedPhoto] = useState<string>();
  const trigger = useRef<View>(null);

  const close = () => setOpen(false);
  const closeThen = (action: () => void) => () => {
    close();
    action();
  };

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
        className="h-12 w-12 items-center justify-center rounded-full bg-forest-soft"
        style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
      >
        <Icon
          name={{ ios: "ellipsis", android: "more_horiz", web: "more_horiz" }}
          size={26}
          color={colors.forest}
        />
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
              <View className="flex-row items-start gap-3 pb-2">
                {photoUrl && failedPhoto !== photoKey ? (
                  <PrivateImage
                    source={{ uri: photoUrl }}
                    accessibilityLabel="Your account photo"
                    style={{ width: 48, height: 48, borderRadius: 24 }}
                    contentFit="cover"
                    recyclingKey={photoKey}
                    onError={() => setFailedPhoto(photoKey)}
                  />
                ) : (
                  <View className="h-12 w-12 items-center justify-center rounded-full bg-forest-soft">
                    <Icon
                      name={{ ios: "person", android: "person", web: "person" }}
                      size={26}
                      color={colors.forest}
                    />
                  </View>
                )}
                <View className="flex-1 gap-0.5">
                  <Text
                    accessibilityRole="header"
                    className="text-xl font-semibold text-ink"
                  >
                    {name}
                  </Text>
                  {details.map((detail) => (
                    <Text key={detail} className="text-sm text-muted">
                      {detail}
                    </Text>
                  ))}
                </View>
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
              {destinations.map(({ label, href }) => (
                <ActionRow
                  key={label}
                  label={label}
                  onPress={closeThen(() => router.push(href))}
                />
              ))}
              {onSignOut ? (
                <Button
                  variant="text"
                  label="Sign out"
                  onPress={closeThen(onSignOut)}
                />
              ) : null}
              <View className="pt-2">
                <Button
                  secondary
                  label="Quick exit"
                  onPress={closeThen(safety.exit)}
                />
              </View>
            </ScrollView>
          </SafeAreaView>
        </View>
      </Modal>
    </>
  );
}
