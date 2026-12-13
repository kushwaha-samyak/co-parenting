import { currentSession, listFiles, acceptPolicies, setResidence, setCareDeclaration, getOnboarding } from "./client";
import { clearSession, saveSession, hasSession } from "@/features/auth/session";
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
});
test("a forbidden operation preserves the valid signed-in session", async () => {
  await saveSession({
    accessToken: "valid",
    refreshToken: "refresh",
    expiresAt: Date.now() + 300000,
  });
  jest
    .spyOn(globalThis, "fetch")
    .mockResolvedValue({
      ok: false,
      status: 403,
      json: async () => ({ code: "access_denied", message: "Denied" }),
    } as Response);
  await expect(currentSession(new AbortController().signal)).rejects.toThrow(
    "Denied",
  );
  expect(hasSession()).toBe(true);
});

test("limits simultaneous hosted API requests and releases capacity after completion", async () => {
  await saveSession({ accessToken: "valid", refreshToken: "refresh", expiresAt: Date.now() + 300000 });
  const waiting: ((value: Response) => void)[] = [];
  const fetch = jest.spyOn(globalThis, "fetch").mockImplementation(() => new Promise((resolve) => waiting.push(resolve)));
  const pending = Array.from({ length: 6 }, () => currentSession(new AbortController().signal));
  try {
    await Promise.resolve(); await Promise.resolve();
    expect(fetch).toHaveBeenCalledTimes(2);
  } finally {
    for (let wave = 0; wave < 6; wave++) {
      for (const finish of waiting.splice(0)) finish({ ok: true, status: 200, json: async () => ({ parent: "alex" }) } as Response);
      await Promise.resolve(); await Promise.resolve(); await Promise.resolve();
    }
    await Promise.all(pending);
  }
  expect(fetch).toHaveBeenCalledTimes(6);
});

test("cancels a queued read without sending it or leaking admission capacity", async () => {
  await saveSession({ accessToken: "valid", refreshToken: "refresh", expiresAt: Date.now() + 300000 });
  const waiting: ((value: Response) => void)[] = [];
  const fetch = jest.spyOn(globalThis, "fetch").mockImplementation(() => new Promise((resolve) => waiting.push(resolve)));
  const occupied = [currentSession(new AbortController().signal), currentSession(new AbortController().signal)];
  const controller = new AbortController();
  const cancelled = expect(currentSession(controller.signal)).rejects.toThrow("cancelled");
  controller.abort();
  await cancelled;
  for (const finish of waiting) finish({ ok: true, status: 200, json: async () => ({ parent: "alex" }) } as Response);
  await Promise.all(occupied);
  expect(fetch).toHaveBeenCalledTimes(2);
  fetch.mockResolvedValue({ ok: true, status: 200, json: async () => ({ parent: "alex" }) } as Response);
  await expect(currentSession(new AbortController().signal)).resolves.toEqual({ parent: "alex" });
});
test("a rejected access token refreshes once and retries using the renewed token", async () => {
  await saveSession({
    accessToken: "rejected",
    refreshToken: "refresh",
    expiresAt: Date.now() + 300000,
  });
  jest
    .mocked(AuthSession.refreshAsync)
    .mockResolvedValue({
      accessToken: "renewed",
      issuedAt: Date.now() / 1000,
      expiresIn: 300,
    } as AuthSession.TokenResponse);
  const fetch = jest
    .spyOn(globalThis, "fetch")
    .mockResolvedValueOnce({ ok: false, status: 401 } as Response)
    .mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({ parent: "alex" }),
    } as Response);
  await expect(currentSession(new AbortController().signal)).resolves.toEqual({
    parent: "alex",
  });
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(
    new Headers(fetch.mock.calls[1][1]?.headers).get("Authorization"),
  ).toBe("Bearer renewed");
});
test("a late unauthorized response never retries an old request as a different account", async () => {
  await saveSession(
    {
      accessToken: "old-account",
      refreshToken: "old-refresh",
      expiresAt: Date.now() + 300000,
    },
    true,
  );
  let complete!: (r: Response) => void;
  const fetch = jest.spyOn(globalThis, "fetch").mockImplementation(
    () =>
      new Promise((resolve) => {
        complete = resolve;
      }),
  );
  const pending = currentSession(new AbortController().signal);
  await Promise.resolve();
  await Promise.resolve();
  await saveSession(
    {
      accessToken: "other-account",
      refreshToken: "other-refresh",
      expiresAt: Date.now() + 300000,
    },
    true,
  );
  complete({ ok: false, status: 401 } as Response);
  await expect(pending).rejects.toThrow("Account changed");
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(hasSession()).toBe(true);
});

test("gallery listing sends only the chosen sort, filter and search to the server", async () => {
  await saveSession({ accessToken: "valid", refreshToken: "refresh", expiresAt: Date.now() + 300000 });
  const fetch = jest.spyOn(globalThis, "fetch").mockResolvedValue({
    ok: true,
    status: 200,
    json: async () => ({ files: [], nextCursor: "" }),
  } as Response);
  await listFiles("workspace", { sort: "name", order: "asc", kind: "image", q: "beach & sun", cursor: "c1" });
  const url = new URL(String(fetch.mock.calls[0][0]));
  expect(Object.fromEntries(url.searchParams)).toEqual({ sort: "name", order: "asc", kind: "image", q: "beach & sun", cursor: "c1" });
  await listFiles("workspace", {});
  expect(new URL(String(fetch.mock.calls[1][0])).search).toBe("");
});

test.each(["network", "json"])("does not expose private native %s error details to callers", async (failure) => {
  await saveSession({ accessToken: "valid", refreshToken: "refresh", expiresAt: Date.now() + 300000 });
  const privateFailure = new Error("private-child-name https://files.example.test/private?token=synthetic-secret");
  const fetch = jest.spyOn(globalThis, "fetch");
  if (failure === "network") fetch.mockRejectedValue(privateFailure);
  else fetch.mockResolvedValue({ ok: true, status: 200, json: async () => { throw privateFailure; } } as unknown as Response);
  let caught: unknown;
  try { await currentSession(new AbortController().signal); } catch (error) { caught = error; }
  expect(caught).toBeInstanceOf(Error);
  expect(String(caught)).not.toMatch(/private-child-name|files\.example|synthetic-secret/);
  expect(String(caught)).toContain("could not be confirmed");
});

test("setup writes use verified credentials, exact payload and stable command identity", async () => {
  await saveSession({ accessToken: "valid", refreshToken: "refresh", expiresAt: Date.now() + 300000 });
  const fetch = jest.spyOn(globalThis, "fetch").mockResolvedValue({ok:true,status:200,json:async()=>({revision:1})} as Response);
  const policy={version:"v1",contentHash:"a".repeat(64),privacyAcknowledged:true as const,termsAccepted:true as const};
  await acceptPolicies(policy,"policy-command");
  const residence={location:{countryCode:"AU",subdivision:"AU-VIC"},expectedRevision:0};
  await setResidence(residence,"residence-command");
  const care={...residence,membershipId:"generation"};
  await setCareDeclaration("workspace",care,"care-command");
  const expected=[['/api/v1/profile/policy-acceptance',policy,'policy-command'],['/api/v1/profile/residence',residence,'residence-command'],['/api/v1/groups/workspace/care-declaration',care,'care-command']] as const;
  expected.forEach(([path,body,key],index)=>{
    const [url,init]=fetch.mock.calls[index];const headers=new Headers(init?.headers);
    expect(url).toBe("https://api.example.test"+path);expect(init?.method).toBe("PUT");
    expect(headers.get("Authorization")).toBe("Bearer valid");expect(headers.get("Idempotency-Key")).toBe(key);expect(JSON.parse(init?.body as string)).toEqual(body);
  });
  const controller=new AbortController();await getOnboarding(controller.signal);
  expect(fetch.mock.calls[3][0]).toBe("https://api.example.test/api/v1/onboarding");
});
