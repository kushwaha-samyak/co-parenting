import { sendMessage, currentSession } from "./client";
import {
  clearSession,
  saveSession,
  selectGroup,
} from "@/features/auth/session";
import * as AuthSession from "expo-auth-session";

jest.mock("@/features/auth/runtime", () => ({
  connection: { baseURL: "https://api.example.test", authRequired: true },
}));
jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn().mockResolvedValue(null),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));
jest.mock("expo-auth-session", () => ({ refreshAsync: jest.fn() }));

afterEach(async () => {
  jest.restoreAllMocks();
  await clearSession();
  selectGroup("");
});

test("never sends a queued command after switching its workspace", async () => {
  await saveSession({ accessToken: "valid", refreshToken: "refresh", expiresAt: Date.now() + 300000 });
  selectGroup("original-workspace");
  const waiting: ((value: Response) => void)[] = [];
  const fetch = jest.spyOn(globalThis, "fetch").mockImplementation(() => new Promise((resolve) => waiting.push(resolve)));
  const occupied = [currentSession(new AbortController().signal), currentSession(new AbortController().signal)];
  const settled = Promise.allSettled(occupied);
  const rejected = expect(sendMessage("alex", { subject: "School", body: "Please pack the hat.", confirmed: false }, "original-command")).rejects.toThrow();
  await Promise.resolve(); await Promise.resolve();
  expect(fetch).toHaveBeenCalledTimes(2);
  selectGroup("replacement-workspace");
  for (const finish of waiting) finish({ ok: true, status: 200, json: async () => ({ parent: "alex" }) } as Response);
  await Promise.all([settled, rejected]);
  expect(fetch).toHaveBeenCalledTimes(2);
});

test("never posts an approved message when its workspace changes during token refresh", async () => {
  await saveSession({
    accessToken: "expired",
    refreshToken: "refresh",
    expiresAt: 0,
  });
  selectGroup("original-workspace");
  let complete!: (token: AuthSession.TokenResponse) => void;
  jest.mocked(AuthSession.refreshAsync).mockImplementation(
    () =>
      new Promise((resolve) => {
        complete = resolve;
      }),
  );
  const fetch = jest
    .spyOn(globalThis, "fetch")
    .mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({}),
    } as Response);
  const pending = sendMessage(
    "alex",
    { subject: "School", body: "Please pack the hat.", confirmed: false },
    "approved-command",
  );
  const rejected = expect(pending).rejects.toThrow();
  selectGroup("replacement-workspace");
  complete({
    accessToken: "renewed",
    issuedAt: Date.now() / 1000,
    expiresIn: 300,
  } as AuthSession.TokenResponse);
  await rejected;
  expect(fetch).not.toHaveBeenCalled();
});

test("sends with the authenticated account and active workspace without a synthetic actor header", async () => {
  await saveSession({
    accessToken: "parent-session",
    refreshToken: "parent-refresh",
    expiresAt: Date.now() + 300000,
  });
  selectGroup("shared-family");
  const fetch = jest
    .spyOn(globalThis, "fetch")
    .mockResolvedValue({
      ok: true,
      status: 201,
      json: async () => ({ id: "saved-message" }),
    } as Response);
  const draft = {
    subject: "School",
    body: "Please pack the hat.",
    confirmed: false,
  };
  await sendMessage("jordan", draft, "stable-command");
  const headers = new Headers(fetch.mock.calls[0][1]?.headers);
  expect(headers.get("Authorization")).toBe("Bearer parent-session");
  expect(headers.get("X-Group-ID")).toBe("shared-family");
  expect(headers.has("X-Local-Parent")).toBe(false);
  expect(headers.get("Idempotency-Key")).toBe("stable-command");
  expect(JSON.parse(String(fetch.mock.calls[0][1]?.body))).toEqual(draft);
});

test.each([200, 403])("discards a %s body when the workspace changes during JSON decoding", async (status) => {
  await saveSession({ accessToken: "valid", refreshToken: "refresh", expiresAt: Date.now() + 300000 });
  selectGroup("original-workspace");
  let finish!: (value: unknown) => void;
  let started!: () => void;
  const reading = new Promise<void>((resolve) => { started = resolve; });
  jest.spyOn(globalThis, "fetch").mockResolvedValue({
    ok: status === 200, status,
    json: () => { started(); return new Promise((resolve) => { finish = resolve; }); },
  } as Response);
  const pending = currentSession(new AbortController().signal);
  await reading;
  selectGroup("replacement-workspace");
  finish({ parent: "alex", code: "access_denied", message: "private previous workspace response" });
  await expect(pending).rejects.toThrow("Account changed");
});

test("discards a decoded response after another account signs in", async () => {
  await saveSession({ accessToken: "valid", refreshToken: "refresh", expiresAt: Date.now() + 300000 }, true);
  let finish!: (value: unknown) => void;
  let started!: () => void;
  const reading = new Promise<void>((resolve) => { started = resolve; });
  jest.spyOn(globalThis, "fetch").mockResolvedValue({
    ok: true, status: 200,
    json: () => { started(); return new Promise((resolve) => { finish = resolve; }); },
  } as Response);
  const pending = currentSession(new AbortController().signal);
  await reading;
  await saveSession({ accessToken: "replacement", refreshToken: "replacement-refresh", expiresAt: Date.now() + 300000 }, true);
  finish({ parent: "alex", user: { email: "previous-parent@example.test" } });
  await expect(pending).rejects.toThrow("Account changed");
});
