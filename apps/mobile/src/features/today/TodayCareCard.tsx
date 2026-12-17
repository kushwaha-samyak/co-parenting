import { Text, View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { getCareMonth, listDocuments } from "@/api/client";
import { Button } from "@/ui/Button";
import { TodayCare } from "./TodayCare";
import { familyDate, useFamilyNow } from "@/features/calendar/familyClock";
export function TodayCareCard() {
  const now = useFamilyNow();
  const library = useQuery({
    queryKey: ["documents"],
    queryFn: ({ signal }) => listDocuments("alex", signal),
  });
  const applied = library.data?.documents.find(
    (item) => item.id === library.data?.appliedDocumentId,
  );
  const date = familyDate(now, applied?.rules.timezone);
  const month = date.slice(0, 7);
  const calendar = useQuery({
    queryKey: ["care", month],
    enabled: library.isSuccess,
    queryFn: ({ signal }) => getCareMonth("alex", month, signal),
  });
  const mismatch =
    calendar.data &&
    library.data &&
    calendar.data.documentId !== library.data.appliedDocumentId;
  return (
    <View className="gap-4 rounded-2xl border border-line bg-white p-4">
      {library.isError || calendar.isError || mismatch ? (
        <>
          <Text accessibilityRole="alert" className="leading-6 text-muted">
            Care is unavailable or the applied rules changed. Refresh to see the
            current arrangement.
          </Text>
          <Button
            secondary
            label="Retry today’s care"
            onPress={() => {
              void library.refetch();
              void calendar.refetch();
            }}
          />
        </>
      ) : library.isPending || calendar.isPending ? (
        <Text className="text-muted">Loading today’s care…</Text>
      ) : calendar.data ? (
        <TodayCare month={calendar.data} date={date} now={now} />
      ) : null}
      <Button
        secondary
        label={applied ? "View care calendar" : "Review parenting documents"}
        onPress={() => router.push(applied ? "/calendar" : "/documents")}
      />
    </View>
  );
}
