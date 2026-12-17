import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Text } from "react-native";
import { Button } from "@/ui/Button";
import { FormField } from "@/ui/FormField";
import { SelectField } from "@/ui/SelectField";

const notListed = "Not listed";

/**
 * An optional place name chosen from a looked-up list. Typing always works when
 * the list cannot help. `lookup` is undefined until there is something to list.
 */
export function PlaceField({
  label,
  plural,
  lookup,
  value,
  onType,
  onPick,
}: {
  label: string;
  plural: string;
  lookup?: {
    queryKey: string[];
    queryFn: (context: { signal: AbortSignal }) => Promise<string[]>;
  };
  value: string;
  onType: (value: string) => void;
  onPick: (value: string) => void;
}) {
  const [typing, setTyping] = useState(false);
  const list = useQuery({
    queryKey: lookup?.queryKey ?? ["no-place-list"],
    queryFn: lookup?.queryFn ?? (async () => []),
    enabled: !!lookup,
    staleTime: Infinity,
    retry: false,
  });
  const names = (lookup && list.data) || [];
  if (list.isLoading)
    return <Text className="text-muted">Loading {plural}…</Text>;
  if (names.length && !typing && (!value || names.includes(value)))
    return (
      <SelectField
        label={label}
        placeholder="Optional. Choose from the list"
        searchable
        value={value}
        options={names}
        alwaysShow={notListed}
        onChange={(name) => {
          setTyping(name === notListed);
          onPick(name === notListed ? "" : name);
        }}
      />
    );
  const failed = !!lookup && list.isError;
  return (
    <>
      <FormField
        label={label}
        hint={
          failed
            ? "Optional. The list could not be loaded. You can type it instead."
            : "Optional"
        }
        value={value}
        maxLength={80}
        onChangeText={onType}
      />
      {names.length ? (
        <Button
          variant="text"
          label={`Choose from listed ${plural}`}
          onPress={() => {
            setTyping(false);
            onPick("");
          }}
        />
      ) : failed ? (
        <Button
          variant="text"
          label={`Retry ${plural}`}
          onPress={() => void list.refetch()}
        />
      ) : null}
    </>
  );
}
