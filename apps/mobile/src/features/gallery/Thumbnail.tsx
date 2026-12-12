import { Text, View } from "react-native";
import { Image } from "expo-image";
import { useQuery } from "@tanstack/react-query";
import type { components } from "@/api/openapi.gen";
import { fileDownload } from "@/api/client";
import { useAccount } from "@/features/auth/HostedGate";
import { fileKind } from "./format";

type FileRecord = components["schemas"]["FileRecord"];
const LEASE_SAFE_MS = 8 * 60 * 1000;

export function Thumbnail({ record }: { record: FileRecord }) {
  const account = useAccount()!;
  const isImage =
    record.status === "ready" && record.contentType.startsWith("image/");
  const link = useQuery({
    queryKey: ["file-link", account.group.id, record.id],
    queryFn: () => fileDownload(account.group.id, record.id, "inline"),
    enabled: isImage,
    staleTime: LEASE_SAFE_MS,
    gcTime: LEASE_SAFE_MS,
    retry: false,
  });
  if (isImage && link.data)
    return (
      <Image
        // Uploaded bytes are immutable, so the device can keep them across link leases.
        source={{ uri: link.data.url, cacheKey: `${record.id}-${record.checksum}` }}
        cachePolicy="disk"
        contentFit="cover"
        accessibilityLabel={`Preview of ${record.name}`}
        style={{ width: "100%", height: "100%" }}
      />
    );
  return (
    <View className="h-full w-full items-center justify-center bg-gray-100">
      <Text className="text-lg font-semibold text-forest">
        {fileKind(record.contentType)}
      </Text>
    </View>
  );
}
