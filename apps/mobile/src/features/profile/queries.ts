import { queryOptions } from "@tanstack/react-query";
import { currentProfile } from "@/api/client";

export function profileQueryOptions(userId?: string) {
  return queryOptions({
    queryKey: ["my-profile", userId],
    queryFn: ({ signal }) => currentProfile(signal),
    retry: false,
  });
}
