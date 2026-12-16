import { Platform } from "react-native";
import { checkDraft, listMessages } from "./client";

test("bounds the message-check wait and aborts its network request", async () => {
  jest.useFakeTimers();
  const fetchMock = jest.spyOn(globalThis, "fetch").mockImplementation(
    (_url, options) =>
      new Promise((_resolve, reject) => {
        options?.signal?.addEventListener("abort", () =>
          reject(new Error("request aborted")),
        );
      }),
  );
  try {
    const caller = new AbortController();
    const pending = checkDraft(
      { subject: "Hat", body: "Please pack the hat" },
      caller.signal,
    );
  const rejected = expect(pending).rejects.toThrow("cancelled or timed out");
    await jest.advanceTimersByTimeAsync(10000);
    const signal = fetchMock.mock.calls[0][1]?.signal;
    expect(signal?.aborted).toBe(true);
    await rejected;
    expect(caller.signal.aborted).toBe(false);
  } finally {
    fetchMock.mockRestore();
    jest.useRealTimers();
  }
});


test("local auth-off reads use the selected synthetic actor without credentials", async () => {
 const fetchMock = jest.spyOn(globalThis, "fetch").mockResolvedValue({
  ok: true, status: 200, json: async () => [],
 } as unknown as Response);
 try {
  await expect(listMessages("jordan", new AbortController().signal)).resolves.toEqual([]);
  const [url, options] = fetchMock.mock.calls[0];
  // The Android emulator reaches the host machine through 10.0.2.2.
  const host = Platform.OS === "android" ? "10.0.2.2" : "127.0.0.1";
  expect(url).toBe(`http://${host}:8080/api/v1/messages`);
  const headers = new Headers(options?.headers);
  expect(headers.get("X-Local-Parent")).toBe("jordan");
  expect(headers.has("Authorization")).toBe(false);
 } finally { fetchMock.mockRestore(); }
});
