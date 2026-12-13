import { useQuery } from "@tanstack/react-query";
import { listGroupMembers } from "@/api/client";
import { useAccount } from "@/features/auth/HostedGate";

export function usePersonLabel() {
  const account = useAccount();
  const members = useQuery({
    queryKey: ["group-members", account?.group.id ?? ""],
    queryFn: ({ signal }) => listGroupMembers(account!.group.id, signal),
    enabled: !!account,
  });
  return (id: string) => {
    if (id === "alex") return "Alex";
    if (id === "jordan") return "Jordan";
    const member = members.data?.find((candidate) => candidate.id === id);
    if (member?.name) return member.name;
    if (id === account?.user.id) return account.user.email;
    return member?.email ?? "Group member";
  };
}
