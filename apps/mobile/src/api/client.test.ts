import { checkDraft } from "./client";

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
    const rejected = expect(pending).rejects.toThrow("request aborted");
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
