import { supportEmail } from "@/features/support/contact";
import { useContext, useRef, useState, type ReactNode } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useQuery } from "@tanstack/react-query";
import * as Crypto from "expo-crypto";
import type { components } from "@/api/openapi.gen";
import {
  APIError,
  acceptPolicies,
  getLocationOptions,
  getOnboarding,
  getPolicyAcceptance,
  setCareDeclaration,
  setResidence,
} from "@/api/client";
import { Button } from "@/ui/Button";
import { Checkbox } from "@/ui/Checkbox";
import { FormScroll } from "@/ui/FormScroll";
import { SafetyActions } from "@/ui/SafetyActions";
import { SafetyContext, Screen } from "@/ui/Screen";
import { ActionRow } from "@/ui/ActionRow";
import { LocationField } from "./LocationField";
import { PolicyText } from "./PolicyText";
import { StatusText } from "@/ui/StatusText";

type Schemas = components["schemas"];
type Props = {
  userId: string;
  groupId: string;
  onSignOut: () => void;
  onResetWorkspace: () => void;
  children: ReactNode;
  review?: boolean;
  onDone?: () => void;
};
type Stage = "policies" | "residence" | "care";

function Frame({
  children,
  onSignOut,
}: {
  children: ReactNode;
  onSignOut: () => void;
}) {
  const safety = useContext(SafetyContext);
  return (
    <SafeAreaView
      edges={["top", "bottom", "left", "right"]}
      className="flex-1 bg-paper"
    >
      <View className="gap-1 px-5 pb-2 pt-1">
        <View className="flex-row items-center justify-between gap-3">
          <Text className="text-sm font-semibold tracking-widest text-forest">
            COMMON GROUND · SETUP
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Sign out"
            onPress={onSignOut}
            className="min-h-11 justify-center px-2"
          >
            <Text className="text-sm font-semibold text-forest">Sign out</Text>
          </Pressable>
        </View>
        <View className="flex-row justify-end">
          <SafetyActions onHelp={safety.help} onExit={safety.exit} />
        </View>
      </View>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        className="flex-1"
      >
        {children}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export function SetupGate({
  userId,
  groupId,
  onSignOut,
  onResetWorkspace,
  children,
  review = false,
  onDone,
}: Props) {
  const onboarding = useQuery({
    queryKey: ["governance-onboarding", userId, groupId],
    queryFn: ({ signal }) => getOnboarding(signal),
    staleTime: 0,
  });
  const policies = useQuery({
    queryKey: ["policy-acceptance", userId],
    queryFn: ({ signal }) => getPolicyAcceptance(signal),
    staleTime: 0,
  });
  const catalogue = useQuery({
    queryKey: ["location-options", userId],
    queryFn: ({ signal }) => getLocationOptions(signal),
    staleTime: Infinity,
  });
  const [editing, setEditing] = useState<Stage | null>(null);
  const [showPolicies, setShowPolicies] = useState(false);
  async function refresh() {
    const results = await Promise.all([
      onboarding.refetch(),
      policies.refetch(),
      catalogue.isError
        ? catalogue.refetch()
        : Promise.resolve({ isError: false }),
    ]);
    if (results.some((result) => result.isError))
      throw new Error("Setup readback unavailable");
  }
  const state = onboarding.data;
  const notices = policies.data;
  const failed = onboarding.isError || policies.isError || catalogue.isError;
  if (failed)
    return (
      <Frame onSignOut={onSignOut}>
        <FormScroll step={0}>
          <Text
            accessibilityRole="header"
            className="text-2xl font-semibold text-ink"
          >
            Setup could not be checked
          </Text>
          <Text className="text-base leading-6 text-ink">
            Your information has not been assumed complete. Check your
            connection and retry. If this workspace is no longer available,
            return to your private workspace.
          </Text>
          <Button
            label="Retry setup check"
            onPress={() => {
              void refresh().catch(() => {});
            }}
          />
          <Button
            secondary
            label="Return to my private workspace"
            onPress={onResetWorkspace}
          />
        </FormScroll>
      </Frame>
    );
  if (!state || !notices || !catalogue.data)
    return (
      <Frame onSignOut={onSignOut}>
        <ActivityIndicator accessibilityLabel="Checking required setup" />
      </Frame>
    );
  const required: Stage | null = !notices.acceptedAt
    ? "policies"
    : !state.residence
      ? "residence"
      : !state.ownCareDeclaration
        ? "care"
        : null;
  if (!required && !review) return children;
  const stage = required ?? editing;
  if (!stage)
    return (
      <Screen title="Location and policies" onBack={onDone}>
        <FormScroll step={0}>
          <View className="gap-3 rounded-3xl bg-white p-4">
            <Text className="text-sm font-semibold text-forest">
              YOUR RESIDENCE
            </Text>
            <Text className="text-base text-ink">
              Your usual residence:{" "}
              {locationName(state.residence!.location, catalogue.data)}.
            </Text>
            <ActionRow
              label="Update residence"
              onPress={() => setEditing("residence")}
            />
          </View>
          <View className="gap-3 rounded-3xl bg-white p-4">
            <Text className="text-sm font-semibold text-forest">
              CARE LOCATION
            </Text>
            <Text className="text-base text-ink">
              Your private care declaration for this workspace:{" "}
              {locationName(state.ownCareDeclaration!.location, catalogue.data)}
              .
            </Text>
            <ActionRow
              label="Update care declaration"
              onPress={() => setEditing("care")}
            />
          </View>
          <Text className="text-sm leading-5 text-muted">
            These are your private declarations, not verified legal authority.
            Moving overseas does not automatically remove a parent.
          </Text>
          <View className="gap-2 rounded-3xl bg-white p-4">
            <Text className="text-sm font-semibold text-forest">
              PRIVACY AND TERMS
            </Text>
            <Text className="text-sm text-muted">
              Acknowledged{" "}
              {new Date(notices.acceptedAt!).toLocaleDateString("en-AU")}
            </Text>
            <Button
              variant="text"
              label="Read privacy and terms"
              accessibilityState={{ expanded: showPolicies }}
              onPress={() => setShowPolicies(!showPolicies)}
            />
          </View>
          <Button label="Done" onPress={() => onDone?.()} />
          {showPolicies ? <PolicyText policy={notices.policy} /> : null}
        </FormScroll>
      </Screen>
    );
  const journey = (
    <SetupJourney
      key={`${stage}:${state.residence?.revision}:${state.ownCareDeclaration?.revision}:${notices.policy.contentHash}`}
      stage={stage}
      state={state}
      policies={notices}
      catalogue={catalogue.data}
      groupId={groupId}
      onSaved={async () => {
        await refresh();
        setEditing(null);
      }}
      onCancel={required ? undefined : () => setEditing(null)}
    />
  );
  return review && !required ? (
    <Screen title="Location and policies" onBack={() => setEditing(null)}>
      {journey}
    </Screen>
  ) : (
    <Frame onSignOut={onSignOut}>{journey}</Frame>
  );
}

function locationName(
  location: Schemas["GovernanceLocation"],
  catalogue: Schemas["LocationCatalogue"],
) {
  return `${catalogue.australianSubdivisions.find((s) => s.code === location.subdivision)?.name ?? (location.subdivision === "not_applicable" ? "No applicable region" : location.subdivision)}, ${catalogue.countries.find((c) => c.code === location.countryCode)?.name ?? location.countryCode}`;
}

function SetupJourney({
  stage,
  state,
  policies,
  catalogue,
  groupId,
  onSaved,
  onCancel,
}: {
  stage: Stage;
  state: Schemas["GovernanceOnboarding"];
  policies: Schemas["PolicyAcceptance"];
  catalogue: Schemas["LocationCatalogue"];
  groupId: string;
  onSaved: () => Promise<void>;
  onCancel?: () => void;
}) {
  const initial =
    stage === "residence" ? state.residence : state.ownCareDeclaration;
  const [location, setLocation] = useState<Schemas["GovernanceLocation"]>(
    initial?.location ?? { countryCode: "", subdivision: "" },
  );
  const [privacy, setPrivacy] = useState(false),
    [terms, setTerms] = useState(false);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [conflict, setConflict] = useState(false),
    [uncertain, setUncertain] = useState(false);
  const submitting = useRef(false);
  const [pending, setPending] = useState<{
    key: string;
    send: () => Promise<unknown>;
  } | null>(null);
  const validLocation =
    !!catalogue.countries.find((c) => c.code === location.countryCode) &&
    !!location.subdivision.trim() &&
    location.subdivision === location.subdivision.trim() &&
    !/[\u0000-\u001f\u007f]/.test(location.subdivision) &&
    (location.countryCode !== "AU" ||
      catalogue.australianSubdivisions.some(
        (s) => s.code === location.subdivision,
      ));
  const valid =
    stage === "policies" ? privacy && terms : validLocation && !uncertain;
  async function save() {
    if (submitting.current || conflict || (!pending && !valid)) return;
    submitting.current = true;
    setBusy(true);
    setError("");
    try {
      let command = pending;
      if (!command) {
        const key = Crypto.randomUUID();
        const send =
          stage === "policies"
            ? () =>
                acceptPolicies(
                  {
                    version: policies.policy.version,
                    contentHash: policies.policy.contentHash,
                    privacyAcknowledged: true,
                    termsAccepted: true,
                  },
                  key,
                )
            : stage === "residence"
              ? () =>
                  setResidence(
                    {
                      location: { ...location },
                      expectedRevision: state.residence?.revision ?? 0,
                    },
                    key,
                  )
              : () =>
                  setCareDeclaration(
                    groupId,
                    {
                      location: { ...location },
                      expectedRevision: state.ownCareDeclaration?.revision ?? 0,
                      membershipId: state.careContext.membershipId,
                    },
                    key,
                  );
        command = { key, send };
        setPending(command);
      }
      await command.send();
      await onSaved();
    } catch (e) {
      if (e instanceof APIError && (e.status === 409 || e.status === 404)) {
        setConflict(true);
        setError(
          "Your setup or workspace changed. Reload and review the current information before saving again.",
        );
      } else
        setError(
          "This save could not be confirmed. Retry the same save, or check the saved result. Your reviewed choices stay fixed until the outcome is known.",
        );
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }
  const locked = busy || !!pending;
  return (
    <FormScroll step={stage === "policies" ? 0 : stage === "residence" ? 1 : 2}>
      <Text className="text-sm font-semibold text-forest">
        {stage === "policies"
          ? "1 of 3 · Your choices"
          : stage === "residence"
            ? "2 of 3 · Adult residence"
            : "3 of 3 · Care context"}
      </Text>
      <Text
        accessibilityRole="header"
        className="text-3xl font-semibold text-ink"
      >
        {stage === "policies"
          ? "Privacy and your agreement"
          : stage === "residence"
            ? "Your usual residence"
            : "Where care usually takes place"}
      </Text>
      {stage === "policies" ? (
        <>
          <Text className="text-base leading-6 text-ink">
            Please review both notices. Neither choice is preselected. You may
            decline and sign out. Optional sharing and future processing need
            their own permission.
          </Text>
          <PolicyText policy={policies.policy} />
          <Checkbox
            label="I acknowledge the Privacy Notice"
            checked={privacy}
            disabled={locked}
            onChange={setPrivacy}
          />
          <Checkbox
            label="I agree to the Terms of Use"
            checked={terms}
            disabled={locked}
            onChange={setTerms}
          />
        </>
      ) : (
        <>
          <Text className="text-base leading-6 text-ink">
            {stage === "residence"
              ? "Choose your own country and state/region of usual residence. This is private to your account. It can differ from the child's care location."
              : "Declare the country and state/region where the child usually lives for this workspace. This remains your private declaration, not an agreed or legally verified jurisdiction."}{" "}
            No address or GPS is requested.
          </Text>
          <LocationField
            label={stage === "residence" ? "Residence" : "Care"}
            value={location}
            catalogue={catalogue}
            disabled={locked}
            onChange={setLocation}
          />
          {!validLocation ? (
            <StatusText
              className="text-sm text-muted"
            >
              {!location.countryCode
                ? "Choose a country to continue."
                : location.countryCode === "AU"
                  ? "Choose a state or territory to continue."
                  : "Enter a state or region, or select that none applies."}
            </StatusText>
          ) : null}
          {stage === "care" ? (
            <>
              <Checkbox
                label="The care location is uncertain, disputed or spans jurisdictions"
                checked={uncertain}
                disabled={locked}
                onChange={setUncertain}
              />
              {uncertain ? (
                <Text className="text-base leading-6 text-ink">
                  Do not guess. Setup remains incomplete while this needs
                  review. You can sign out or contact support; this preview
                  cannot resolve the jurisdiction.
                </Text>
              ) : null}
            </>
          ) : null}
        </>
      )}
      {error ? (
        <Text
          accessibilityRole="alert"
          className="text-base leading-6 text-danger"
        >
          {error}
        </Text>
      ) : null}
      {!conflict ? (
        <Button
          label={
            busy
              ? "Saving…"
              : pending
                ? "Retry same save"
                : stage === "policies"
                  ? "Accept and continue"
                  : stage === "residence"
                    ? "Save residence"
                    : "Save care declaration"
          }
          disabled={busy || (!pending && !valid)}
          onPress={() => {
            void save();
          }}
        />
      ) : null}
      {pending ? (
        <Button
          secondary
          label={conflict ? "Reload current setup" : "Check saved result"}
          disabled={busy}
          onPress={() => {
            void onSaved().catch(() =>
              setError(
                "Setup could not be checked. Retry when your connection returns.",
              ),
            );
          }}
        />
      ) : null}
      {onCancel && !locked ? (
        <Button secondary label="Cancel changes" onPress={onCancel} />
      ) : null}
      <Button
        secondary
        label="Contact setup support"
        onPress={() => {
          void Linking.openURL(`mailto:${supportEmail}`).catch(() =>
            setError(`Email ${supportEmail} for setup support.`),
          );
        }}
      />
    </FormScroll>
  );
}
