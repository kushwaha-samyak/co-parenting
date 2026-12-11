import { Platform } from "react-native";
import { resolveConnection } from "./connection";

export const connection = resolveConnection(
  process.env.EXPO_PUBLIC_API_URL,
  process.env.EXPO_PUBLIC_AUTH_MODE,
  Platform.OS,
);
