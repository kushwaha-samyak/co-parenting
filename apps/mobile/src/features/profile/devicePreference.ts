import { useState } from "react";
import * as SecureStore from "expo-secure-store";
import { useAccount } from "@/features/auth/HostedGate";

function read<T extends string>(key: string, options: readonly T[]) {
  try {
    const saved = SecureStore.getItem(key);
    return options.find((option) => option === saved);
  } catch {
    return undefined;
  }
}

/**
 * A private, device-only preference for this account. It is never sent to the
 * server or shared, and grants or changes nothing.
 */
export function useDevicePreference<T extends string>(
  name: string,
  options: readonly T[],
) {
  const userId = useAccount()?.user.id ?? "local";
  const key = `${name}.${userId.replace(/[^\w.-]/g, "_")}`;
  const [state, setState] = useState(() => ({
    key,
    value: read(key, options),
  }));
  const current =
    state.key === key ? state : { key, value: read(key, options) };
  if (current !== state) setState(current);
  return {
    value: current.value,
    /** Re-reads a choice made on another screen. */
    reload() {
      const value = read(key, options);
      setState((old) =>
        old.key === key && old.value === value ? old : { key, value },
      );
    },
    /** Returns false when the choice could not be remembered. */
    choose(value: T) {
      setState({ key, value });
      try {
        SecureStore.setItem(key, value);
        return true;
      } catch {
        return false;
      }
    },
  };
}
