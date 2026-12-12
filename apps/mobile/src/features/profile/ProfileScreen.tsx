import { useState } from "react";
import { ActivityIndicator, ScrollView, Text, View } from "react-native";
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
import { FormField } from "@/ui/FormField";

export function ProfileScreen() {
  const client = useQueryClient();
  const account = useAccount();
  const options = profileQueryOptions(account?.user.id);
  const profile = useQuery(options);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [editingName, setEditingName] = useState(false);
  const [name, setName] = useState("");
  async function saveName() {
    setBusy(true);
    setError("");
    try {
      const result = await updateProfileName({ name: name.trim() });
      client.setQueryData(options.queryKey, result);
      setEditingName(false);
    } catch {
      setError("Your name could not be saved. Check your connection and retry.");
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
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerClassName="gap-5 p-5 pb-12">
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
            <Text className="text-2xl font-semibold text-ink">
              {profile.data.name || "Your Google account"}
            </Text>
            <Text className="text-base text-muted">{profile.data.email}</Text>
            <Text selectable className="text-sm text-muted">User ID: {profile.data.userId}</Text>
            {editingName ? (
              <View className="gap-3">
                <FormField label="Your name" value={name} onChangeText={setName}
                  editable={!busy} maxLength={120} autoComplete="name" />
                <Button label={busy ? "Saving name…" : "Save name"}
                  disabled={busy || !name.trim()} onPress={() => { void saveName(); }} />
                <Button secondary label="Cancel name edit" disabled={busy}
                  onPress={() => { setEditingName(false); setError(""); }} />
              </View>
            ) : (
              <Button secondary label="Edit name" disabled={busy} onPress={() => {
                setName(profile.data!.name); setEditingName(true); setError("");
              }} />
            )}
            <View className="items-center p-4">
              {profile.data.photoUrl ? (
                <PrivateImage
                  source={{ uri: profile.data.photoUrl }}
                  accessibilityLabel="Your profile photo"
                  style={{ width: 128, height: 128, borderRadius: 64 }}
                  contentFit="cover"
                />
              ) : (
                <Text>No profile photo selected</Text>
              )}
            </View>
            <Text className="text-base text-muted">
              Your photo is private to your account. Uploading a photo does not
              change your Google account photo.
            </Text>
            {error ? <Text accessibilityRole="alert">{error}</Text> : null}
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
              <Text>
                Your Google account has no available profile photo. You can
                upload your own.
              </Text>
            )}
            {profile.data.photoUrl ? (
              <Button
                secondary
                label="Remove photo"
                disabled={busy}
                onPress={() => {
                  void choose("none");
                }}
              />
            ) : null}
          </>
        ) : null}
      </ScrollView>
    </Screen>
  );
}
