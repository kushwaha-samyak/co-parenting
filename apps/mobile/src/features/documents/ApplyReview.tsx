import { useRef, useState } from "react";
import { ScrollView, Text, View } from "react-native";
import type { components } from "@/api/openapi.gen";
import { Button } from "@/ui/Button";
import { Checkbox } from "@/ui/Checkbox";
import { RulesSummary, kindLabels, type ParentLabels } from "./RulesSummary";
type Props = {
  ordersExist?: boolean;
  parentLabels?: ParentLabels;
  document: components["schemas"]["ParentingDocument"];
  revision: number;
  apply: (
    id: string,
    input: components["schemas"]["ApplyDocumentInput"],
    commandId: string,
  ) => Promise<unknown>;
  makeCommandId: () => string;
  onApplied: () => void;
  onClose: () => void;
  onRefresh: () => Promise<unknown>;
};
export function ApplyReview({
  document,
  revision,
  apply,
  makeCommandId,
  onApplied,
  onClose,
  onRefresh,
  ordersExist = false,
  parentLabels,
}: Props) {
  const [confirmedRevision, setConfirmedRevision] = useState<number>();
  const confirmed = confirmedRevision === revision;
  const setConfirmed = (value: boolean) =>
    setConfirmedRevision(value ? revision : undefined);
  const [busy, setBusy] = useState(false);
  const [uncertain, setUncertain] = useState(false);
  const [stale, setStale] = useState(false);
  const [reloading, setReloading] = useState(false);
  const [error, setError] = useState("");
  const command = useRef<{ id: string; revision: number } | undefined>(
    undefined,
  );
  async function reload() {
    if (reloading) return;
    setReloading(true);
    try {
      await onRefresh();
      onClose();
    } catch {
      setError(
        "The document library could not be refreshed. Keep your review and try again.",
      );
    } finally {
      setReloading(false);
    }
  }
  async function submit() {
    if (busy || (!command.current && (!confirmed || stale))) return;
    command.current ??= { id: makeCommandId(), revision };
    setBusy(true);
    setError("");
    try {
      await apply(
        document.id,
        { confirmed: true, expectedRevision: command.current.revision },
        command.current.id,
      );
      onApplied();
    } catch (error) {
      const definitive =
        error &&
        typeof error === "object" &&
        "status" in error &&
        typeof error.status === "number" &&
        error.status < 500;
      if (definitive) {
        command.current = undefined;
        setConfirmed(false);
        setUncertain(false);
      } else setUncertain(true);
      const changed =
        definitive && "code" in error && error.code === "library_changed";
      setStale(!!changed);
      setError(
        changed
          ? "The library changed. Reload it and review the current version before applying."
          : definitive && error instanceof Error
            ? error.message
            : "The result is uncertain. Retry the same apply to recover it.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <ScrollView
      contentContainerStyle={{ padding: 20, gap: 16 }}
      keyboardShouldPersistTaps="handled"
    >
      <Text
        accessibilityRole="header"
        className="text-2xl font-semibold text-ink"
      >
        Review applied rules
      </Text>
      <Text className="text-xl font-semibold text-ink">{document.title}</Text>
      <Text className="text-muted">
        {kindLabels[document.kind]} · version {document.version} · signed{" "}
        {document.signedDate}
      </Text>
      <Text className="leading-6 text-ink">{document.sourceText}</Text>
      <RulesSummary rules={document.rules} parentLabels={parentLabels} />
      {ordersExist && document.kind !== "orders" ? (
        <Text accessibilityRole="alert" className="leading-6 text-red-800">
          Court orders are saved in this library. Check any conflicting terms
          before applying a different document. The app cannot determine legal
          precedence.
        </Text>
      ) : null}
      <View className="gap-3 rounded-2xl bg-white p-4">
        <Text className="leading-6 text-ink">
          Applying this version replaces the current rules for care, handovers
          and message checks. Previous versions remain saved. This local action
          records your review; it does not establish legal authority or the
          other parent’s agreement.
        </Text>
        <Checkbox
          label="I reviewed this version and want to replace the applied rules"
          checked={confirmed}
          onChange={setConfirmed}
          disabled={busy || uncertain || stale}
        />
      </View>
      {error ? (
        <Text accessibilityRole="alert" className="leading-6 text-red-800">
          {error}
        </Text>
      ) : null}
      {stale ? (
        <Button
          label={reloading ? "Reloading library…" : "Reload document library"}
          disabled={reloading}
          onPress={() => {
            void reload();
          }}
        />
      ) : (
        <Button
          label={
            busy
              ? "Applying…"
              : uncertain
                ? "Retry same apply"
                : "Apply reviewed rules"
          }
          disabled={busy || (!confirmed && !uncertain)}
          onPress={() => {
            void submit();
          }}
        />
      )}
      <Button
        secondary
        label="Back to library"
        disabled={busy || uncertain || reloading}
        onPress={onClose}
      />
    </ScrollView>
  );
}
