import * as SecureStore from "expo-secure-store";
import * as AuthSession from "expo-auth-session";
import {
  saveSession,
  getAccessToken,
  invalidateAccessToken,
  waitForTokens,
  clearSession,
  hasSession,
  loadSession,
} from "./session";
jest.mock("expo-secure-store", () => ({
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: "device-only",
  getItemAsync: jest.fn().mockResolvedValue(null),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));
jest.mock("expo-auth-session", () => ({
  refreshAsync: jest.fn(),
  revokeAsync: jest.fn(),
}));

afterEach(async () => {
  jest.mocked(SecureStore.getItemAsync).mockReset().mockResolvedValue(null);
  await clearSession();
});
test("concurrent expired requests share one refresh and retain rotated credentials securely", async () => {
  await saveSession({
    accessToken: "expired",
    refreshToken: "refresh-one",
    expiresAt: 0,
  });
  jest.mocked(AuthSession.refreshAsync).mockResolvedValue({
    accessToken: "renewed",
    refreshToken: "refresh-two",
    expiresIn: 300,
    issuedAt: Math.floor(Date.now() / 1000),
  } as AuthSession.TokenResponse);
  const tokens = await Promise.all([
    getAccessToken(),
    getAccessToken(),
    getAccessToken(),
  ]);
  expect(tokens).toEqual(["renewed", "renewed", "renewed"]);
  expect(AuthSession.refreshAsync).toHaveBeenCalledTimes(1);
  expect(SecureStore.setItemAsync).toHaveBeenLastCalledWith(
    "co-parenting-development-session",
    expect.stringContaining('"refreshToken":"refresh-two"'),
    { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY },
  );
});
test("refresh failure removes credentials and requires sign-in", async () => {
  await saveSession({
    accessToken: "expired",
    refreshToken: "old",
    expiresAt: 0,
  });
  jest
    .mocked(AuthSession.refreshAsync)
    .mockRejectedValue(
      Object.assign(new Error("revoked"), { code: "invalid_grant" }),
    );
  await expect(getAccessToken()).rejects.toThrow("Sign in again");
  expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith(
    "co-parenting-development-session",
  );
  await expect(getAccessToken()).rejects.toThrow("Sign in again");
});

test("a refresh finishing after sign-out cannot restore credentials", async () => {
  await saveSession({
    accessToken: "expired",
    refreshToken: "old",
    expiresAt: 0,
  });
  let finish!: (value: AuthSession.TokenResponse) => void;
  jest.mocked(AuthSession.refreshAsync).mockImplementation(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  const pending = getAccessToken();
  const rejected = expect(pending).rejects.toThrow("Sign in again");
  await clearSession();
  finish({
    accessToken: "renewed",
    expiresIn: 300,
    issuedAt: Math.floor(Date.now() / 1000),
  } as AuthSession.TokenResponse);
  await rejected;
  await expect(getAccessToken()).rejects.toThrow("Sign in again");
});

test("a previous account's late refresh cannot clear a newly signed-in account", async () => {
  await saveSession({
    accessToken: "expired",
    refreshToken: "old",
    expiresAt: 0,
  });
  let finish!: (value: AuthSession.TokenResponse) => void;
  jest.mocked(AuthSession.refreshAsync).mockImplementation(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  const pending = getAccessToken();
  const rejected = expect(pending).rejects.toThrow("Sign in again");
  await saveSession({
    accessToken: "new-account",
    refreshToken: "new-refresh",
    expiresAt: Date.now() + 300000,
  });
  finish({
    accessToken: "old-account-renewed",
    expiresIn: 300,
    issuedAt: Math.floor(Date.now() / 1000),
  } as AuthSession.TokenResponse);
  await rejected;
  await expect(getAccessToken()).resolves.toBe("new-account");
});

test("an unauthorized response from an old token cannot clear a new account", async () => {
  await saveSession({
    accessToken: "new-account",
    refreshToken: "new-refresh",
    expiresAt: Date.now() + 300000,
  });
  await invalidateAccessToken("old-account");
  await expect(getAccessToken()).resolves.toBe("new-account");
  await invalidateAccessToken("new-account");
  await expect(getAccessToken()).rejects.toThrow("Sign in again");
});

test("bounds the wait for an unresponsive token endpoint", async () => {
  jest.useFakeTimers();
  try {
    const pending = waitForTokens(
      new Promise<AuthSession.TokenResponse>(() => {}),
    );
    const rejected = expect(pending).rejects.toThrow(
      "Sign-in request timed out",
    );
    await jest.advanceTimersByTimeAsync(10000);
    await rejected;
  } finally {
    jest.useRealTimers();
  }
});

test("temporary refresh failures preserve the saved session for a later retry", async () => {
  await saveSession({
    accessToken: "expired",
    refreshToken: "keep",
    expiresAt: 0,
  });
  jest
    .mocked(AuthSession.refreshAsync)
    .mockRejectedValueOnce(new TypeError("Network request failed"));
  await expect(getAccessToken()).rejects.toThrow("connection");
  expect(hasSession()).toBe(true);
  jest
    .mocked(AuthSession.refreshAsync)
    .mockResolvedValueOnce({
      accessToken: "recovered",
      issuedAt: Date.now() / 1000,
      expiresIn: 300,
    } as AuthSession.TokenResponse);
  await expect(getAccessToken()).resolves.toBe("recovered");
});
test("restores a saved session after app restart and renews it when needed", async () => {
  jest
    .mocked(SecureStore.getItemAsync)
    .mockResolvedValueOnce(
      JSON.stringify({
        accessToken: "saved",
        refreshToken: "saved-refresh",
        expiresAt: Date.now() + 300000,
      }),
    );
  await loadSession();
  await expect(getAccessToken()).resolves.toBe("saved");
});

test("session loading cannot restore credentials while sign-out deletion is pending", async () => {
  const value = {
    accessToken: "signed-out-account",
    refreshToken: "signed-out-refresh",
    expiresAt: Date.now() + 300000,
  };
  await saveSession(value);
  let stored: string | null = JSON.stringify(value);
  let finishDeletion!: () => void;
  jest.mocked(SecureStore.getItemAsync).mockImplementation(async () => stored);
  jest.mocked(SecureStore.deleteItemAsync).mockImplementationOnce(
    () => new Promise<void>((resolve) => {
      finishDeletion = () => {
        stored = null;
        resolve();
      };
    }),
  );
  const clearing = clearSession();
  const loading = loadSession();
  try {
    await Promise.resolve();
    await Promise.resolve();
    expect(hasSession()).toBe(false);
  } finally {
    finishDeletion();
    await Promise.all([clearing, loading]);
  }
  expect(hasSession()).toBe(false);
  await expect(getAccessToken()).rejects.toThrow("Sign in again");
});

test("failed credential deletion blocks restoration until storage recovers", async () => {
  const value = {
    accessToken: "old-account",
    refreshToken: "old-refresh",
    expiresAt: Date.now() + 300000,
  };
  await saveSession(value);
  jest.mocked(SecureStore.getItemAsync).mockResolvedValue(JSON.stringify(value));
  jest.mocked(SecureStore.deleteItemAsync).mockRejectedValueOnce(
    new Error("Secure storage unavailable"),
  );
  await expect(clearSession()).rejects.toThrow("Secure storage unavailable");
  expect(hasSession()).toBe(false);
  await expect(loadSession()).rejects.toThrow("Secure storage unavailable");
  expect(hasSession()).toBe(false);
  await saveSession({ ...value, accessToken: "replacement-account" }, true);
  await expect(getAccessToken()).resolves.toBe("replacement-account");
});

test("a resolved storage deletion cannot confirm sign-out when credentials remain readable", async () => {
  const value = {
    accessToken: "previous-account",
    refreshToken: "previous-refresh",
    expiresAt: Date.now() + 300000,
  };
  await saveSession(value);
  jest.mocked(SecureStore.getItemAsync).mockResolvedValue(JSON.stringify(value));
  await expect(clearSession()).rejects.toThrow("Saved sign-in could not be removed");
  expect(hasSession()).toBe(false);
  await expect(loadSession()).rejects.toThrow("Saved sign-in could not be removed");
  jest.mocked(SecureStore.getItemAsync).mockResolvedValue(null);
  await expect(clearSession()).resolves.toBeUndefined();
  await loadSession();
  expect(hasSession()).toBe(false);
});
