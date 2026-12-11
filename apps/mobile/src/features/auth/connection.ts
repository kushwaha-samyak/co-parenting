/** Local actor selection is synthetic test identity; hosted APIs always authenticate. */
export function resolveConnection(
  configuredURL: string | undefined,
  configuredMode: string | undefined,
  platform: string,
) {
  const baseURL = (configuredURL ?? (platform === "android" ? "http://10.0.2.2:8080" : "http://127.0.0.1:8080")).replace(/\/$/, "");
  const mode = configuredMode ?? "auto";
  if (mode !== "auto" && mode !== "on" && mode !== "off")
    throw new Error("EXPO_PUBLIC_AUTH_MODE must be auto, on or off.");
  const local = /^http:\/\/(127\.0\.0\.1|localhost|10\.0\.2\.2)(:\d+)?$/.test(baseURL);
  if (mode === "off" && !local)
    throw new Error("Auth off requires a local API at 127.0.0.1, localhost or the Android emulator host.");
  if (!local && !baseURL.startsWith("https://"))
    throw new Error("Remote API connections require HTTPS.");
  return { baseURL, authRequired: mode === "on" || !local };
}
