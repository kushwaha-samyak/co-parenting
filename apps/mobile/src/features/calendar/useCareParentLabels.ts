import { useQuery } from "@tanstack/react-query";
import { listGroupMembers } from "@/api/client";
import { useAccount } from "@/features/auth/HostedGate";

/** Care slots follow the existing owner/other-parent projection, never demo identities in a hosted family. */
export function useCareParentLabels() {
  const account = useAccount();
  const members = useQuery({
    queryKey: ["group-members", account?.user.id, account?.group.id],
    queryFn: ({ signal }) => listGroupMembers(account!.group.id, signal),
    enabled: !!account,
    retry: false,
  });
  if (!account) return { alex: "Alex", jordan: "Jordan" };
  const owner = account.group.ownerId;
  const other = members.data?.find((person) => person.id !== owner);
  function name(id: string | undefined) {
    if (id === account!.user.id) return "You";
    const person = members.data?.find((value) => value.id === id);
    return person?.name || person?.email || "Co-parent";
  }
  return {
    alex: name(owner),
    jordan: owner === account.user.id ? name(other?.id) : "You",
  };
}
