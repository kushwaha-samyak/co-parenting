import { createContext, useContext, useEffect, useRef } from "react";
import { Alert, BackHandler, Keyboard } from "react-native";

export type DraftExit = { locked: boolean; leave: () => void };
/** Lets an open draft take over the back arrow of the Screen around it. */
export const DraftExitContext = createContext<
  ((exit: DraftExit | undefined) => void) | null
>(null);

/** Handles Android's Back button while active. iPhone has no equivalent. */
export function useAndroidBack(active: boolean, onBack: () => void) {
  const latest = useRef(onBack);
  useEffect(() => {
    latest.current = onBack;
  });
  useEffect(() => {
    if (!active) return;
    const listener = BackHandler.addEventListener("hardwareBackPress", () => {
      latest.current();
      return true;
    });
    return () => listener.remove();
  }, [active]);
}

/**
 * Asks before an unsaved draft is lost, from the returned action, the Screen's
 * back arrow or Android's Back button. A locked draft cannot be left.
 */
export function useDiscardDraft({
  locked,
  title,
  detail,
  onDiscard,
}: {
  locked: boolean;
  title: string;
  detail: string;
  onDiscard: () => void;
}) {
  const register = useContext(DraftExitContext);
  function discard() {
    if (locked) return;
    Alert.alert(title, detail, [
      { text: "Keep editing", style: "cancel" },
      { text: "Discard draft", style: "destructive", onPress: onDiscard },
    ]);
  }
  const latest = useRef(discard);
  useEffect(() => {
    latest.current = discard;
  });
  useAndroidBack(true, () => {
    if (Keyboard.isVisible()) {
      Keyboard.dismiss();
      return;
    }
    discard();
  });
  useEffect(() => {
    register?.({ locked, leave: () => latest.current() });
    return () => register?.(undefined);
  }, [register, locked]);
  return discard;
}
