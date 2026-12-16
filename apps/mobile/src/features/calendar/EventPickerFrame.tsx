import { useContext, type ReactNode } from "react";
import { Text, View } from "react-native";
import { Button } from "@/ui/Button";
import { ModalFrame } from "@/ui/ModalFrame";
import { SafetyActions } from "@/ui/SafetyActions";
import { SafetyContext } from "@/ui/SafetyContext";

export function EventPickerFrame({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const safety = useContext(SafetyContext);
  return (
    <ModalFrame visible onClose={onClose}>
      <View className="gap-3 px-5 pt-3">
        <SafetyActions
          onHelp={() => {
            onClose();
            safety.help();
          }}
          onExit={() => {
            onClose();
            safety.exit();
          }}
        />
        <Text
          accessibilityRole="header"
          className="text-2xl font-semibold text-ink"
        >
          {title}
        </Text>
      </View>
      <View className="flex-1">{children}</View>
      <View className="px-5 py-3">
        <Button label="Cancel" variant="text" onPress={onClose} />
      </View>
    </ModalFrame>
  );
}
