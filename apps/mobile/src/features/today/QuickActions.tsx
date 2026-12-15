import { useTheme } from "@/ui/theme";
import { useState } from "react";
import { Pressable, Text, useWindowDimensions, View } from "react-native";
import { router, type Href } from "expo-router";
import type { SymbolViewProps } from "expo-symbols";
import { Icon } from "@/ui/Icon";

type Action = {
  label: string;
  short?: string;
  icon: SymbolViewProps["name"];
  href: Href;
};

const primary: Action[] = [
  {
    label: "New message",
    short: "Message",
    icon: {
      ios: "bubble.left",
      android: "chat_bubble_outline",
      web: "chat_bubble_outline",
    },
    href: "/messages",
  },
  {
    label: "Add event",
    short: "Event",
    icon: { ios: "plus", android: "add", web: "add" },
    href: "/event",
  },
  {
    label: "Request a swap",
    short: "Swap",
    icon: {
      ios: "arrow.left.arrow.right",
      android: "swap_horiz",
      web: "swap_horiz",
    },
    href: "/swaps",
  },
];
const secondary: Action[] = [
  {
    label: "Care calendar",
    icon: { ios: "calendar", android: "calendar_month", web: "calendar_month" },
    href: "/calendar",
  },
];
const signedInOnly: Action[] = [
  {
    label: "Photos & files",
    icon: {
      ios: "photo.on.rectangle",
      android: "photo_library",
      web: "photo_library",
    },
    href: "/gallery",
  },
  {
    label: "Invitations",
    icon: { ios: "envelope", android: "mail", web: "mail" },
    href: "/groups",
  },
  {
    label: "Calendar settings",
    icon: { ios: "gearshape", android: "settings", web: "settings" },
    href: "/calendar-connections",
  },
];
const moreIcon: SymbolViewProps["name"] = {
  ios: "ellipsis",
  android: "more_horiz",
  web: "more_horiz",
};

function RoundAction({
  label,
  short = label,
  icon,
  width,
  strong = false,
  expanded,
  onPress,
}: {
  label: string;
  short?: string;
  icon: SymbolViewProps["name"];
  width: `${number}%`;
  strong?: boolean;
  expanded?: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <View style={{ width }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={expanded === undefined ? undefined : { expanded }}
        onPress={onPress}
        className="items-center gap-1.5 px-1"
        style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
      >
        <View
          className={`h-14 w-14 items-center justify-center rounded-full ${strong ? "bg-forest" : "bg-forest-soft"}`}
        >
          <Icon
            name={icon}
            size={24}
            color={strong ? "#FFFFFF" : colors.forest}
          />
        </View>
        <Text className="text-center font-semibold text-sm text-ink">
          {short}
        </Text>
      </Pressable>
    </View>
  );
}

export function QuickActions({ signedIn }: { signedIn: boolean }) {
  const [more, setMore] = useState(false);
  const { fontScale } = useWindowDimensions();
  const width = fontScale > 1.6 ? "50%" : "25%";
  const open = ({ label, short, icon, href }: Action, index?: number) => (
    <RoundAction
      key={label}
      label={label}
      short={short}
      icon={icon}
      width={width}
      strong={index === 0}
      onPress={() => router.push(href)}
    />
  );
  return (
    <View className="flex-row flex-wrap gap-y-4">
      {primary.map((action, index) => open(action, index))}
      <RoundAction
        label={more ? "Fewer actions" : "More actions"}
        short={more ? "Less" : "More"}
        icon={moreIcon}
        width={width}
        expanded={more}
        onPress={() => setMore(!more)}
      />
      {more
        ? [...secondary, ...(signedIn ? signedInOnly : [])].map((action) =>
            open(action),
          )
        : null}
    </View>
  );
}
