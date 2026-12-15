import { useQuery, useQueryClient } from "@tanstack/react-query";
import { listEventInvitations } from "@/api/client";
import { useAccount } from "@/features/auth/HostedGate";
import { hosted } from "@/features/auth/session";
import type { components } from "@/api/openapi.gen";
type Event = components["schemas"]["CalendarEvent"];
export function useEventInvitations() {
  const account = useAccount();
  const client = useQueryClient();
  const key = ["event-invitations", account?.user.id, account?.group.id];
  const invitations = useQuery({
    queryKey: key,
    enabled: hosted && !!account,
    queryFn: ({ signal }) => listEventInvitations("alex", signal),
    refetchInterval: 15000,
  });
  async function onResponded(event: Event) {
    await client.cancelQueries({ queryKey: key });
    client.setQueryData<Event[]>(key, (old) =>
      old?.map((item) => (item.id === event.id ? event : item)),
    );
    void client.invalidateQueries({ queryKey: ["events"] });
    void client.invalidateQueries({
      queryKey: ["calendar-exports", account?.user.id, account?.group.id],
    });
  }
  return { invitations, onResponded };
}
