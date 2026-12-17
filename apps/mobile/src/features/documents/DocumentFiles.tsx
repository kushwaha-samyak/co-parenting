import { ActivityIndicator, Text, View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { listFiles } from "@/api/client";
import type { components } from "@/api/openapi.gen";
import { useAccount } from "@/features/auth/HostedGate";
import { fileDate, fileSize, fileTypesHint } from "@/features/gallery/format";
import { useFileTransfer } from "@/features/gallery/useFileTransfer";
import { FileReader } from "@/features/reader/FileReader";
import { ActionRow } from "@/ui/ActionRow";
import { Button } from "@/ui/Button";
import { useTheme } from "@/ui/theme";
import { kindLabels } from "./RulesSummary";

type Kind = components["schemas"]["DocumentKind"];

/** Private source files for one document type, filed by a visible name prefix. */
export function DocumentFiles({ kind }: { kind: Kind }) {
  const account = useAccount();
  return (
    <View className="gap-3 rounded-3xl bg-white p-5">
      <Text
        accessibilityRole="header"
        className="text-lg font-semibold text-ink"
      >
        Uploaded files
      </Text>
      {account ? (
        <SignedInFiles
          key={`${account.user.id}:${account.group.id}:${kind}`}
          account={account}
          kind={kind}
        />
      ) : (
        <Text className="text-sm text-muted">
          Sign in to upload files. This local preview has no account, so you can
          enter the details below instead.
        </Text>
      )}
    </View>
  );
}

function SignedInFiles({
  account,
  kind,
}: {
  account: NonNullable<ReturnType<typeof useAccount>>;
  kind: Kind;
}) {
  const { colors } = useTheme();
  const transfer = useFileTransfer();
  const prefix = `${kindLabels[kind]} - `;
  const files = useQuery({
    queryKey: ["files", account.group.id, account.user.id, "document", kind],
    queryFn: ({ signal }) =>
      listFiles(
        account.group.id,
        {
          cursor: "",
          sort: "date",
          order: "desc",
          kind: "all",
          q: prefix,
          scope: "personal",
        },
        signal,
      ),
  });
  const records = (files.data?.files ?? []).filter((file) =>
    file.name.startsWith(prefix),
  );
  return (
    <>
      {files.isPending ? (
        <ActivityIndicator
          accessibilityLabel="Loading files"
          color={colors.forest}
        />
      ) : files.isError ? (
        <>
          <Text accessibilityRole="alert" className="text-sm text-ink">
            Your uploaded files could not be loaded.
          </Text>
          <Button
            secondary
            label="Retry loading files"
            onPress={() => void files.refetch()}
          />
        </>
      ) : records.length === 0 ? (
        <Text className="text-sm text-muted">No files uploaded yet.</Text>
      ) : (
        records.map((file) => {
          const name = file.name.slice(prefix.length);
          return file.status === "ready" ? (
            <ActionRow
              key={file.id}
              label={`${name} · ${fileSize(file.size)} · ${fileDate(file.createdAt)}`}
              accessibilityLabel={`Open ${name}`}
              disabled={transfer.busy}
              onPress={() => void transfer.open(file, "inline")}
            />
          ) : (
            <Text key={file.id} className="text-sm text-muted">
              {name} · Upload not finished. Resume it in My records.
            </Text>
          );
        })
      )}
      <FileReader transfer={transfer} />
      <Button
        label="Upload a file"
        disabled={transfer.busy}
        onPress={() => void transfer.upload("files", undefined, prefix)}
      />
      <Button
        secondary
        label="Take a photo of it"
        disabled={transfer.busy}
        onPress={() => void transfer.upload("camera", undefined, prefix)}
      />
      {transfer.busy ? (
        <ActivityIndicator
          accessibilityLabel="Working on file"
          color={colors.forest}
        />
      ) : null}
      {transfer.message ? (
        <Text accessibilityRole="alert" className="text-sm text-ink">
          {transfer.message}
        </Text>
      ) : null}
      {transfer.canRetry ? (
        <Button
          secondary
          label="Retry last upload"
          disabled={transfer.busy}
          onPress={() => void transfer.retry()}
        />
      ) : null}
      {transfer.cameraDenied ? (
        <Button
          secondary
          label="Open settings"
          onPress={() => void transfer.openSettings()}
        />
      ) : null}
      <Text className="text-sm text-muted">
        {fileTypesHint} Files stay private to you until you share them.
      </Text>
      <ActionRow
        label="Share or delete in My records"
        onPress={() => router.push("/gallery")}
      />
    </>
  );
}
