import { useRef, useState } from "react";
import * as Crypto from "expo-crypto";
import { APIError } from "@/api/client";

export function useReviewCommand(refresh: () => Promise<unknown>) {
  const command = useRef<null | {
    key: string;
    run: (key: string) => Promise<unknown>;
    uncertain: boolean;
  }>(null);
  const [busy, setBusy] = useState(false),
    [pending, setPending] = useState(false),
    [message, setMessage] = useState("");
  const working = useRef(false);
  const [expired, setExpired] = useState(false);
  async function execute(run?: (key: string) => Promise<unknown>) {
    if (working.current) return;
    if (!command.current) {
      if (!run) return;
      command.current = { key: Crypto.randomUUID(), run, uncertain: false };
    }
    working.current = true;
    setBusy(true);
    setPending(true);
    setMessage("");
    const current = command.current;
    try {
      await current.run(current.key);
      command.current = null;
      setPending(false);
      setMessage("Saved. Reloading the current result.");
      await refresh();
      setMessage("Current result loaded.");
    } catch (error) {
      if (command.current) {
        if (
          !current.uncertain &&
          error instanceof APIError &&
          error.status >= 400 &&
          error.status < 500
        ) {
          command.current = null;
          setPending(false);
          setMessage(error.message);
        } else {
          current.uncertain = true;
          setExpired(
            error instanceof APIError && error.code === "review_expired",
          );
          setMessage(
            "The result is uncertain. Retry the same review command before starting another. You can also reload to inspect current status. Leaving this screen loses this in-memory recovery; no sensitive drafts are stored.",
          );
        }
      } else
        setMessage(
          "Saved, but readback is unavailable. Reload current status.",
        );
    } finally {
      working.current = false;
      setBusy(false);
    }
  }
  async function acknowledgeExpiry() {
    if (!expired || working.current) return;
    working.current = true;
    setBusy(true);
    try {
      await refresh();
      command.current = null;
      setPending(false);
      setExpired(false);
      setMessage(
        "The original request has expired. Review the current state and give fresh consent before another request.",
      );
    } catch {
      setMessage(
        "Current status could not be loaded. Keep the original command and retry.",
      );
    } finally {
      working.current = false;
      setBusy(false);
    }
  }
  return { busy, pending, message, execute, expired, acknowledgeExpiry };
}
