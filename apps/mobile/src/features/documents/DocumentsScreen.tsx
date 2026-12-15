import { useTheme } from "@/ui/theme";
import { useCareParentLabels } from "@/features/calendar/useCareParentLabels";
import { usePersonLabel } from "@/features/groups/usePersonLabel";
import { useState } from "react";
import { ActivityIndicator, FlatList, Text, View } from "react-native";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { router, Stack, useLocalSearchParams } from "expo-router";
import * as Crypto from "expo-crypto";
import { applyDocument, listDocuments, saveDocument } from "@/api/client";
import type { components } from "@/api/openapi.gen";
import { Button } from "@/ui/Button";
import { Screen } from "@/ui/Screen";
import { DocumentEditor } from "./DocumentEditor";
import { ApplyReview } from "./ApplyReview";
import { DocumentFiles } from "./DocumentFiles";
import { documentKinds, kindLabels } from "./RulesSummary";
import { StatusText } from "@/ui/StatusText";
type Document = components["schemas"]["ParentingDocument"];
export function DocumentsScreen() {
  const { colors } = useTheme();
  const params = useLocalSearchParams<{ kind?: string }>();
  const kind = documentKinds.find((value) => value === params.kind);
  const personLabel = usePersonLabel();
  const parentLabels = useCareParentLabels();
  const [editing, setEditing] = useState(false);
  const [selected, setSelected] = useState<Document>();
  const [saved, setSaved] = useState(false);
  const client = useQueryClient();
  const library = useQuery({
    queryKey: ["documents"],
    queryFn: ({ signal }) => listDocuments("alex", signal),
  });
  const refresh = () => {
    void client.invalidateQueries({ queryKey: ["documents"] });
  };
  const changed = () => {
    setEditing(false);
    setSelected(undefined);
    setSaved(true);
    refresh();
    void client.invalidateQueries({ queryKey: ["care"] });
    void client.invalidateQueries({ queryKey: ["messages"] });
  };
  return (
    <Screen
      title={kind ? kindLabels[kind] : "Parenting documents"}
      onBack={
        !editing && !selected
          ? () => {
              if (router.canGoBack()) router.back();
              else router.replace("/parenting-approach");
            }
          : undefined
      }
    >
      <Stack.Screen options={{ gestureEnabled: !editing && !selected }} />
      {editing ? (
        <DocumentEditor
          parentLabels={parentLabels}
          ordersExist={library.data?.documents.some(
            (item) => item.kind === "orders",
          )}
          revision={library.data?.revision ?? 0}
          save={(input, commandId) => saveDocument("alex", input, commandId)}
          kind={kind}
          makeCommandId={Crypto.randomUUID}
          onCancel={() => setEditing(false)}
          onSaved={changed}
          onRefresh={() => library.refetch({ throwOnError: true })}
        />
      ) : selected ? (
        <ApplyReview
          parentLabels={parentLabels}
          ordersExist={library.data?.documents.some(
            (item) => item.kind === "orders",
          )}
          document={selected}
          revision={library.data?.revision ?? 0}
          apply={(id, input, commandId) =>
            applyDocument("alex", id, input, commandId)
          }
          makeCommandId={Crypto.randomUUID}
          onApplied={changed}
          onClose={() => setSelected(undefined)}
          onRefresh={() => library.refetch({ throwOnError: true })}
        />
      ) : (
        <FlatList
          data={
            library.isError
              ? []
              : (library.data?.documents ?? [])
                  .filter((item) => !kind || item.kind === kind)
                  .reverse()
          }
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ padding: 20, gap: 16 }}
          ListHeaderComponent={
            <View className="gap-4">
              {kind ? <DocumentFiles kind={kind} /> : null}
              <Text className="leading-6 text-muted">
                Keep the source and reviewed rules together. One document can
                guide care and message checks; other versions stay as
                references.
              </Text>
              {saved ? (
                <StatusText
                  className="font-semibold text-forest"
                >
                  Document saved. The library below shows the current applied
                  version.
                </StatusText>
              ) : null}
              {library.isPending ? (
                <ActivityIndicator color={colors.forest} />
              ) : null}
              {library.isError ? (
                <View className="gap-3">
                  <Text accessibilityRole="alert">
                    The document library could not be loaded. Retry before
                    adding or applying a document.
                  </Text>
                  <Button
                    secondary
                    label="Retry document library"
                    onPress={() => {
                      void library.refetch();
                    }}
                  />
                </View>
              ) : null}
              <Button
                label="Add reviewed document"
                disabled={
                  !library.data || library.isError || library.isFetching
                }
                onPress={() => {
                  setSaved(false);
                  setEditing(true);
                }}
              />
            </View>
          }
          ListEmptyComponent={
            !library.isPending && !library.isError ? (
              <View className="gap-3 rounded-3xl bg-white p-5">
                <Text className="text-xl font-semibold text-ink">
                  Your documents start here
                </Text>
                <Text className="leading-6 text-muted">
                  Add your source text and review its rules. Nothing changes
                  until you choose to apply a document.
                </Text>
              </View>
            ) : null
          }
          renderItem={({ item }) => (
            <View className="gap-3 rounded-3xl bg-white p-5">
              <Text className="text-sm font-semibold text-forest">
                {item.id === library.data?.appliedDocumentId
                  ? "APPLIED TO CARE"
                  : "REFERENCE ONLY"}
              </Text>
              <Text
                accessibilityRole="header"
                className="text-xl font-semibold text-ink"
              >
                {item.title}
              </Text>
              <Text className="text-muted">
                {kindLabels[item.kind]} · version {item.version} · signed{" "}
                {item.signedDate}
              </Text>
              <Text className="text-sm text-muted">
                Reviewed by {personLabel(item.reviewedBy)}
              </Text>
              <Button
                secondary
                label={`Review ${item.title}, version ${item.version}`}
                disabled={library.isError || library.isFetching}
                onPress={() => setSelected(item)}
              />
            </View>
          )}
        />
      )}
    </Screen>
  );
}
