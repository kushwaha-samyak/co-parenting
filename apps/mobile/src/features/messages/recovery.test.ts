import * as SecureStore from "expo-secure-store";
import { messageRecovery } from "./recovery";

jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: "device-only",
}));
jest.mock("expo-crypto", () => ({
  CryptoDigestAlgorithm: { SHA256: "SHA256" },
  digestStringAsync: async (_: string, value: string) =>
    jest.requireActual("crypto").createHash("sha256").update(value).digest("hex"),
}));

const values = new Map<string, string>();
const command = {
  id: "approved-command",
  draft: { subject: "School", body: "Please pack the hat.", confirmed: true },
};
beforeEach(() => {
  values.clear();
  jest.mocked(SecureStore.getItemAsync).mockImplementation(async (key) => values.get(key) ?? null);
  jest.mocked(SecureStore.setItemAsync).mockImplementation(async (key, value) => { values.set(key, value); });
  jest.mocked(SecureStore.deleteItemAsync).mockImplementation(async (key) => { values.delete(key); });
});

test("reopens the exact approved command only in its account, family and server scope", async () => {
  const scope = ["https://dev.example", "parent-a", "family-a"];
  await messageRecovery(scope).save(command);
  expect(await messageRecovery(scope).load()).toEqual(command);
  for (const other of [
    ["https://other.example", "parent-a", "family-a"],
    ["https://dev.example", "parent-b", "family-a"],
    ["https://dev.example", "parent-a", "family-b"],
  ]) expect(await messageRecovery(other).load()).toBeNull();
  expect(SecureStore.setItemAsync).toHaveBeenCalledWith(
    expect.any(String), expect.any(String),
    { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY },
  );
  await messageRecovery(scope).clear();
  expect(await messageRecovery(scope).load()).toBeNull();
  expect(values.size).toBe(0);
});

test("protects maximum-length Unicode payloads without oversized native values", async () => {
  const recovery = messageRecovery(["local", "alex", "family"]);
  const large = { ...command, draft: { ...command.draft, body: "😀".repeat(4000) } };
  await recovery.save(large);
  expect(await recovery.load()).toEqual(large);
  for (const value of values.values()) expect(jest.requireActual("buffer").Buffer.byteLength(value)).toBeLessThan(2048);
  for (const value of values.values()) {
    expect(Array.from(value).some((character) => character.length === 1 && /[\uD800-\uDFFF]/.test(character))).toBe(false);
  }
});

test("refuses to replace an unresolved command, including changed text under its ID", async () => {
  const recovery = messageRecovery(["local", "alex", "family"]);
  await recovery.save(command);
  await expect(recovery.save({ ...command, draft: { ...command.draft, body: "Changed" } })).rejects.toThrow();
  await expect(recovery.save({ ...command, id: "replacement" })).rejects.toThrow();
  expect(await recovery.load()).toEqual(command);
});

test("partial storage writes never appear as an approved command", async () => {
  const recovery = messageRecovery(["local", "alex", "family"]);
  jest.mocked(SecureStore.setItemAsync).mockRejectedValueOnce(new Error("locked"));
  await expect(recovery.save(command)).rejects.toThrow();
  expect(await recovery.load()).toBeNull();
  await recovery.save(command);
  expect(await recovery.load()).toEqual(command);
});

test("missing committed chunks fail closed rather than enabling a new send", async () => {
  const recovery = messageRecovery(["local", "alex", "family"]);
  await recovery.save(command);
  values.delete([...values.keys()].find((key) => key.endsWith(".0"))!);
  await expect(recovery.load()).rejects.toThrow();
});
