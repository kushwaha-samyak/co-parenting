import { unregisterPhoneReminders } from "@/features/notifications/phoneRegistration";
import { SetupGate } from "@/features/onboarding/SetupGate";
import { PolicyLinks } from "@/features/onboarding/PolicyText";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import type { components } from "@/api/openapi.gen";
import {
  ActivityIndicator,
  Platform,
  Text,
  View,
  AppState,
} from "react-native";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import * as AuthSession from "expo-auth-session";
import * as WebBrowser from "expo-web-browser";
import { currentSession, type LocalParent } from "@/api/client";
import { WelcomeScreen } from "./WelcomeScreen";
import { Button } from "@/ui/Button";
import {
  authConfigured,
  clientId,
  discovery,
  hasSession,
  hosted,
  loadSession,
  clearSession,
  saveSession,
  signOut,
  subscribe,
  waitForTokens,
  getActiveGroup,
  getAccountVersion,
  selectGroup,
  getAccessToken,
} from "./session";

WebBrowser.maybeCompleteAuthSession();
type Account = {
  user: components["schemas"]["User"];
  group: components["schemas"]["Group"];
  selectGroup: (id: string) => void;
  signOut: () => void;
};
const AccountContext = createContext<Account | null>(null);
export function useAccount() {
  return useContext(AccountContext);
}
const ParentContext = createContext<LocalParent | null>(null);
export function useSignedInParent() {
  return useContext(ParentContext);
}

export function HostedGate({ children }: { children: ReactNode }) {
  if (!hosted) return children;
  return <SignedInGate>{children}</SignedInGate>;
}
function SignedInGate({ children }: { children: ReactNode }) {
  const signedIn = useSyncExternalStore(subscribe, hasSession, () => false);
  const accountVersion = useSyncExternalStore(
    subscribe,
    getAccountVersion,
    () => 0,
  );
  const group = useSyncExternalStore(subscribe, getActiveGroup, () => "");
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [signOutFailed, setSignOutFailed] = useState(false);
  const client = useQueryClient();
  useEffect(() => {
    let active = true;
    loadSession()
      .catch(() => {
        if (active)
          setError("Stored sign-in could not be read. Try signing in again.");
      })
      .finally(() => {
        if (active) setReady(true);
      });
    return () => {
      active = false;
    };
  }, []);
  const identity = useQuery({
    queryKey: ["development-session", signedIn, accountVersion, group],
    queryFn: ({ signal }) => currentSession(signal),
    enabled: ready && signedIn,
    retry: false,
    staleTime: 0,
  });
  useEffect(() => {
    if (!signedIn) client.clear();
  }, [signedIn, client]);
  useEffect(() => {
    if (!ready || !signedIn) return;
    const renew = () => {
      void getAccessToken().catch(() => {});
    };
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") renew();
    });
    const timer = setInterval(() => {
      if (AppState.currentState === "active") renew();
    }, 60000);
    return () => {
      subscription.remove();
      clearInterval(timer);
    };
  }, [ready, signedIn]);
  async function login() {
    setBusy(true);
    setError("");
    try {
      const redirectUri = AuthSession.makeRedirectUri({
        scheme: "commonground",
        path: "auth",
      });
      const request = new AuthSession.AuthRequest({
        clientId,
        redirectUri,
        scopes: ["openid", "email", "profile"],
        responseType: AuthSession.ResponseType.Code,
        usePKCE: true,
        extraParams: { identity_provider: "Google" },
      });
      const result = await request.promptAsync(discovery);
      if (result.type !== "success") {
        if (result.type !== "cancel" && result.type !== "dismiss")
          setError("Sign-in did not complete. Try again.");
        return;
      }
      if (!request.codeVerifier)
        throw new Error("Missing sign-in verification");
      const tokens = await waitForTokens(
        AuthSession.exchangeCodeAsync(
          {
            clientId,
            code: result.params.code,
            redirectUri,
            extraParams: { code_verifier: request.codeVerifier },
          },
          discovery,
        ),
      );
      if (!tokens.refreshToken) throw new Error("Missing session credentials");
      client.clear();
      await saveSession(
        {
          accessToken: tokens.accessToken,
          refreshToken: tokens.refreshToken,
          expiresAt: (tokens.issuedAt + (tokens.expiresIn ?? 300)) * 1000,
        },
        true,
      );
      setSignOutFailed(false);
    } catch {
      setError("Google sign-in failed. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }
  async function removeSavedSignIn() {
    setBusy(true);
    setError("");
    client.clear();
    try {
      await clearSession();
      setSignOutFailed(false);
      setError(
        "Saved sign-in removed from this device. Remote session revocation was not confirmed.",
      );
    } catch {
      setError(
        "Saved sign-in could not be removed. Retry before closing the app.",
      );
    } finally {
      setBusy(false);
    }
  }
  if (!ready || (signedIn && identity.isPending))
    return (
      <View className="flex-1 items-center justify-center">
        <ActivityIndicator accessibilityLabel="Checking sign-in" />
      </View>
    );
  if (!authConfigured || Platform.OS === "web")
    return (
      <View className="flex-1 justify-center gap-4 p-6">
        <Text accessibilityRole="header">Development sign-in unavailable</Text>
        <Text>
          Use a native development build with its Cognito and HTTPS API
          configuration.
        </Text>
      </View>
    );
  if (
    !signedIn ||
    identity.isError ||
    !identity.data?.user ||
    !identity.data?.group
  )
    return (
      <WelcomeScreen
        busy={busy}
        error={
          error ||
          (signOutFailed
            ? "Sign-out could not be fully confirmed. Remove saved sign-in to finish on this device."
            : "") ||
          (identity.isError
            ? "Your session could not be verified. Check your connection and retry."
            : "")
        }
        onGoogle={() => {
          void login();
        }}
      >
        <PolicyLinks />
        {signOutFailed ? (
          <Button
            secondary
            label="Remove saved sign-in"
            disabled={busy}
            onPress={() => {
              void removeSavedSignIn();
            }}
          />
        ) : null}
        {signedIn ? (
          <Button
            secondary
            label="Return to my records area"
            onPress={() => {
              client.clear();
              selectGroup("");
            }}
          />
        ) : null}
        {signedIn ? (
          <Button
            secondary
            label="Retry session check"
            onPress={() => {
              void identity.refetch();
            }}
          />
        ) : null}
      </WelcomeScreen>
    );
  return (
    <AccountContext.Provider
      value={{
        user: identity.data.user,
        group: identity.data.group,
        selectGroup: (id) => {
          client.clear();
          selectGroup(id);
        },
        signOut: () => {
          client.clear();
          void unregisterPhoneReminders()
            .catch(() => {})
            .then(() => signOut())
            .catch(() => {
              if (hasSession()) return;
              setSignOutFailed(true);
              setError("");
            });
        },
      }}
    >
      <ParentContext.Provider value={identity.data.parent}>
        <SetupGate
          key={`${accountVersion}:${identity.data.user.id}:${identity.data.group.id}`}
          userId={identity.data.user.id}
          groupId={identity.data.group.id}
          onSignOut={() => {
            client.clear();
            void unregisterPhoneReminders()
              .catch(() => {})
              .then(() => signOut())
              .catch(() => {
                if (!hasSession()) setSignOutFailed(true);
              });
          }}
          onResetWorkspace={() => {
            client.clear();
            selectGroup("");
          }}
        >
          {children}
        </SetupGate>
      </ParentContext.Provider>
    </AccountContext.Provider>
  );
}
