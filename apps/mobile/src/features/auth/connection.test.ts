import { resolveConnection } from "./connection";

test.each([
  "http://127.0.0.1:8080",
  "http://localhost:8080/",
  "http://10.0.2.2:8080",
])("explicit auth off uses the local synthetic API %s", (url) => {
  expect(resolveConnection(url, "off", "ios")).toEqual({
    baseURL: url.replace(/\/$/, ""),
    authRequired: false,
  });
});
test("defaults to local synthetic mode without environment configuration", () => {
  expect(resolveConnection(undefined, undefined, "ios")).toEqual({
    baseURL: "http://127.0.0.1:8080",
    authRequired: false,
  });
  expect(resolveConnection(undefined, "off", "android").baseURL).toBe(
    "http://10.0.2.2:8080",
  );
});
test.each([undefined, "auto", "on"])(
  "remote API keeps authentication for %s",
  (mode) => {
    expect(
      resolveConnection("https://example.com", mode, "ios").authRequired,
    ).toBe(true);
  },
);
test.each([
  "https://example.com",
  "http://127.0.0.1.example.com",
  "http://localhost@evil.com",
  "http://192.168.1.1:8080",
])("cannot turn off authentication for %s", (url) => {
  expect(() => resolveConnection(url, "off", "ios")).toThrow(
    "Auth off requires a local API",
  );
});
test("rejects invalid modes and insecure remote connections", () => {
  expect(() =>
    resolveConnection("http://localhost:8080", "false", "ios"),
  ).toThrow("AUTH_MODE");
  expect(() => resolveConnection("http://example.com", "on", "ios")).toThrow(
    "HTTPS",
  );
  expect(() => resolveConnection("bad", "auto", "ios")).toThrow("HTTPS");
});
