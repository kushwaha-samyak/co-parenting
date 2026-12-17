import {
  createContext,
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Keyboard, ScrollView, View } from "react-native";
import { Button } from "./Button";

/** Scrolls the surrounding form so this view starts at the top. */
export const RevealContext = createContext<(view: View) => void>(() => {});

export function FormScroll({
  children,
  step,
}: {
  children: ReactNode;
  step: number;
}) {
  const scroll = useRef<ScrollView>(null);
  const frame = useRef<View>(null);
  const offset = useRef(0);
  const reveal = useCallback((view: View) => {
    view.measureInWindow((_x, top) =>
      frame.current?.measureInWindow((_frameX, frameTop) =>
        scroll.current?.scrollTo({
          y: Math.max(0, offset.current + top - frameTop - 20),
          animated: true,
        }),
      ),
    );
  }, []);
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  useEffect(() => {
    scroll.current?.scrollTo({ y: 0, animated: false });
  }, [step]);
  useEffect(() => {
    const show = Keyboard.addListener("keyboardDidShow", () =>
      setKeyboardOpen(true),
    );
    const hide = Keyboard.addListener("keyboardDidHide", () =>
      setKeyboardOpen(false),
    );
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return (
    <View ref={frame} collapsable={false} className="flex-1">
      <ScrollView
        ref={scroll}
        className="flex-1"
        scrollEventThrottle={32}
        onScroll={(event) => {
          offset.current = event.nativeEvent.contentOffset.y;
        }}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: 20, gap: 20 }}
      >
        <RevealContext.Provider value={reveal}>{children}</RevealContext.Provider>
      </ScrollView>
      {keyboardOpen ? (
        <View className="items-end border-t border-gray-200 bg-paper px-5 py-2">
          <Button secondary label="Done editing" onPress={Keyboard.dismiss} />
        </View>
      ) : null}
    </View>
  );
}
