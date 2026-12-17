import {
  createContext,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { View } from "react-native";
import * as SecureStore from "expo-secure-store";
import { vars } from "nativewind";

/**
 * Values follow docs/design/design-system.md (owner-only). `forest` is the accent;
 * `care` marks time with the other parent. Safety colours are never themed.
 */
export const themes = {
  blue: {
    name: "Clear blue",
    detail: "Blue with soft coral",
    colors: {
      forest: "#2B4ACB",
      "forest-soft": "#E7EBFB",
      ink: "#14182B",
      muted: "#565C73",
      paper: "#FFFFFF",
      line: "#ECECEF",
      care: "#FFC4B0",
      "care-ink": "#4A1608",
    },
  },
  green: {
    name: "Calm green",
    detail: "The original Common Ground colours",
    colors: {
      forest: "#2E6B5A",
      "forest-soft": "#E3EFEA",
      ink: "#1B2422",
      muted: "#55605C",
      paper: "#FFFFFF",
      line: "#ECECEF",
      care: "#FBE0A6",
      "care-ink": "#3D2B00",
    },
  },
  plum: {
    name: "Warm plum",
    detail: "Plum with soft peach",
    colors: {
      forest: "#6B2F63",
      "forest-soft": "#F5E8F3",
      ink: "#271724",
      muted: "#67566A",
      paper: "#FFFFFF",
      line: "#ECECEF",
      care: "#FFD0B0",
      "care-ink": "#4A2008",
    },
  },
} as const;

export type ThemeId = keyof typeof themes;
export const themeIds = Object.keys(themes) as ThemeId[];
const storageKey = "app-theme";
const defaultTheme: ThemeId = "blue";

function savedTheme(): ThemeId {
  try {
    const saved = SecureStore.getItem(storageKey);
    return themeIds.find((id) => id === saved) ?? defaultTheme;
  } catch {
    return defaultTheme;
  }
}

function channels(hex: string) {
  return [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16)).join(" ");
}

const ThemeContext = createContext<{
  id: ThemeId;
  colors: (typeof themes)[ThemeId]["colors"];
  /** Returns false when the choice applies now but could not be remembered. */
  choose: (id: ThemeId) => boolean;
}>({
  id: defaultTheme,
  colors: themes[defaultTheme].colors,
  choose: () => false,
});

export const useTheme = () => useContext(ThemeContext);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [id, setId] = useState(savedTheme);
  const value = useMemo(
    () => ({
      id,
      colors: themes[id].colors,
      choose: (next: ThemeId) => {
        setId(next);
        try {
          SecureStore.setItem(storageKey, next);
          return true;
        } catch {
          return false;
        }
      },
    }),
    [id],
  );
  const variables = useMemo(
    () =>
      vars(
        Object.fromEntries(
          Object.entries(themes[id].colors).map(([key, hex]) => [
            `--color-${key}`,
            channels(hex),
          ]),
        ),
      ),
    [id],
  );
  return (
    <ThemeContext.Provider value={value}>
      <View style={[{ flex: 1 }, variables]}>{children}</View>
    </ThemeContext.Provider>
  );
}
