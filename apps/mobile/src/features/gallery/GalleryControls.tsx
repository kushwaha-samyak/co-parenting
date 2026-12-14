import { useState } from "react";
import { Button } from "@/ui/Button";
import { ScrollView, View } from "react-native";
import { Choice } from "@/ui/Choice";
import { FormField } from "@/ui/FormField";

export type Sort = "date" | "name" | "size" | "kind";
export type Order = "asc" | "desc";
export type Kind = "all" | "image" | "document";

const kinds: [Kind, string][] = [
  ["all", "All"],
  ["image", "Photos"],
  ["document", "Documents"],
];
const sorts: Record<
  Sort,
  { first: Order; labels: Record<Order, string>; idle: string }
> = {
  date: {
    first: "desc",
    idle: "Date",
    labels: { desc: "Newest first", asc: "Oldest first" },
  },
  name: {
    first: "asc",
    idle: "Name",
    labels: { asc: "Name A–Z", desc: "Name Z–A" },
  },
  size: {
    first: "desc",
    idle: "Size",
    labels: { desc: "Largest first", asc: "Smallest first" },
  },
  kind: {
    first: "asc",
    idle: "Type",
    labels: { asc: "Type A–Z", desc: "Type Z–A" },
  },
};

export function nextSort(current: { sort: Sort; order: Order }, pressed: Sort) {
  if (current.sort === pressed)
    return {
      sort: pressed,
      order: current.order === "asc" ? ("desc" as const) : ("asc" as const),
    };
  return { sort: pressed, order: sorts[pressed].first };
}

export function GalleryControls(props: {
  search: string;
  onSearch: (text: string) => void;
  kind: Kind;
  onKind: (kind: Kind) => void;
  sort: Sort;
  order: Order;
  onSort: (sort: Sort) => void;
}) {
  const [sorting, setSorting] = useState(false);
  return (
    <View className="gap-3">
      <FormField
        label="Search files"
        value={props.search}
        onChangeText={props.onSearch}
        placeholder="File name"
        returnKeyType="search"
        maxLength={100}
      />
      <ScrollView
        horizontal
        keyboardShouldPersistTaps="handled"
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 8 }}
        accessibilityRole="radiogroup"
        accessibilityLabel="Show"
      >
        {kinds.map(([value, label]) => (
          <Choice
            key={value}
            label={label}
            selected={props.kind === value}
            onPress={() => props.onKind(value)}
          />
        ))}
      </ScrollView>
      <Button
        variant="text"
        label={`Sort · ${sorts[props.sort].labels[props.order]}`}
        accessibilityState={{ expanded: sorting }}
        onPress={() => setSorting(!sorting)}
      />
      {sorting ? (
        <ScrollView
          horizontal
          keyboardShouldPersistTaps="handled"
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 8 }}
          accessibilityRole="radiogroup"
          accessibilityLabel="Sort by"
        >
          {(Object.keys(sorts) as Sort[]).map((value) => (
            <Choice
              key={value}
              label={
                props.sort === value
                  ? sorts[value].labels[props.order]
                  : sorts[value].idle
              }
              selected={props.sort === value}
              onPress={() => props.onSort(value)}
            />
          ))}
        </ScrollView>
      ) : null}
    </View>
  );
}
