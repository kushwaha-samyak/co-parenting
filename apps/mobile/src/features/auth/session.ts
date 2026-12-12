import * as SecureStore from "expo-secure-store";
import * as AuthSession from "expo-auth-session";

import { connection } from "./runtime";

export const hosted = connection.authRequired;
export const clientId = process.env.EXPO_PUBLIC_COGNITO_CLIENT_ID ?? "";
export const domain = process.env.EXPO_PUBLIC_COGNITO_DOMAIN ?? "";
export const discovery = {
  authorizationEndpoint: `${domain}/oauth2/authorize`,
  tokenEndpoint: `${domain}/oauth2/token`,
  revocationEndpoint: `${domain}/oauth2/revoke`,
};
export const authConfigured =
  clientId !== "" &&
  domain.startsWith("https://") &&
  (process.env.EXPO_PUBLIC_COGNITO_ISSUER ?? "").startsWith("https://") &&
  (process.env.EXPO_PUBLIC_API_URL ?? "").startsWith("https://");
export type Session = {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
};
const key = "co-parenting-development-session";
let session: Session | null = null;
let activeGroup = "";
let accountVersion = 0;
export function getAccountVersion() {
  return accountVersion;
}
export function getActiveGroup() {
  return activeGroup;
}
export function selectGroup(id: string) {
  activeGroup = id;
  notify();
}
let refresh: Promise<string> | null = null;
let generation = 0;
let writes = Promise.resolve();
function persist(operation: () => Promise<void>) {
  const result = writes.catch(() => {}).then(operation);
  writes = result;
  return result;
}
const listeners = new Set<() => void>();
export function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
export function hasSession() {
  return session !== null;
}
function notify() {
  listeners.forEach((listener) => listener());
}
export async function saveSession(value: Session, replaceAccount = false) {
  const version = ++generation;
  await persist(() => SecureStore.setItemAsync(key, JSON.stringify(value), {
    keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
  }));
  if (generation === version) {
    session = value;
    if (replaceAccount) {
      activeGroup = "";
      accountVersion++;
    }
    notify();
  }
}
export async function clearSession() {
  generation++;
  accountVersion++;
  activeGroup = "";
  session = null;
  notify();
  await persist(async () => {
    await SecureStore.deleteItemAsync(key);
    if ((await SecureStore.getItemAsync(key)) !== null)
      throw new Error("Saved sign-in could not be removed.");
  });
}
export async function loadSession() {
  const version = generation;
  await writes;
  if (version !== generation) return;
  const value = await SecureStore.getItemAsync(key);
  if (version !== generation) return;
  if (!value) return;
  try {
    const parsed: Session = JSON.parse(value);
    if (
      typeof parsed.accessToken !== "string" ||
      typeof parsed.refreshToken !== "string" ||
      !Number.isFinite(parsed.expiresAt)
    )
      throw new Error();
    session = parsed;
    accountVersion++;
    notify();
  } catch {
    await clearSession();
  }
}
export async function getAccessToken(rejectedToken?: string): Promise<string> {
  if (!session) throw new Error("Sign in again to continue.");
  if (
    (rejectedToken && rejectedToken !== session.accessToken) ||
    (!rejectedToken && session.expiresAt > Date.now() + 30000)
  )
    return session.accessToken;
  if (!refresh) {
    const current = session;
    const attemptGeneration = generation;
    let writeGeneration: number | undefined;
    refresh = (async () => {
      try {
        const next = await waitForTokens(
          AuthSession.refreshAsync(
            { clientId, refreshToken: current.refreshToken },
            discovery,
          ),
        );
        if (generation !== attemptGeneration || session !== current)
          throw new Error("Session changed");
        const renewed = {
          accessToken: next.accessToken,
          refreshToken: next.refreshToken ?? current.refreshToken,
          expiresAt: (next.issuedAt + (next.expiresIn ?? 300)) * 1000,
        };
        const write = saveSession(renewed);
        writeGeneration = generation;
        await write;
        if (session !== renewed) throw new Error("Session changed");
        return next.accessToken;
      } catch (error) {
        const changed =
          generation !== attemptGeneration && generation !== writeGeneration;
        const revoked =
          error instanceof Error &&
          "code" in error &&
          error.code === "invalid_grant";
        if (revoked && !changed) await clearSession();
        if (changed || session !== current || revoked)
          throw new Error("Sign in again to continue.");
        throw new Error(
          "Could not refresh sign-in. Check your connection and retry.",
        );
      } finally {
        refresh = null;
      }
    })();
  }
  return refresh;
}
export async function signOut() {
  const token = session?.refreshToken;
  await clearSession();
  if (token)
    await AuthSession.revokeAsync(
      {
        clientId,
        token,
        tokenTypeHint: AuthSession.TokenTypeHint.RefreshToken,
      },
      discovery,
    );
}

export async function invalidateAccessToken(token: string) {
  if (session?.accessToken === token) await clearSession();
}

export async function waitForTokens(
  request: Promise<AuthSession.TokenResponse>,
): Promise<AuthSession.TokenResponse> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      request,
      new Promise<never>((_, reject) => {
        timer = setTimeout(
          () => reject(new Error("Sign-in request timed out. Try again.")),
          10000,
        );
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}
