import { useQuery } from "@tanstack/react-query";
import { getCalendarExports } from "@/api/client";
import { useAccount } from "@/features/auth/HostedGate";
import { hosted } from "@/features/auth/session";

/** The signed-in parent's own Google Calendar delivery state, looked up by event. */
export function useCalendarExports() {
  const account = useAccount();
  const exports = useQuery({
    queryKey: ["calendar-exports", account?.user.id, account?.group.id],
    enabled: hosted && !!account,
    queryFn: ({ signal }) => getCalendarExports(signal),
    retry: false,
    refetchInterval: (query) =>
      query.state.data?.items.some(
        (item) => item.state === "pending" || item.state === "leased",
      )
        ? 5000
        : false,
  });
  return {
    failed: exports.isError,
    stateOf: (eventId: string) =>
      exports.data?.items.find((item) => item.eventId === eventId)?.state,
  };
}
