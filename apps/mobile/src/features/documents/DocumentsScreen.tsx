import { usePersonLabel } from "@/features/groups/usePersonLabel";
import { useState } from "react";
import { ActivityIndicator, FlatList, Text, View } from "react-native";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { router, Stack } from "expo-router";
import * as Crypto from "expo-crypto";
import { applyDocument, listDocuments, saveDocument } from "@/api/client";
import type { components } from "@/api/openapi.gen";
import { Button } from "@/ui/Button";
import { Screen } from "@/ui/Screen";
import { DocumentEditor } from "./DocumentEditor";
import { ApplyReview } from "./ApplyReview";
import { kindLabels } from "./RulesSummary";
type Document = components["schemas"]["ParentingDocument"];
export function DocumentsScreen() {
 const personLabel=usePersonLabel();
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
    <Screen title="Documents">
      <Stack.Screen options={{ gestureEnabled: !editing && !selected }} />
      {editing ? (
        <DocumentEditor
          ordersExist={library.data?.documents.some(
            (item) => item.kind === "orders",
          )}
          revision={library.data?.revision ?? 0}
          save={(input, commandId) => saveDocument("alex", input, commandId)}
          makeCommandId={Crypto.randomUUID}
          onCancel={() => setEditing(false)}
          onSaved={changed}
          onRefresh={() => library.refetch({ throwOnError: true })}
        />
      ) : selected ? (
        <ApplyReview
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
              : (library.data?.documents.slice().reverse() ?? [])
          }
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ padding: 20, gap: 16 }}
          ListHeaderComponent={
            <View className="gap-4">
              <Button
                secondary
                label="Back to Family"
                onPress={() => router.replace("/(tabs)/family")}
              />
              <Text className="leading-6 text-muted">
                Keep the source and reviewed rules together. One document can
                guide care and message checks; other versions stay as
                references.
              </Text>
              <Text className="text-sm text-muted">
                Testing as Alex · shared synthetic family
              </Text>
              {saved ? (
                <Text
                  accessibilityLiveRegion="polite"
                  className="font-semibold text-forest"
                >
                  Document saved. The library below shows the current applied
                  version.
                </Text>
              ) : null}
              {library.isPending ? <ActivityIndicator color="#2E6B5A" /> : null}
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
