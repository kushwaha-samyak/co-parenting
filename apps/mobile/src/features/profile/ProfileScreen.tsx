import { useState } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { PrivateImage } from "@/ui/PrivateImage";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import { router } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { updateProfilePhoto, updateProfileName } from "@/api/client";
import { useAccount } from "@/features/auth/HostedGate";
import { profileQueryOptions } from "./queries";
import type { components } from "@/api/openapi.gen";
import { Button } from "@/ui/Button";
import { Screen } from "@/ui/Screen";
import { ActionRow } from "@/ui/ActionRow";
import { FormScroll } from "@/ui/FormScroll";
import { FormField } from "@/ui/FormField";
import { StatusText } from "@/ui/StatusText";

export function ProfileScreen() {
  const client = useQueryClient();
  const account = useAccount();
  const options = profileQueryOptions(account?.user.id);
  const profile = useQuery(options);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [photoChoices, setPhotoChoices] = useState(false);
  const [details, setDetails] = useState(false);
  const [editingName, setEditingName] = useState(false);
  const [name, setName] = useState("");
  async function saveName() {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await updateProfileName({ name: name.trim() });
      client.setQueryData(options.queryKey, result);
      setEditingName(false);
      setNotice("Name updated.");
    } catch {
      setError(
        "Your name could not be saved. Check your connection and retry.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function save(input: components["schemas"]["ProfilePhotoInput"]) {
    const result = await updateProfilePhoto(input);
    client.setQueryData(options.queryKey, result);
  }
  async function choose(
    source: components["schemas"]["ProfilePhotoInput"]["source"],
  ) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      if (source === "upload") {
        const selected = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ["images"],
          allowsEditing: true,
          aspect: [1, 1],
          quality: 1,
        });
        if (selected.canceled) return;
        const asset = selected.assets[0];
        const context = ImageManipulator.manipulate(asset.uri);
        context.resize({ width: 512 });
        const image = await context.renderAsync();
        try {
          const result = await image.saveAsync({
            format: SaveFormat.JPEG,
            compress: 0.8,
            base64: true,
          });
          if (!result.base64 || result.base64.length > 699052)
            throw new Error("Choose a smaller photo.");
          await save({ source, imageBase64: result.base64 });
        } finally {
          image.release();
          context.release();
        }
      } else await save({ source });
      setNotice(source === "none" ? "Photo removed." : "Photo updated.");
    } catch {
      setError(
        "Your photo could not be saved. Check your connection and try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <Screen title="Your profile" onBack={() => router.back()}>
      <FormScroll step={editingName ? 1 : 0}>
        {profile.isPending ? (
          <ActivityIndicator accessibilityLabel="Loading profile" />
        ) : profile.isError ? (
          <>
            <Text accessibilityRole="alert">
              Your profile could not be loaded. Check your connection and retry.
            </Text>
            <Button
              label="Retry profile"
              onPress={() => {
                void profile.refetch();
              }}
            />
          </>
        ) : profile.data ? (
          <>
            <View className="flex-row items-center gap-4 rounded-2xl border border-line bg-white p-4">
              {profile.data.photoUrl ? (
                <PrivateImage
                  source={{ uri: profile.data.photoUrl }}
                  accessibilityLabel="Your profile photo"
                  style={{ width: 80, height: 80, borderRadius: 40 }}
                  contentFit="cover"
                />
              ) : null}
              <View className="flex-1 gap-1">
                <Text className="text-2xl font-semibold text-ink">
                  {profile.data.name || "Your Google account"}
                </Text>
                <Text className="text-sm text-muted">{profile.data.email}</Text>
                {!profile.data.photoUrl ? (
                  <Text className="text-sm text-muted">
                    No profile photo selected
                  </Text>
                ) : null}
              </View>
            </View>
            {busy ? (
              <View className="flex-row items-center gap-3">
                <ActivityIndicator accessibilityLabel="Saving profile" />
                <Text className="text-sm text-muted">Saving changes…</Text>
              </View>
            ) : null}
            {error ? (
              <Text accessibilityRole="alert" className="text-danger">
                {error}
              </Text>
            ) : null}
            {notice ? (
              <StatusText className="text-forest">
                {notice}
              </StatusText>
            ) : null}
            <View className="gap-1 rounded-2xl border border-line bg-white p-4">
              {editingName ? (
                <View className="gap-3">
                  <FormField
                    label="Your name"
                    value={name}
                    onChangeText={setName}
                    editable={!busy}
                    maxLength={120}
                    autoComplete="name"
                  />
                  <Button
                    label={busy ? "Saving name…" : "Save name"}
                    disabled={busy || !name.trim()}
                    onPress={() => {
                      void saveName();
                    }}
                  />
                  <Button
                    variant="text"
                    label="Cancel name edit"
                    disabled={busy}
                    onPress={() => {
                      setEditingName(false);
                      setError("");
                    }}
                  />
                </View>
              ) : (
                <ActionRow
                  label="Edit name"
                  disabled={busy}
                  onPress={() => {
                    setName(profile.data!.name);
                    setEditingName(true);
                    setError("");
                    setNotice("");
                  }}
                />
              )}
              <Button
                variant="text"
                label="Change photo"
                accessibilityState={{ expanded: photoChoices }}
                disabled={busy}
                onPress={() => setPhotoChoices(!photoChoices)}
              />
              {photoChoices ? (
                <View className="gap-3 py-2">
                  <Text className="text-sm leading-5 text-muted">
                    Your photo is private to this account. Your Google photo
                    stays unchanged.
                  </Text>
                  <Button
                    label="Upload a photo"
                    disabled={busy}
                    onPress={() => {
                      void choose("upload");
                    }}
                  />
                  {profile.data.googlePhotoAvailable ? (
                    <Button
                      secondary
                      label="Use Google photo"
                      disabled={busy}
                      onPress={() => {
                        void choose("google");
                      }}
                    />
                  ) : (
                    <Text className="text-sm text-muted">
                      No Google photo is available. You can upload your own.
                    </Text>
                  )}
                  {profile.data.photoUrl ? (
                    <Button
                      variant="text"
                      label="Remove photo"
                      disabled={busy}
                      onPress={() => {
                        void choose("none");
                      }}
                    />
                  ) : null}
                </View>
              ) : null}
              <Button
                variant="text"
                label="Account details"
                accessibilityState={{ expanded: details }}
                onPress={() => setDetails(!details)}
              />
              {details ? (
                <Text selectable className="py-2 text-sm text-muted">
                  User ID: {profile.data.userId}
                </Text>
              ) : null}
            </View>
          </>
        ) : null}
      </FormScroll>
    </Screen>
  );
}
